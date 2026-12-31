const express = require('express');
const { Web3 } = require('web3');

const { runModel } = require('../utils/aiRunner');
const router = express.Router();

const rpcUrl = process.env.ETH_RPC_URL || 'https://ethereum-rpc.publicnode.com';
const web3 = new Web3();

// Enhanced malicious patterns database
const MALICIOUS_PATTERNS = {
  blacklistedAddresses: new Set([
    '0x8576acc5c05d6ce88f4e49f65b8677898efc8d8a',
    '0x901bb9583b24d97e995513c6778dc6888ab6870e',
    '0xa7e5d5a720f06526557c513402f2e6b5fa20b00',
    '0x9f8f72aa9304c8b593d555f12ef6589cc3a579a2',
    '0x1da5821544e25c636c1417ba96ade4cf6d2f9b5a',
    '0x5a4f765476fd8c36357a2e8a5c4a1e4b5a5e5e5e'
  ]),
  suspiciousMethods: new Set([
    '0x0e0a1c3d', // malicious approve
    '0x095ea7b3', // approve
    '0xa9059cbb', // transfer
    '0x23b872dd'  // transferFrom
  ]),
  knownExploits: new Set([
    '0x60806040', // contract creation patterns
    '0x60a06040'  // proxy patterns
  ])
};

// Enhanced Transaction Scanner Class
class AdvancedTransactionScanner {
  constructor() {
    this.threatLevels = {
      SAFE: 0,
      LOW: 1,
      MEDIUM: 2, 
      HIGH: 3,
      CRITICAL: 4
    };
  }

  async scanTransactionWithAI(transactionData) {
    return runModel('transaction', { transactionData });
  }

  async scanTransaction(transactionData) {
    const analysis = {
      threatLevel: this.threatLevels.SAFE,
      riskScore: 0,
      warnings: [],
      risks: [],
      recommendations: [],
      contractAnalysis: null,
      gasAnalysis: null,
      aiAnalysis: null,
      timestamp: new Date().toISOString()
    };

    this.ruleBasedAnalysis(transactionData, analysis);
    analysis.analysisMethod = 'rules';
    try {
      const result = await this.scanTransactionWithAI(transactionData);
      analysis.aiAnalysis = result;
      analysis.analysisMethod = 'model + rules';
      analysis.riskScore = Math.max(analysis.riskScore, result.risk_score);
      analysis.warnings.push(...(result.warnings || []));
    } catch {
      analysis.warnings.push('Model unavailable. Showing rule-based checks only.');
    }
    analysis.riskScore = Math.min(100, analysis.riskScore);
    analysis.threatLevel = this.determineThreatLevel(analysis.riskScore);
    analysis.recommendations = this.generateRecommendations(analysis);
    return analysis;
  }

  ruleBasedAnalysis(transactionData, analysis) {
    const toAddress = transactionData.to?.toLowerCase();


    // Check blacklisted addresses
    if (toAddress && MALICIOUS_PATTERNS.blacklistedAddresses.has(toAddress)) {
      analysis.risks.push('BLACKLISTED_RECIPIENT');
      analysis.warnings.push('Recipient address is on the local watchlist');
      analysis.riskScore += 40;
    }

    // Value analysis
    const value = transactionData.value ? 
      parseFloat(web3.utils.fromWei(transactionData.value, 'ether')) : 0;

    analysis.valueAnalysis = {
      valueInEth: value,
      isHighValue: value > 1,
      isVeryHighValue: value > 10
    };

    if (value > 1) {
      analysis.risks.push('HIGH_VALUE_TRANSACTION');
      analysis.warnings.push(`High value transaction: ${value.toFixed(4)} ETH`);
      analysis.riskScore += value > 10 ? 25 : 15;
    }

    // Data analysis
    const data = transactionData.data || '0x';
    
    if (data && data !== '0x') {
      const methodId = data.slice(0, 10).toLowerCase();
      
      analysis.dataAnalysis = {
        hasData: true,
        methodId: methodId,
        dataLength: data.length
      };

      if (MALICIOUS_PATTERNS.suspiciousMethods.has(methodId)) {
        analysis.risks.push('SUSPICIOUS_METHOD');
        analysis.warnings.push(`Review token operation: ${methodId}`);
        analysis.riskScore += 20;
      }

      if (MALICIOUS_PATTERNS.knownExploits.has(methodId)) {
        analysis.risks.push('KNOWN_EXPLOIT_PATTERN');
        analysis.warnings.push('Transaction matches known exploit pattern');
        analysis.riskScore += 35;
      }
    }

    // Gas analysis
    const gasPrice = transactionData.gasPrice ? 
      parseInt(transactionData.gasPrice) : 0;
    const gasLimit = transactionData.gas ? 
      parseInt(transactionData.gas) : 21000;

    analysis.gasAnalysis = {
      gasPrice: gasPrice,
      gasLimit: gasLimit,
      isHighGasPrice: gasPrice > 200000000000,
      isHighGasLimit: gasLimit > 300000
    };

    if (gasPrice > 200000000000) {
      analysis.risks.push('HIGH_GAS_PRICE');
      analysis.warnings.push('Unusually high gas price detected');
      analysis.riskScore += 10;
    }

    if (gasLimit > 300000) {
      analysis.risks.push('HIGH_GAS_LIMIT');
      analysis.warnings.push('High gas limit suggests complex contract interaction');
      analysis.riskScore += 15;
    }

    analysis.threatLevel = this.determineThreatLevel(analysis.riskScore);
  }

