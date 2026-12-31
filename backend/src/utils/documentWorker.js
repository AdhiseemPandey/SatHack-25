let extension, format, buffer, isCompound;

async function readZip() {
  const zip = await require('jszip').loadAsync(buffer);
  const entries = Object.values(zip.files);
  if (entries.length > 1500 || entries.reduce((sum,entry) =>
    sum + (entry._data?.uncompressedSize || 0),0) > 25000000) throw Error('Archive too large');
  return zip;
}

// Legacy PowerPoint stores text in nested records, not slide XML.
function legacySlides() {
  const cfb = require('cfb');
  const stream = cfb.find(cfb.read(buffer,{type:'buffer'}),'PowerPoint Document');
  if (!stream) throw Error('Invalid PowerPoint file');
  const data = Buffer.from(stream.content);
  const strings = [];
  function records(start,end,level) {
    if (level > 24) throw Error('Record nesting');
    for (let i=start;i+8<=end;) {
      const container = (data.readUInt16LE(i)&15) === 15;
      const type = data.readUInt16LE(i+2);
      const size = data.readUInt32LE(i+4);
      i+=8;
      if (i+size>end) throw Error('Truncated slide');
      if (container) records(i,i+size,level+1);
      else if (type===4000 || type===4008) strings.push(data.toString(type===4000?'utf16le':'latin1',i,i+size));
      i+=size;
    }
  }
  records(0,data.length,0);
  return strings.join('\n');
}

async function slides(zip) {
  const {XMLParser}=require('fast-xml-parser');
  const parser=new XMLParser({preserveOrder:true,parseTagValue:false,trimValues:false});
  const names=Object.keys(zip.files).filter(name=>/^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  const pages=[];
  for (const name of names) {
    const xml=await zip.file(name).async('string');
    if (/<!DOCTYPE/i.test(xml)) throw Error('Unexpected declaration');
    const parts=[];
    function visit(nodes) {
      for (const node of nodes) {
        if (node['a:t']) parts.push(node['a:t'][0]?.['#text'] || '');
        else for (const value of Object.values(node)) if (Array.isArray(value)) visit(value);
        if (node['a:p'] || node['a:br']) parts.push('\n');
      }
    }
    visit(parser.parse(xml));
    pages.push(parts.join('').trim());
  }
  return pages.join('\n\n');
}

function spreadsheet() {
  const XLSX=require('@e965/xlsx');
  const book=XLSX.read(buffer,{type:'buffer',cellFormula:false,cellHTML:false});
  const sheets=[];
  let cells=0;
  for (const name of book.SheetNames) {
    const sheet=book.Sheets[name];
    if (!sheet['!ref']) continue;
    const {s,e}=XLSX.utils.decode_range(sheet['!ref']);
    cells+=(e.r-s.r+1)*(e.c-s.c+1);
    if (cells>100000) throw Error('Too many cells');
    const rows=XLSX.utils.sheet_to_json(sheet,{header:1,raw:false,blankrows:false,defval:''});
    sheets.push(rows.map(row=>row.join('\t')).join('\n'));
  }
  return sheets.join('\n\n');
}

async function extract() {
  if (extension==='txt') return new TextDecoder('utf-8',{fatal:true}).decode(buffer);
  if (extension==='pdf') {
    if (!buffer.subarray(0,5).equals(Buffer.from('%PDF-'))) throw Error('Invalid PDF');
    const {PDFParse}=require('pdf-parse');
    const pdf=new PDFParse({data:new Uint8Array(buffer),isEvalSupported:false});
    try {
      const {pages}=await pdf.getText();
      return pages.map(page=>page.text.replace(/\0/g,' ')).join('\n\n');
    } finally { await pdf.destroy(); }
  }
  if (['doc','ppt','xls'].includes(extension)) {
    if (!isCompound) throw Error('Invalid Office file');
    if (extension==='ppt') return legacySlides();
    if (extension==='xls') return spreadsheet();
    const WordExtractor=require('word-extractor');
    return (await new WordExtractor().extract(buffer)).getBody();
  }
  const zip=await readZip();
  if (extension==='pptx') return slides(zip);
  if (extension==='xlsx' && zip.file('xl/workbook.xml')) return spreadsheet();
  if (extension==='docx' && zip.file('word/document.xml')) return (await require('mammoth').extractRawText({buffer})).value;
  throw Error('Invalid file');
}

async function render(text) {
  const lines=text.split('\n');
  if (format==='txt') return Buffer.from(text);
  if (format==='docx') {
    const { Document, Paragraph, Packer } = require('docx');
    const children=lines.map(line=>new Paragraph(line));
    return Packer.toBuffer(new Document({sections:[{children}]}));
  }
  if (format==='xlsx' || format==='xls') {
    const XLSX=require('@e965/xlsx');
    const book=XLSX.utils.book_new();
    const rows=lines.map(line=>line.split('\t'));
    if (rows.some(row=>row.length>(format==='xls'?256:16384) || row.some(cell=>cell.length>32767))) throw Error('Cell limit');
    const sheet=XLSX.utils.aoa_to_sheet(rows);
    sheet['!cols']=Array.from({length:Math.max(...rows.map(row=>row.length))},()=>({wch:32}));
    XLSX.utils.book_append_sheet(book,sheet,'Guardian');
    return XLSX.write(book,{type:'buffer',bookType:format});
  }
  if (format==='pptx') {
    const Presentation=require('pptxgenjs');
    const deck=new Presentation();
    deck.layout='LAYOUT_WIDE';
    const rows=lines.flatMap(line=>line.match(/.{1,82}/gu)||['']);
    for (let i=0;i<rows.length;i+=12) {
      const slide=deck.addSlide();
      slide.background={color:'F5F8FF'};
      slide.addShape(deck.ShapeType.rect,{x:0,y:0,w:13.33,h:.15,fill:{color:'2959EE'},line:{transparency:100}});
      slide.addText(rows.slice(i,i+12).join('\n'),{x:.7,y:1,w:11.9,h:6,valign:'top',fontSize:20,color:'101B36',fit:'shrink'});
    }
    return deck.write({outputType:'nodebuffer'});
  }
  const PDFDocument=require('pdfkit');
  const doc=new PDFDocument({size:'A4',margin:55});
  const chunks=[];
  const done=new Promise((resolve,reject)=>{
    doc.on('data',chunk=>chunks.push(chunk));
    doc.on('end',()=>resolve(Buffer.concat(chunks)));
    doc.on('error',reject);
  });
  doc.font(require.resolve('@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff2'))
    .fontSize(11).fillColor('#14243b').text(text.replace(/\t/g,'    '),{lineGap:4});
  doc.end();
  return done;
}

process.once('message', async job=>{
  try {
  ({extension,format,file:buffer}=job);
  isCompound = buffer.subarray(0,8).toString('hex') === 'd0cf11e0a1b11ae1';
  const raw = await extract();
  const text=raw.replace(/\r\n?/g,'\n').trim();
  if (!text || text.length>150000 || text.includes('\0') || text.split('\n').length>5000) throw Error('Invalid text');
  const bytes=await render(text);
  process.send({bytes,preview:text.slice(0,1200),words:text.split(/\s+/).length});
  } catch { process.send({error:true}); }
});
