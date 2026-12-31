const router = require('express').Router();
const { runModel } = require('../utils/aiRunner');

async function modelHealth(req, res) {
  try {
    const models = await runModel('health');
    const healthy = Object.values(models).every(model => model.status === 'loaded');
    res.json({ success: healthy, status: healthy ? 'healthy' : 'degraded', models });
  } catch {
    res.status(503).json({ success: false, status: 'unavailable' });
  }
}

router.get('/status', modelHealth);
let busy = false;
function admin(action) {
  return async (req, res) => {
    const key = process.env.MODEL_ADMIN_TOKEN;
    if (!key || req.headers.authorization !== 'Bearer ' + key) {
      return res.status(403).json({ error: 'Model administrator access required' });
    }
    if (busy) return res.status(409).json({ error: 'Model update in progress' });
    busy = true;
    try {
      const result = await runModel(action, req.body, 120000);
      res.status(result.error ? 400 : 200).json(result);
    } catch {
      res.status(503).json({ error: 'Model operation failed' });
    } finally {
      busy = false;
    }
  };
}

router.get('/training-stats', admin('stats'));
router.post('/train', admin('train'));
router.post('/add-training-data', admin('add'));
router.delete('/training-data', admin('clear'));
module.exports = router;
module.exports.modelHealth = modelHealth;
