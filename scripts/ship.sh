#!/usr/bin/env bash
# Ship the game: check it, push it, deploy it to the website, then check the website.
# (npm run ship. See "Testing and shipping" in AGENTS.md.) Stops at the first thing that's wrong.
set -euo pipefail
cd "$(dirname "$0")/.."

# Only main is ever deployed (never art/psychedelic-garden, or any other branch).
branch=$(git rev-parse --abbrev-ref HEAD)
if [ "$branch" != "main" ]; then
  echo "✋ On branch $branch: only main is deployed." >&2
  exit 1
fi

# Vercel uploads this folder as it is, so what goes into the game must all be committed:
# then the website is exactly the commit that was checked.
BUILD=(src public api server scripts/gameDatabase.js scripts/ideas.mjs index.html editor.html vite.config.js package.json package-lock.json .vercelignore)
dirty=$(git status --porcelain -- "${BUILD[@]}")
if [ -n "$dirty" ]; then
  echo "✋ Not committed yet (it would go to the website unchecked):" >&2
  echo "$dirty" >&2
  exit 1
fi

npm run check
git push origin main
npx vercel@latest deploy --prod --yes
if ! npm run check:live; then
  echo "❌ The website failed its check: rolling back to the last deploy." >&2
  npx vercel@latest rollback --yes
  npm run check:live || echo "❌ The website still fails after rolling back!" >&2
  exit 1
fi
echo "✅ Shipped $(git rev-parse --short HEAD)."
