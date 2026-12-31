#!/bin/bash
# all rule tests, one process per file, five at a time, the long ones first. tools/tests.sh [part of a file name ..]
cd "$(dirname "$0")/.." || exit 1; D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
L=$(ls -S tests/*.test.js | grep -E "$(IFS='|'; echo "${*:-.}")"); L="$(echo "$L" | grep -E 'group|life|isle|footing')
$(echo "$L" | grep -vE 'group|life|isle|footing')"
echo "$L" | grep . | xargs -P 5 -I{} sh -c 'f={}; o="'"$D"'/$(basename $f)"; s=$(date +%s.%N); nice timeout 100 bun test --timeout 20000 $f > "$o" 2>&1; echo $? > "$o.code"; echo "$(echo "$(date +%s.%N) - $s" | bc) $f" > "$o.time"'
bad=0; for c in "$D"/*.code; do o=${c%.code}; if [ "$(cat "$c")" != 0 ]; then bad=1; echo "== $(basename "$o")"; grep -E '^\(fail\)|^error|Expected|Received|^[+-] |at <anon|SyntaxError|not found' "$o" | cut -c1-300 | head -40; fi; done
echo "$(grep -hE '^ *[0-9]+ pass' "$D"/*.test.js | awk '{n+=$1} END {print n}') pass, $(grep -hE '^ *[0-9]+ fail' "$D"/*.test.js | awk '{n+=$1} END {print n}') fail; slowest: $(sort -rn "$D"/*.time | head -2 | awk '{printf "%.0f s %s  ", $1, $2}')"; exit $bad