  determineThreatLevel(riskScore) {
    if (riskScore >= 80) return this.threatLevels.CRITICAL;
    if (riskScore >= 60) return this.threatLevels.HIGH;
    if (riskScore >= 40) return this.threatLevels.MEDIUM;
    if (riskScore >= 20) return this.threatLevels.LOW;
    return this.threatLevels.SAFE;
  }

  generateRecommendations(analysis) {
    const recommendations = [];
    const threatLevel = analysis.threatLevel;

    if (threatLevel >= this.threatLevels.CRITICAL) {
      recommendations.push('🚨 IMMEDIATELY REJECT THIS TRANSACTION');
      recommendations.push('🚨 Recipient is potentially malicious');
      recommendations.push('🚨 Do not proceed under any circumstances');
    } else if (threatLevel >= this.threatLevels.HIGH) {
      recommendations.push('⚠️ Highly recommended to reject this transaction');
      recommendations.push('⚠️ Verify recipient from trusted sources');
      recommendations.push('⚠️ Consider using a hardware wallet');
    } else if (threatLevel >= this.threatLevels.MEDIUM) {
      recommendations.push('🔍 Proceed with extreme caution');
      recommendations.push('🔍 Double-check all transaction details');
      recommendations.push('🔍 Verify contract address from official sources');
    } else if (threatLevel >= this.threatLevels.LOW) {
      recommendations.push('📝 Review transaction details carefully');
      recommendations.push('📝 Ensure you trust the recipient');
    } else {
      recommendations.push('✅ No major indicators found');
      recommendations.push('✅ Always verify addresses before sending');
    }

    return recommendations;
  }
}

const scanner = new AdvancedTransactionScanner();

