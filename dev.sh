#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
printf '开发首页：http://127.0.0.1:%s/#/main\n' "${HUTAO_WEB_PORT:-5173}"
exec npm run dev:full
