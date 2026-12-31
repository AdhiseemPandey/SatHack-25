#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
npm run setup
echo 'Start both development servers with npm run dev.'
