const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const windows = process.platform === 'win32';
const local = path.join(root, '.venv', windows ? 'Scripts/python.exe' : 'bin/python');

function run(program, args) {
  const result = spawnSync(program, args, { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}

if (process.argv[2] === 'install') {
  if (!fs.existsSync(local)) run(windows ? 'python' : 'python3', ['-m', 'venv', '.venv']);
  run(local, ['-m', 'pip', 'install', '-r', 'ai-models/requirements.txt']);
} else {
  run(process.env.PYTHON_BIN || local, ['-B', '-X', 'utf8', 'ai-models/train_all_models.py', ...process.argv.slice(3)]);
}
