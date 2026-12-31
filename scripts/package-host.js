// Windows-friendly, allowlisted deployment package. Never copy local accounts or environment files.
const fs = require('node:fs');
const path = require('node:path');
const JSZip = require('../backend/node_modules/jszip');
const archive = new JSZip();
process.chdir(path.join(__dirname,'..'));

function include(file, name=file) {
  archive.file(name.replaceAll('\\','/'), fs.readFileSync(file));
}
for (const folder of ['backend/src','frontend/build']) {
  for (const entry of fs.readdirSync(folder,{recursive:true,withFileTypes:true})) {
    if (!entry.isFile() || entry.name.endsWith('.map') || entry.name.startsWith('.')) continue;
    include(path.relative(process.cwd(),path.join(entry.parentPath,entry.name)));
  }
}
for (const file of ['README.md','DEPLOYMENT.md','Sovereign-Identity-Guardian-QA.pdf','backend/package.json',
  'backend/package-lock.json','ai-models/requirements.txt','ai-models/train_all_models.py',
  'ai-models/predict.py','ai-models/model_registry.py','ai-models/data_storage.py']) include(file);
for (const model of ['email','transaction','daily_usage']) {
  include('ai-models/'+model+'_scanner/model.py');
  include('ai-models/trained/'+model+'.joblib');
}
include('scripts/host-start.sh','start.sh');
archive.generateAsync({type:'nodebuffer',compression:'DEFLATE'}).then(async bytes => {
  const checked = await JSZip.loadAsync(bytes,{checkCRC32:true});
  for (const name of ['start.sh','frontend/build/index.html','backend/src/server.js','frontend/build/guardian.png','frontend/build/samples/brief.docx',
    'frontend/build/redact.html','frontend/build/clean-link.html','frontend/build/convert.html','frontend/build/robots.txt']) {
    if (!checked.file(name)) throw Error('Missing '+name);
  }
  fs.writeFileSync('Guardian-hosting.zip',bytes);
  console.log('Hosting archive verified:',bytes.length,'bytes');
});
