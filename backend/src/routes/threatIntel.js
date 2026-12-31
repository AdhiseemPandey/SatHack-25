const express = require('express');

const router = express.Router();

// Enhanced Threat Intelligence Database
class ThreatIntelligence {
  constructor() {
    this.maliciousAddresses = new Map();
    this.suspiciousPatterns = new Map();
    this.trustedSources = new Set();
    this.lastUpdated = Date.now();
    this.updateInterval = null; // Static demonstration data
    
    this.initializeDatabase();

  }

  initializeDatabase() {
    // Initial known malicious addresses from various security sources
    const initialThreats = [
      // Known scam addresses
      { address: '0x8576acc5c05d6ce88f4e49f65b8677898efc8d8a', type: 'scam', confidence: 95, source: 'known_scam' },
      { address: '0x901bb9583b24d97e995513c6778dc6888ab6870e', type: 'phishing', confidence: 90, source: 'known_scam' },
      { address: '0xa7e5d5a720f06526557c513402f2e6b5fa20b00', type: 'exploit', confidence: 85, source: 'known_scam' },
      
      // Additional known malicious addresses
      { address: '0x1da5821544e25c636c1417ba96ade4cf6d2f9b5a', type: 'scam', confidence: 88, source: 'community_reports' },
      { address: '0x9f8f72aa9304c8b593d555f12ef6589cc3a579a2', type: 'suspicious', confidence: 75, source: 'pattern_analysis' },
      
      // Fake token addresses
      { address: '0x5a4f765476fd8c36357a2e8a5c4a1e4b5a5e5e5e', type: 'fake_token', confidence: 80, source: 'token_analysis' },
      { address: '0x3d5a3e5a5e5a5e5a5e5a5e5a5e5a5e5a5e5a5e5a', type: 'phishing', confidence: 85, source: 'community_reports' }
    ];

    initialThreats.forEach(threat => {
      this.maliciousAddresses.set(threat.address.toLowerCase(), {
        ...threat,
        reportedAt: Date.now(),
        lastReported: Date.now(),
        reportCount: 1
      });
    });

    console.log(`Threat database initialized with ${this.maliciousAddresses.size} entries`);
  }

  isAddressMalicious(address) {
    const normalizedAddress = address?.toLowerCase();
    if (!normalizedAddress) return false;
    
    const threat = this.maliciousAddresses.get(normalizedAddress);
    return Boolean(threat && threat.confidence > 75);
  }

  getThreatInfo(address) {
    const normalizedAddress = address?.toLowerCase();
    return this.maliciousAddresses.get(normalizedAddress);
  }

  getStatistics() {
    const threatTypes = {};
    this.maliciousAddresses.forEach(threat => {
      threatTypes[threat.type] = (threatTypes[threat.type] || 0) + 1;
    });

    return {
      totalMaliciousAddresses: this.maliciousAddresses.size,
      lastUpdated: this.lastUpdated,
      updateInterval: this.updateInterval,
      threatTypes: threatTypes,
      confidenceDistribution: this.getConfidenceDistribution()
    };
  }

  getConfidenceDistribution() {
    const distribution = {
      high: 0,    // 90-100
      medium: 0,  // 75-89
      low: 0      // 50-74
    };

    this.maliciousAddresses.forEach(threat => {
      if (threat.confidence >= 90) distribution.high++;
      else if (threat.confidence >= 75) distribution.medium++;
      else distribution.low++;
    });

    return distribution;
  }

  getThreatTypeDistribution() {
    const distribution = {};
    this.maliciousAddresses.forEach(threat => {
      distribution[threat.type] = (distribution[threat.type] || 0) + 1;
    });
    return distribution;
  }
}

const threatIntel = new ThreatIntelligence();

// GET - Get malicious addresses (filtered for security)
router.get('/malicious-addresses', (req, res) => {
  const { limit = 50, offset = 0 } = req.query;
  
  const addresses = Array.from(threatIntel.maliciousAddresses.entries())
    .slice(parseInt(offset), parseInt(offset) + parseInt(limit))
    .map(([address, data]) => ({
      address,
      type: data.type,
      confidence: data.confidence,
      lastReported: data.lastReported,
      reportCount: data.reportCount
    }));

  res.json({
    addresses,
    pagination: {
      limit: parseInt(limit),
      offset: parseInt(offset),
      total: threatIntel.maliciousAddresses.size
    },
    lastUpdated: threatIntel.lastUpdated
  });
});

// Do not treat a string prefix as a verified proof.
router.post('/report-threat', (req, res) => {
  res.status(501).json({ error: 'Anonymous proof verification is not implemented.' });
});

// GET - Check specific address
router.get('/check-address/:address', (req, res) => {
  const { address } = req.params;

  if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
    return res.status(400).json({
      success: false,
      error: 'Invalid Ethereum address format'
    });
  }

  const isMalicious = threatIntel.isAddressMalicious(address);
  const threatInfo = threatIntel.getThreatInfo(address);

  res.json({
    address,
    isMalicious,
    threatInfo: isMalicious ? {
      type: threatInfo.type,
      confidence: threatInfo.confidence,
      firstReported: threatInfo.reportedAt,
      lastReported: threatInfo.lastReported,
      reportCount: threatInfo.reportCount,
      source: threatInfo.source
    } : null,
    checkedAt: new Date().toISOString()
  });
});

// GET - Threat intelligence statistics
router.get('/statistics', (req, res) => {
  const stats = threatIntel.getStatistics();
  res.json({
    success: true,
    statistics: stats,
    timestamp: new Date().toISOString()
  });
});

router.post('/update-now', (req, res) => {
  res.status(501).json({ error: 'This demo uses a static watchlist.' });
});

// GET - Health check for threat intelligence
router.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    databaseSize: threatIntel.maliciousAddresses.size,
    lastUpdated: threatIntel.lastUpdated,
    uptime: process.uptime(),
    memoryUsage: process.memoryUsage()
  });
});

module.exports = router;
