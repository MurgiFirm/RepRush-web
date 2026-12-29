#!/usr/bin/env bash
# Sets up one working copy of the v3 build: worktree, ports, env, packages, data.
#
# Why it exists: five squads work at once and must never share a port or a
# database. One script means every copy is built the same way.
# Load-bearing fact: `node_modules` is hard-linked from `main`, so it costs no
# disk and seconds instead of minutes. Never edit a file inside it, and never
# run `npm install` in a squad copy: the change would leak into every other one.
#
#   bash tools/squad.sh <main|a|b|c|d|e|a2|a3|m> [env|links|tree]   (no step = all)
set -euo pipefail
name=$1; step=${2:-all}
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
case $name in main) n=0;; a) n=1;; b) n=2;; c) n=3;; d) n=4;; e) n=5;; a2) n=6;; a3) n=7;; m) n=8;; *) echo "unknown squad $name"; exit 1;; esac
web=41${n}0; api=41${n}1; dir="$root/$name"

if [[ $step == all || $step == tree ]] && [[ ! -d $dir ]]; then
  git -C "$root/main" worktree add -q -b "v3-$name" "$dir" v3
fi

if [[ $step == all || $step == env ]]; then
  cat > "$dir/backend/.env" <<X
# Local v3 build, squad $name. Email, push and Clerk are blank on purpose.
JWT_SECRET=local-only-v3-build-secret-not-for-any-server
JWT_EXPIRY=30d
RESEND_API_KEY=
RESEND_FROM_EMAIL=
ADMIN_EMAIL=owner@reprush.test
ADMIN_PASSWORD=TestRush@2025
PORT=$api
FRONTEND_URL=http://localhost:$web
NODE_ENV=development
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=
REMINDER_TZ=Asia/Dhaka
CLERK_SECRET_KEY=
X
  cat > "$dir/frontend/.env.local" <<X
NEXT_PUBLIC_API_URL=http://localhost:$api
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_DEV_ACCOUNTS=Loaded:test@reprush.test:TestRush@2025,Admin:admin@reprush.test:TestRush@2025
X
fi

if [[ $name != main ]] && [[ $step == all || $step == links ]]; then
  for part in backend frontend; do
    [[ -d $dir/$part/node_modules ]] || cp -al "$root/main/$part/node_modules" "$dir/$part/node_modules"
  done
fi
echo "$name ready: web http://localhost:$web  api http://localhost:$api/api"
