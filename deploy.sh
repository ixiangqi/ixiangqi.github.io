#!/usr/bin/env zsh
set -euo pipefail
source ~/.zshrc 2>/dev/null || true

repo="ixiangqi/ixiangqi.github.io"
remote="https://github.com/${repo}.git"

# 0. refuse to run anywhere but this repo.
#
# A second copy of this source sits inside the rock2 monorepo at server/wheel/xiangqi, and
# that copy has no .git of its own — rock2 records it as a bare gitlink. So every git command
# below would resolve to rock2 instead: step 3 would repoint the monorepo's origin at this
# public repo, and step 5 would `git add -A` the whole private monorepo and push it there.
# The check is the file this script lives next to, so it passes only in a real clone.
top=$(git rev-parse --show-toplevel)
if [ -f "$top/scripts/make-icons.mjs" ]; then
	echo "deploying from $top"
else
	echo "refusing to run: git here resolves to $top, not the xiangqi repo." >&2
	echo "run this from a real clone (git clone $remote), never from rock2/server/wheel/xiangqi." >&2
	exit 1
fi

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
