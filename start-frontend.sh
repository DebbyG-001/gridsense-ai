#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/frontend"
[ -d node_modules ] || npm install
echo "Dashboard on http://localhost:5173"
npm run dev
