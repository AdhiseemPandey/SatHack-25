const router = require('express').Router();
const { randomBytes, randomUUID } = require('node:crypto');
const bcrypt = require('bcryptjs');
const { rateLimit } = require('express-rate-limit');
const { db, digest } = require('../store');
const day = 86400000;
const cookie = { httpOnly: true, sameSite: 'lax', secure: process.env.COOKIE_SECURE === 'true', path: '/api' };
const publicUser = ({ id, email, username, preferences }) => ({ id, email, username, preferences: JSON.parse(preferences) });

function requireUser(req, res, next) {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1] ||
    req.headers.cookie?.match(/(?:^|; *)guardian=([a-f0-9]+)/)?.[1];
  const row = token && db.prepare('SELECT users.*, sessions.userId FROM sessions LEFT JOIN users ON users.id=sessions.userId WHERE token=? AND expires>?')
    .get(digest(token), Date.now());
  const demo = row?.userId.startsWith('demo:');
  if (!row?.id && !demo) return res.status(401).json({ error: 'Sign in to use this tool.' });
  req.user = demo ? {id:row.userId, username:'Recruiter demo', demo:true} : publicUser(row);
  req.sessionKey = digest(token);
  next();
}

router.use((req, res, next) => { res.set('Cache-Control','no-store'); next(); });
function startSession(res,user,lifetime,status) {
  const token = randomBytes(32).toString('hex');
  db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now());
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token),user.id,Date.now()+lifetime);
  res.cookie('guardian',token,{ ...cookie, maxAge:lifetime });
  res.status(status).json({success:true,user,token});
}

// Each visitor gets an expiring identity, not a shared account.
router.post('/recruiter',rateLimit({windowMs:900000,limit:15,
  message:{error:'Please wait before starting another demo.'}}),(req,res) => {
  startSession(res,{id:'demo:'+randomUUID(),username:'Recruiter demo',demo:true},1800000,200);
});

router.post(['/register','/login'], rateLimit({ windowMs: 900000, limit: 20,
  message: { error: 'Too many attempts. Try again in 15 minutes.' } }), async (req, res, next) => {
  try {
    const creating = req.path === '/register';
    const { password, username } = req.body;
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
        typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72 ||
        (creating && (typeof username !== 'string' || !username.trim() || username.length > 60))) {
      return res.status(400).json({ error: 'Check your details. Passwords need at least 8 characters and at most 72 bytes.' });
    }
    if (creating) {
      const hash = await bcrypt.hash(password, 12);
      const saved = db.prepare('INSERT OR IGNORE INTO users(id,email,username,password) VALUES(?,?,?,?)')
        .run(randomUUID(), email, username.trim(), hash);
      if (!saved.changes) return res.status(409).json({ error: 'This email already has an account. Sign in instead.' });
    }
    const user = db.prepare('SELECT * FROM users WHERE email=?').get(email);
    if (!creating && (!user || !await bcrypt.compare(password,user.password))) {
      return res.status(401).json({ error: 'Incorrect email or password.' });
    }
    startSession(res,publicUser(user),day,creating ? 201 : 200);
  } catch (error) { next(error); }
});
router.post('/verify',requireUser,(req,res) => res.json({success:true,user:req.user}));
router.get('/session',(req,res) => {
  if (!req.headers.cookie?.includes('guardian=')) return res.json({user:null});
  requireUser(req,res,() => res.json({user:req.user}));
});
router.post('/logout',requireUser,(req,res) => {
  db.prepare('DELETE FROM sessions WHERE token=?').run(req.sessionKey);
  res.clearCookie('guardian',cookie).sendStatus(204);
});
router.put('/preferences',requireUser,(req,res) => {
  if (req.user.demo) return res.status(403).json({error:'Demo profiles are read-only.'});
  const preferences = {...req.user.preferences,...req.body.preferences};
  db.prepare('UPDATE users SET preferences=? WHERE id=?').run(JSON.stringify(preferences),req.user.id);
  res.json({success:true,preferences});
});
module.exports = router;
module.exports.requireUser = requireUser;
