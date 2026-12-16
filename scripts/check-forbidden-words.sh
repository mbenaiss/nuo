#!/bin/sh
# Fails when a text holds one of the words that must never appear in a branch name,
# a commit message (trailers and attribution lines included) or a pull request's title and body.
#
#   scripts/check-forbidden-words.sh LABEL [FILE]     reads stdin when FILE is left out
#
# The words are an extended regular expression, matched case-insensitively, in
# NUO_FORBIDDEN_WORDS.
set -eu

pattern="${NUO_FORBIDDEN_WORDS:-claude}"
label="${1:?usage: check-forbidden-words.sh LABEL [FILE]}"
file="${2:--}"

hits=$(grep -inE -- "$pattern" "$file" || true)
if [ -n "$hits" ]; then
	echo "✗ $label : mot interdit ($pattern) trouvé" >&2
	printf '%s\n' "$hits" | sed 's/^/    /' >&2
	exit 1
fi
