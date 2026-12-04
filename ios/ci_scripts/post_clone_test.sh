#!/bin/sh
# Checks the Local.xcconfig that ci_post_clone.sh writes from a workflow's environment. Xcode Cloud only runs the
# ci_*.sh names, so this file never runs there. Also checks that the apps take their version from project.yml: the App
# Store refuses a build whose version is not above the one on sale.
set -e

here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/repository/ios" "$work/bin"
printf '#!/bin/sh\n' > "$work/bin/xcodegen"
chmod +x "$work/bin/xcodegen"

run() {
  rm -f "$work/repository/ios/Local.xcconfig"
  env -i PATH="$work/bin:/usr/bin:/bin" CI_PRIMARY_REPOSITORY_PATH="$work/repository" "$@" sh "$here/ci_post_clone.sh"
}

expect() {
  if [ "$1" != "$2" ]; then
    printf 'FAIL %s\n--- expected\n%s\n--- got\n%s\n' "$3" "$2" "$1"
    exit 1
  fi
}

run NUO_DEVELOPMENT_TEAM=A1B2C3D4E5 NUO_BUNDLE_ID=com.lumenstudio.nuo NUO_STORAGE_PREFIX=lumen \
  NUO_EXTRA_URL_SCHEME=lumen NUO_PUSH_RELAY_URL=https://push.lumenstudio.example
expect "$(cat "$work/repository/ios/Local.xcconfig")" 'DEVELOPMENT_TEAM = A1B2C3D4E5
NUO_BUNDLE_ID = com.lumenstudio.nuo
NUO_APP_GROUP = group.com.lumenstudio.nuo
NUO_PUSH_RELAY_URL = https:/$()/push.lumenstudio.example
NUO_STORAGE_PREFIX = lumen
NUO_EXTRA_URL_SCHEME = lumen' "store settings and an escaped URL"

run NUO_DEVELOPMENT_TEAM=A1B2C3D4E5 NUO_BUNDLE_ID=com.lumenstudio.nuo NUO_APP_GROUP=group.com.lumenstudio.shared
expect "$(cat "$work/repository/ios/Local.xcconfig")" 'DEVELOPMENT_TEAM = A1B2C3D4E5
NUO_BUNDLE_ID = com.lumenstudio.nuo
NUO_APP_GROUP = group.com.lumenstudio.shared' "identity only, Base.xcconfig keeps the other defaults"

run
expect "$(ls "$work/repository/ios")" '' "no bundle identifier, no Local.xcconfig"

echo "ci_post_clone.sh: 3 cases pass"

for target in Nuo Widgets Watch Watch/Complications Share Mac; do
  version=$(plutil -extract CFBundleShortVersionString raw "$here/../$target/Info.plist")
  expect "$version" '$(MARKETING_VERSION)' "version of $target/Info.plist"
done
echo "Info.plist: 6 versions come from project.yml"
