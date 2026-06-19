#!/usr/bin/env zsh
set -euo pipefail
source ~/.zshrc 2>/dev/null || true

repo="ixiangqi/ixiangqi.github.io"
remote="https://github.com/${repo}.git"

# 1. auth with personal account via gh
gh auth status
gh auth setup-git

# 2. create org repo if missing
if gh repo view "$repo" >/dev/null 2>&1; then
	echo "repo $repo exists"
else
	echo "creating repo $repo"
	gh repo create "$repo" --public
fi

# 3. wire origin remote
if git remote | grep -q "^origin$"; then
	git remote set-url origin "$remote"
else
	git remote add origin "$remote"
fi

# 4. build into docs/
npm install
npm run build

# 5. commit + push
git add -A
git commit -m "deploy $(date +%F-%H%M%S)" || echo "nothing to commit"
git branch -M main
git push -u origin main

# 6. enable GitHub Pages from main /docs (idempotent)
gh api -X POST "repos/${repo}/pages" -f "source[branch]=main" -f "source[path]=/docs" 2>/dev/null \
	|| gh api -X PUT "repos/${repo}/pages" -f "source[branch]=main" -f "source[path]=/docs"

echo "deployed -> https://ixiangqi.github.io/"
