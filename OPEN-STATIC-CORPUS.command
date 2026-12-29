#!/bin/zsh
cd "${0:A:h}" || exit 1
if [[ "$(curl -fsS --max-time 2 http://127.0.0.1:8767/kusur-preview 2>/dev/null)" == kusur-preview ]]; then
  open http://127.0.0.1:8767/
else
  exec python3 tools/preview_static.py --open
fi
