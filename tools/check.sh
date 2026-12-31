#!/bin/sh
# tools/check.sh   does every import of both pages lead somewhere? Takes a second; builds nothing that stays. Says "clean", or "FAILED" and why
cd "$(dirname "$0")/.." || exit 2; O=$(mktemp -d); bad=0
CHECK=1 nice node_modules/.bin/vite build --outDir "$O/out" --minify false > "$O/log" 2>&1 || bad=1
grep -i -A8 "error\|warn\|not exported" "$O/log" | grep -v "^ *at " | cut -c1-300; rm -r "$O"
for f in server/*.js; do node --check "$f" || bad=1; done
[ $bad = 0 ] && echo clean || { echo FAILED; exit 1; }
