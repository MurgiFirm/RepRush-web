#!/usr/bin/env bash
# The full check for one working copy: `bash tools/check.sh [quick]`
#
# Runs its parts side by side, because they do not depend on each other: the
# backend build and the frontend build (with type checking). There is no lint
# step because this repository has never had an ESLint config.
#   quick  type checks only, no `.next` written. Safe while the dev server runs.
# Only two full checks may run at once on this computer, so a full run takes one
# of two slots and waits when both are busy.
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"; out="$here/tools/robot/out"; mkdir -p "$out"
nx="node_modules/next/dist/bin/next"; tsc="node_modules/typescript/bin/tsc"
if [[ ${1:-} == quick ]]; then
  (cd "$here/backend"  && node $tsc --noEmit --incremental --tsBuildInfoFile "$out/be.tsbuildinfo" -p tsconfig.json > "$out/be.log" 2>&1) & p1=$!
  (cd "$here/frontend" && node $tsc --noEmit --incremental --tsBuildInfoFile "$out/fe.tsbuildinfo" -p tsconfig.json > "$out/fe.log" 2>&1) & p2=$!
else
  slots="$here/../.slots"; mkdir -p "$slots"
  while :; do
    # A slot older than 10 minutes belongs to a run that died.
    find "$slots" -mindepth 1 -maxdepth 1 -mmin +10 -exec rmdir {} \; 2>/dev/null
    for s in 1 2; do mkdir "$slots/$s" 2>/dev/null && { slot="$slots/$s"; break 2; }; done
    sleep 2
  done
  trap 'rmdir "$slot" 2>/dev/null' EXIT
  (cd "$here/backend"  && npm run -s build > "$out/be.log" 2>&1) & p1=$!
  (cd "$here/frontend" && node $nx build > "$out/fe.log" 2>&1) & p2=$!
fi
bad=0
wait $p1 || { bad=1; echo "BACKEND FAILED"; tail -40 "$out/be.log"; }
wait $p2 || { bad=1; echo "FRONTEND FAILED"; tail -40 "$out/fe.log"; }
[[ $bad == 0 ]] && echo "ALL CHECKS PASS (${1:-full})"
exit $bad
