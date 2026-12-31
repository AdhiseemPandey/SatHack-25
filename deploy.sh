#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
npm run train:ai
npm run build
npm test
bundle="deploy-${1:-staging}-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$bundle"/{frontend,backend,ai-models}
cp Sovereign-Identity-Guardian-QA.pdf "$bundle/"
cp -R frontend/build "$bundle/frontend/"
cp -R backend/{src,package.json,package-lock.json} "$bundle/backend/"
cp -R ai-models/{requirements.txt,*.py,trained} "$bundle/ai-models/"
for scanner in email_scanner transaction_scanner daily_usage_scanner; do
  mkdir -p "$bundle/ai-models/$scanner"
  cp ai-models/"$scanner"/*.py "$bundle/ai-models/$scanner/"
done
cat > "$bundle/start.sh" <<'START'
#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
npm ci --prefix backend --omit=dev
python3 -m venv .venv
.venv/bin/python -m pip install -r ai-models/requirements.txt
NODE_ENV=production node backend/src/server.js
START
chmod +x "$bundle/start.sh"
echo "Local deployment bundle: $bundle"
