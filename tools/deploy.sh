#!/bin/sh
# Cloudflare Pages(アカウント「ゲーム」、プロジェクト yoke-boxer → https://yoke-boxer.pages.dev/)へ公開。README などは上げない。
set -e
cd "$(dirname "$0")/.."
for f in js/*.js; do node --check "$f"; done
rm -rf dist && mkdir dist && cp -r index.html favicon.svg apple-touch-icon.png og.png css js dist/
export CLOUDFLARE_ACCOUNT_ID=e000a5837420daecad144fe58772ce74 WRANGLER_HIDE_BANNER=true
npx -y wrangler@4.176.0 pages deploy dist --project-name yoke-boxer --branch main --commit-dirty=true
