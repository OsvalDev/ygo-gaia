#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT_DIR="${SCRIPT_DIR}/dist"

mkdir -p "${OUT_DIR}"

docker build \
  --target artifacts \
  --output "type=local,dest=${OUT_DIR}" \
  "${SCRIPT_DIR}"

echo "Built ocgcore.mjs and ocgcore.wasm in ${OUT_DIR}"
