#!/usr/bin/env bash
# Prints the notes of a gateway release (.github/workflows/release.yml): .github/releases/<version>.md when it exists,
# else the commits that touched the gateway since the previous release; then how to install that version.
#
#   scripts/gateway-release-notes.sh 1.2.0
set -euo pipefail

version="${1:?usage: gateway-release-notes.sh <version>}"
tag="gateway-v$version"
cd "$(dirname "$0")/.."

if [[ -f ".github/releases/$version.md" ]]; then
  cat ".github/releases/$version.md"
else
  previous="$(git describe --tags --abbrev=0 --match 'gateway-v*' --exclude "$tag" 2>/dev/null || true)"
  printf '## Changes\n\n'
  git log --format='- %s' "${previous:+$previous..}HEAD" -- gateway scripts deploy install.sh
fi

cat <<NOTES

## Install or update

\`\`\`sh
curl -fsSL https://raw.githubusercontent.com/mbenaiss/nuo/$tag/install.sh | bash -s -- --ref $tag
\`\`\`

On a gateway already installed, the same command moves it to this version and keeps your settings and data. Without
\`--ref\`, the installer and \`nuo update\` follow the \`main\` branch.
Guide: [docs/install.md](https://github.com/mbenaiss/nuo/blob/$tag/docs/install.md).
NOTES
