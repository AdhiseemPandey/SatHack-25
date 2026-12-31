const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const AI_ROOT = path.resolve(__dirname, '../../../ai-models');
const local = path.resolve(AI_ROOT, '../.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const python = process.env.PYTHON_BIN || (fs.existsSync(local) ? local : 'python');

function runModel(modelType, payload = {}, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    const child = spawn(python, ['-X', 'utf8', '-B', 'predict.py', modelType], {
      cwd: AI_ROOT, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore']
    });
    let stdout = '';
    const timer = setTimeout(() => child.kill(), timeoutMs);
    child.stdout.setEncoding('utf8').on('data', data => { stdout += data; });
    child.on('error', reject);
    child.stdin.on('error', reject);
    child.on('close', code => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error('Python scanner unavailable'));
      try {
        resolve(JSON.parse(stdout));
      } catch {
        reject(new Error('Invalid scanner response'));
      }
    });
    child.stdin.end(JSON.stringify(payload));
  });
}

module.exports = { runModel };
