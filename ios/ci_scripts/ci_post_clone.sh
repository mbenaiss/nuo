#!/bin/sh
set -e

if ! command -v xcodegen >/dev/null 2>&1; then
  brew install xcodegen
fi

cd "$CI_PRIMARY_REPOSITORY_PATH/ios"

# Local.xcconfig is not in the repository: the workflow's environment variables give the signing identity and the
# published build's settings (Local.xcconfig.example). `//` starts a comment in an xcconfig, hence `/$()/` in URLs.
if [ -n "$NUO_BUNDLE_ID" ]; then
  {
    echo "DEVELOPMENT_TEAM = ${NUO_DEVELOPMENT_TEAM}"
    echo "NUO_BUNDLE_ID = ${NUO_BUNDLE_ID}"
    echo "NUO_APP_GROUP = ${NUO_APP_GROUP:-group.${NUO_BUNDLE_ID}}"
    for name in NUO_DEFAULT_GATEWAY NUO_PUSH_RELAY_URL NUO_STORAGE_PREFIX NUO_EXTRA_URL_SCHEME; do
      value=$(printenv "$name" || true)
      if [ -n "$value" ]; then
        echo "$name = $(printf '%s' "$value" | sed 's#//#/$()/#g')"
      fi
    done
  } > Local.xcconfig
fi

xcodegen generate
