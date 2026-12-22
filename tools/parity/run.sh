#!/usr/bin/env bash
# Builds both sites with booking closed and open, captures them and compares.
#   tools/parity/run.sh <work dir> [gatsby|astro|compare ...]
set -euo pipefail
cd "$(dirname "$0")/../.."
work=$(realpath -m "$1")
shift
steps=${*:-gatsby astro compare}
export DEPLOY_URL=http://localhost:9000
constants=src/constants/index.ts
cp "$constants" "$work.constants.bak" 2>/dev/null || { mkdir -p "$work" && cp "$constants" "$work.constants.bak"; }
trap 'cp "$work.constants.bak" "$constants"' EXIT

for step in $steps; do
  for state in closed open; do
    value=$([ $state = open ] && echo true || echo false)
    case $step in
      gatsby | astro)
        sed -i "s/ENABLE_BOOKING: boolean = \w*/ENABLE_BOOKING: boolean = $value/" $constants
        if [ $step = gatsby ]; then
          yarn -s build >"$work/$step-$state.log" 2>&1
          built=public
        else
          (cd astro && yarn -s build) >"$work/$step-$state.log" 2>&1
          built=astro/dist
        fi
        rm -rf "$work/site-$step-$state" "$work/$step/$state"
        cp -r "$built" "$work/site-$step-$state"
        node tools/parity/capture.js "$work/site-$step-$state" "$work/$step/$state" $state
        cp "$work.constants.bak" "$constants"
        ;;
      compare)
        echo "=== booking $state"
        python3 tools/parity/compare.py "$work/gatsby/$state" "$work/astro/$state" "$work/diff/$state"
        ;;
    esac
  done
done
