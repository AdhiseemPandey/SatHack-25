const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const dotenv = require('dotenv');
const rateLimit = require('express-rate-limit');

const path = require('path');
const fs = require('fs');

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });
const { modelHealth } = require('./routes/aiModels');

const app = express();
const { requireUser } = require('./routes/auth');
const proxySecret = process.env.GUARDIAN_PROXY_SECRET;
if (proxySecret || process.env.TRUSTED_PROXY === '1') app.set('trust proxy', 1);
else if (process.env.TRUSTED_PROXY) app.set('trust proxy', process.env.TRUSTED_PROXY);
if (process.env.API_ONLY === 'true' && !proxySecret) throw Error('Missing GUARDIAN_PROXY_SECRET');
const PORT = process.env.PORT || 5000;

// Security Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      // Do not force a loopback HTTP redirect onto a nonexistent TLS port.
      upgradeInsecureRequests: process.env.COOKIE_SECURE === 'true' ? [] : null,
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"]
    }
  }
}));

app.use('/api', (req, res, next) => {
  res.set({'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'});
  if (req.path === '/health' && req.method === 'GET') return next();
  if (proxySecret) {
    const client = req.get('x-guardian-client');
    if (req.get('x-guardian-proxy') !== proxySecret || !require('node:net').isIP(client)) {
      return res.status(403).json({error:'Please access the API through the Guardian site.'});
    }
    req.headers['x-forwarded-for'] = client;
  }
  next();
});

// CORS Configuration. FRONTEND_URL supports a comma-separated allowlist.
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000,http://localhost:3001')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin) || origin === `http://localhost:${PORT}` || origin === `http://127.0.0.1:${PORT}` ||
        (process.env.NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1):300[01]$/.test(origin))) return callback(null, true);
    return callback(Object.assign(new Error('Origin is not allowed by CORS'), {status:403}));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Model-Admin']
}));

app.get('/api/health', (req,res) => res.json({
  status:'OK', service:'Sovereign Identity Guardian API', version:'1.0.0',
  timestamp:new Date().toISOString(), environment:process.env.NODE_ENV,
  features:['email-scanner','transaction-scanner','daily-usage-scanner','convert']
}));

// Rate Limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: {
    error: 'Too many requests from this IP, please try again later.'
  }
});
app.use('/api', limiter);

// Body Parsing Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request Logging Middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

app.use('/api/convert', require('./routes/convert'));
app.get('/api/ai-health', requireUser, modelHealth);
app.use('/api/auth', require('./routes/auth'));
app.use('/api/scan', requireUser, require('./routes/scan'));
app.use('/api/threat-intel', require('./routes/threatIntel'));
app.use('/api/daily-usage', requireUser, require('./routes/dailyUsage'));
app.use('/api/ai-models', requireUser, (req,res,next) => {
  if (req.user.demo && req.path !== '/status') return res.status(403).json({error:'Demo sessions cannot manage models.'});
  next();
}, require('./routes/aiModels'));

// API 404 Handler
app.use('/api/*', (req, res) => {
  res.status(404).json({
    error: 'API endpoint not found',
    path: req.originalUrl,
    method: req.method,
    available_endpoints: [
      '/api/health',
      '/api/ai-health',
      '/api/auth/login',
      '/api/auth/register',
      '/api/auth/verify',
      '/api/scan/email',
      '/api/daily-usage/scan',
      '/api/scan/transaction',
      '/api/scan/status',
      '/api/threat-intel/malicious-addresses',
      '/api/daily-usage/status',
      '/api/ai-models/status'
    ]
  });
});

app.get('/project-guide.pdf', (req, res) => {
  res.download(path.join(__dirname, '../../Sovereign-Identity-Guardian-QA.pdf'));
});

// A local .env can specify development even when serving a production build.
const frontendBuildPath = path.join(__dirname, '../../frontend/build');
const indexPage = path.join(frontendBuildPath, 'index.html');
if (process.env.API_ONLY !== 'true' && fs.existsSync(indexPage)) {
  app.get(/^\/(convert|clean-link|redact|login|register|email-scanner|transaction-scanner|daily-usage-scanner)\/$/, (req,res) =>
    res.redirect(301, '/' + req.params[0]));
  app.get(/^\/(index|convert|clean-link|redact|login|register|email-scanner|transaction-scanner|daily-usage-scanner)\.html$/, (req,res) =>
    res.redirect(301, req.params[0] === 'index' ? '/' : '/' + req.params[0]));
  app.use('/static', express.static(path.join(frontendBuildPath,'static'), {immutable:true, maxAge:'1y'}));
  app.use(express.static(frontendBuildPath, {extensions:['html']}));
  app.get('*', (req, res) => res.status(404).sendFile(path.join(frontendBuildPath,'404.html')));
}

// Global 404 Handler (for non-API routes)
app.use('*', (req, res) => {
  if (req.originalUrl.startsWith('/api/')) {
    // This should have been caught by the API 404 handler
    res.status(404).json({
      error: 'API route not found',
      path: req.originalUrl,
      method: req.method
    });
  } else {
    // For non-API routes, serve a simple message or redirect
    res.status(404).json({
      error: 'Route not found',
      path: req.originalUrl,
      method: req.method,
      message: 'The requested endpoint does not exist'
    });
  }
});

// Global Error Handler
app.use((error, req, res, next) => {
  if (error.status === 403) return res.status(403).json({error:'Origin not allowed.'});
  console.error('Request failed:', error.type || error.name);
  
  // Handle JSON parsing errors
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Invalid JSON in request body'
    });
  }
  
  // Handle route loading errors
  if (error.message.includes('Cannot find module')) {
    return res.status(501).json({
      error: 'Service temporarily unavailable',
      message: 'The requested service is still being initialized'
    });
  }
  
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
  res.status(500).json({ error: 'Internal server error' });
});

// Start Server
if (require.main === module) app.listen(PORT, process.env.HOST || '127.0.0.1', () => {
  console.log(`
🛡️  Sovereign Identity Guardian Backend
📍 Port: ${PORT}
🌍 Environment: ${process.env.NODE_ENV}
🚀 Server: http://localhost:${PORT}
📊 Health: http://localhost:${PORT}/api/health
🤖 AI Health: http://localhost:${PORT}/api/ai-health
💡 API Ready: http://localhost:${PORT}/api
  `);
  
  // Log available routes
  console.log('\n📋 Available API Routes:');
  console.log('   ├── /api/health');
  console.log('   ├── /api/ai-health');
  console.log('   ├── /api/auth/*');
  console.log('   ├── /api/scan/*');
  console.log('   ├── /api/threat-intel/*');
  console.log('   ├── /api/daily-usage/*');
  console.log('   └── /api/ai-models/*');
});

module.exports = app;
