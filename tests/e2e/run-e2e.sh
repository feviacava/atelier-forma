#!/bin/sh
# Testes de interface SIMULADOS (Supabase falso). Requer: pip install playwright && playwright install
cd "$(dirname "$0")/../.." && (python3 -m http.server 8765 >/dev/null 2>&1 &) && sleep 1
cd tests/e2e && for t in newuser cloud conflict delete delete_fallback compat a11y; do echo "== $t"; python3 $t.py || exit 1; done
