const router = require('express').Router();
const multer = require('multer');
const { fork } = require('node:child_process');
const { db, digest } = require('../store');
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5*1024*1024, files: 1, fields: 0 } }).single('file');
const day = 86400000;
const limit = 3;
let active = 0;
// Remove expired usage records even if the site is idle.
setInterval(() => db.prepare('DELETE FROM conversions WHERE created<=?')
  .run(Date.now()-day), 3600000).unref();

function quota(network) {
  db.prepare('DELETE FROM conversions WHERE created<=?').run(Date.now()-day);
  const { count, first } = db.prepare('SELECT COUNT(*) count, MIN(created) first FROM conversions WHERE network=?').get(network);
  return { remaining: Math.max(0,limit-count), next: first ? first+day : null };
}

router.use((req,res,next) => {
  res.set('Cache-Control','no-store');
  req.network = digest('conversion:' + req.ip);
  next();
});
router.get('/quota',(req,res) => res.json(quota(req.network)));

function convert(file, extension, format) {
  return new Promise((resolve,reject) => {
    // Native PDF libraries must not share an address space with the web server.
    const worker = fork(require.resolve('../utils/documentWorker'), [], {
      serialization: 'advanced', execArgv: ['--max-old-space-size=192'],
      stdio: ['ignore','ignore','ignore','ipc'], windowsHide: true,
      env: { PATH:process.env.PATH, SystemRoot:process.env.SystemRoot }
    });
    const timer = setTimeout(() => worker.kill(), 15000);
    worker.once('message', result => {
      if (result.error) reject(new Error('Invalid input'));
      else resolve({...result,bytes:Buffer.from(result.bytes)});
      worker.kill();
    });
    worker.once('error',reject);
    worker.once('close',() => { clearTimeout(timer); reject(new Error('No output')); });
    worker.send({file,extension,format});
  });
}

router.post('/:format', (req,res) => {
  const { format } = req.params;
  if (!['pdf','txt','docx','pptx','xlsx','xls'].includes(format)) return res.status(400).json({error:'Choose a supported output format.'});
  const exhausted = () => res.status(429).json({error:'All three free conversions have been used.',...quota(req.network)});
  if (!quota(req.network).remaining) return exhausted();
  upload(req,res,async error => {
    const extension = req.file?.originalname.split('.').pop().toLowerCase();
    if (error || !['doc','docx','txt','pdf','ppt','pptx','xls','xlsx'].includes(extension) || extension === format) {
      return res.status(400).json({error:'Choose a supported file up to 5 MB and a different output format.'});
    }
    if (active >= 3) return res.status(503).json({error:'Converter busy. Please try again shortly.'});
    active++;
    try {
      const {bytes,preview,words} = await convert(req.file.buffer,extension,format);
      if (res.destroyed) return;
      // Recheck in the same SQL statement so concurrent uploads cannot exceed the allowance.
      const now = Date.now();
      const result = db.prepare('INSERT INTO conversions SELECT ?,? WHERE (SELECT COUNT(*) FROM conversions WHERE network=? AND created>?)<?')
        .run(req.network,now,req.network,now-day,limit);
      if (!result.changes) return exhausted();
      res.attachment('converted.'+format);
      if (req.query.preview === '1') {
        const type=res.get('Content-Type');
        res.removeHeader('Content-Disposition');
        return res.type('json').json({preview,words,type,file:bytes.toString('base64')});
      }
      res.send(bytes);
    } catch {
      res.status(422).json({error:'No readable text found. Use an unlocked, text-based document.'});
    } finally { active--; }
  });
});
module.exports = router;
