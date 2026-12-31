const fs = require('node:fs');
const path = require('node:path');
const fromBackend = require('node:module').createRequire(require.resolve('../backend/package.json'));
const PDFDocument = fromBackend('pdfkit');
const { PDFParse } = fromBackend('pdf-parse');
const pages = require('./guide.json');
const doc = new PDFDocument({autoFirstPage:false, size:'A4', margin:0,
  info:{Title:'Sovereign Identity Guardian | Project Q&A', Author:'Guardian'}});
const chunks = [];
doc.on('data', chunk => chunks.push(chunk));
const ink = '#102243', blue = '#2352D5';
function write(value,x,y,size,color,bold=false,width=505) {
  doc.font(bold?'Helvetica-Bold':'Helvetica').fontSize(size).fillColor(color)
    .text(value,x,y,{width,lineGap:2});
}
const number = n => String(n).padStart(2,'0');
let index=0;
for (const [i,page] of pages.entries()) {
  doc.addPage();
  doc.rect(0,0,595.28,8).fill(blue);
  write('GUARDIAN    /    '+page.section,44,35,10,blue,true);
  write('PROJECT Q&A    /    '+number(i+1),433,35,9,blue,true,150);
  write(page.title,44,63,26,ink,true);
  write(page.subtitle,44,103,11,'#4E617D');
  let y=143;
  for (const [question,answer] of page.qa) {
    write('Q'+number(++index),44,y+1,10,blue,true,38);
    write(question,84,y,12.5,ink,true,466);
    write(answer,84,doc.y+4,10.8,'#314664',false,466);
    y=Math.max(y+103,doc.y+14);
  }
  if (y>690) throw Error('Check page layout: '+page.title);
  doc.roundedRect(44,696,507,87,10).fill('#EDF3FF');
  write(page.example[0].toUpperCase(),59,709,9,blue,true,477);
  write(page.example[1],59,727,10.5,ink,false,477);
  if (doc.y>783) throw Error('Example overflow: '+page.title);
  write('SOVEREIGN IDENTITY GUARDIAN    /    STUDY GUIDE',44,805,8,'#596B85',true);
  write(number(i+1)+'  /  '+number(pages.length),512,805,8,blue,true,56);
}
doc.on('end', async () => {
  const data=Buffer.concat(chunks);
  const reader=new PDFParse({data:Uint8Array.from(data)});
  const text=await reader.getText();
  await reader.destroy();
  if (text.total!==pages.length || (text.text.match(/Q\d\d\b/g)||[]).length!==index) throw Error('Guide verification failed');
  fs.writeFileSync(path.resolve(__dirname,'../Sovereign-Identity-Guardian-QA.pdf'),data);
  console.log('Verified',pages.length,'pages and',index,'questions.');
});
doc.end();