function analyzeEmailContent(emailContent) {
  const text = emailContent.toLowerCase();
  const indicators = [
    { pattern: /urgent|immediately|final warning|act now/i, label: 'Urgency or pressure language' },
    { pattern: /verify.{0,40}(account|password|login)|account.{0,40}(suspend|verify)/i, label: 'Account verification request' },
    { pattern: /you('ve| have) won|congratulations|prize|million|free money/i, label: 'Unexpected financial incentive' },
    { pattern: /https?:\/\//i, label: 'External link detected' },
    { pattern: /password|credentials|social security|credit card/i, label: 'Request for sensitive information' },
  ];

  const riskFactors = indicators
    .filter(({ pattern }) => pattern.test(text))
    .map(({ label }) => label);
  const urls = emailContent.match(/https?:\/\/[^\s]+/gi) || [];
  const suspiciousUrls = urls.filter((url) => /\.(xyz|top|club|loan|win)(?:\/|$)|\b(bit\.ly|tinyurl\.com)\b|https?:\/\/\d{1,3}(?:\.\d{1,3}){3}/i.test(url));
  if (suspiciousUrls.length) riskFactors.push('Suspicious link destination');

  const spamScore = Math.min(99, 12 + (riskFactors.length * 18) + Math.min(12, (emailContent.match(/!/g) || []).length));
  return {
    success: true,
    isSpam: riskFactors.length >= 2 || suspiciousUrls.length > 0,
    spamScore,
    confidence: null,
    riskFactors,
    features: {
      spam_keyword_score: riskFactors.length,
      suspicious_url_ratio: urls.length ? (suspiciousUrls.length / urls.length).toFixed(2) : '0.00',
      url_count: urls.length,
    },
    analysisMethod: 'local-pattern-analysis',
    timestamp: new Date().toISOString(),
  };
}

// Email scan endpoint. A local pattern analysis keeps this API available when
// the optional Python model is not installed or has not been trained yet.
router.post('/email', async (req, res) => {
  const { emailContent } = req.body;
  if (typeof emailContent !== 'string' || !emailContent.trim()) {
    return res.status(400).json({ success: false, error: 'Email content is required' });
  }
  if (emailContent.length > 10000) {
    return res.status(400).json({ success: false, error: 'Email content must be 10,000 characters or fewer' });
  }
  const fallback = analyzeEmailContent(emailContent);
  try {
    const aiResult = await runModel('email', { emailContent });
    return res.json({
      ...fallback,
      isSpam: aiResult.is_spam || fallback.isSpam,
      spamScore: aiResult.spam_score,
      modelIsSpam: aiResult.is_spam,
      confidence: Math.round((aiResult.confidence || 0) * 100),
      riskFactors: [...new Set([...fallback.riskFactors, ...(aiResult.risk_factors || [])])],
      features: aiResult.features || fallback.features,
      analysisMethod: 'model + rules',
    });
  } catch (error) {
    console.warn('Email AI unavailable; using local analysis:', error.message);
    return res.json(fallback);
  }
});

function normalizeTransaction(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const tx = { data: input.data ?? input.input ?? '0x' };
  if (typeof tx.data !== 'string' || !/^0x([a-f0-9]{2})*$/i.test(tx.data) || tx.data.length > 100002) return null;
  if (!input.to && tx.data === '0x') return null;
  for (const key of ['from', 'to']) {
    if (input[key] == null) continue;
    if (typeof input[key] !== 'string' || !/^0x[a-f0-9]{40}$/i.test(input[key])) return null;
    tx[key] = input[key];
  }
  for (const key of ['value', 'gasPrice', 'gas']) {
    const value = input[key];
    if (value === undefined) continue;
    if (typeof value !== 'string' && !Number.isSafeInteger(value)) return null;
    if (!/^(0x[0-9a-f]{1,64}|[0-9]{1,78})$/i.test(value) || BigInt(value) >= 2n ** 256n) return null;
    tx[key] = '0x' + BigInt(value).toString(16);
  }
  return tx;
}

async function scan(tx) {
  return { success: true, analysis: await scanner.scanTransaction(tx),
    scanId: generateScanId(), timestamp: new Date().toISOString() };
}

router.post('/transaction', async (req, res, next) => {
  const tx = normalizeTransaction(req.body.transactionData);
  if (!tx) return res.status(400).json({ error: 'Provide a valid recipient or contract data and unsigned quantities in wei or hex.' });
  try {
    res.json(await scan(tx));
  } catch (error) {
    next(error);
  }
});

// A confirmed block is public; it does not expose pending wallet requests.
router.post(['/get-current-transaction', '/auto-scan'], async (req, res) => {
  const { userAddress } = req.body;
  if (typeof userAddress !== 'string' || !/^0x[a-f0-9]{40}$/i.test(userAddress)) {
    return res.status(400).json({ error: 'Valid Ethereum address required' });
  }
  try {
    const response = await fetch(rpcUrl, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_getBlockByNumber', params: ['latest', true] }),
      signal: AbortSignal.timeout(8000)
    });
    const { result } = await response.json();
    if (!response.ok || !Array.isArray(result?.transactions)) throw new Error('Block unavailable');
    const match = result.transactions.find(tx => tx.from?.toLowerCase() === userAddress.toLowerCase());
    if (!match) return res.status(404).json({ error: 'No outgoing transaction in the latest Ethereum block. Paste JSON for a manual scan.' });
    const transaction = normalizeTransaction(match);
    if (!transaction) throw new Error('Invalid block data');
    const details = req.path === '/auto-scan' ? { ...await scan(transaction), autoScanned: true } : {};
    res.json({ success: true, transaction, hash: match.hash, ...details });
  } catch {
    res.status(502).json({ error: 'Ethereum lookup unavailable. Paste JSON for a manual scan.' });
  }
});

function generateScanId() {
  return `scan_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Health check for scanner
router.get('/status', (req, res) => {
  res.json({
    status: 'operational',
    scanner: 'AdvancedTransactionScanner',
    version: '2.0.0',
    lastUpdated: new Date().toISOString(),
    threatDatabase: {
      blacklistedAddresses: MALICIOUS_PATTERNS.blacklistedAddresses.size,
      suspiciousMethods: MALICIOUS_PATTERNS.suspiciousMethods.size,
      knownExploits: MALICIOUS_PATTERNS.knownExploits.size
    },
    network: 'Ethereum mainnet',
    features: ['ai-integration', 'auto-scan']
  });
});

module.exports = router;
