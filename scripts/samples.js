const { fork } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const directory = path.resolve(__dirname,'../frontend/public/samples');
fs.mkdirSync(directory,{recursive:true});
const samples = {
  'brief.docx': 'Guardian | Project brief\n\nThree security scanners and a public file converter.\n\nTry a sample without providing personal information.\nExplore a risk report in the recruiter demo.',
  'budget.xlsx': 'Item\tUnits\tTotal\nNotebooks\t8\t160\nMarkers\t6\t90\nFolders\t10\t120',
  'pitch.pptx': 'Guardian\nDigital safety for students\n\nSpot suspicious email requests\nReview Ethereum transactions\nCheck login activity\nConvert documents'
};
for (const [name,text] of Object.entries(samples)) {
  const worker = fork(require.resolve('../backend/src/utils/documentWorker'),[],{serialization:'advanced'});
  worker.once('message',({bytes})=>{
    worker.kill();
    fs.writeFileSync(path.join(directory,name),bytes);
  });
  worker.send({file:Buffer.from(text),extension:'txt',format:name.split('.')[1]});
}
