#!/bin/bash
# This site's own rules, run by device-check's push-checks.sh before every push (and by hand: bash tools/pre-push-checks.sh).
set -e
B="${1:-http://localhost:4183}"; URL="${B%/}/" node tools/puzzle-labels-check.mjs
# the icon-spot review option B too, while that local switch exists
grep -q "rv-pzi" dist/index.html 2>/dev/null && PZI=b URL="${B%/}/" node tools/puzzle-labels-check.mjs | tail -1
