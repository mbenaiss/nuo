#!/usr/bin/env bash
# Installs, on the Mac you sit at, the program that lets your Nuo gateway use it (docs/companion.md).
#   gateway/scripts/companion.sh install --url https://nuo.example.com [--name "MacBook"] [--insecure-http]
#   gateway/scripts/companion.sh uninstall
#   gateway/scripts/companion.sh plist        prints the launch agent without installing it
# Running install again updates the program and keeps the link. The gateway itself stays on its server.
set -euo pipefail

[[ "$(uname)" == Darwin ]] || { echo "this script is for macOS" >&2; exit 1; }
cd "$(dirname "$0")/.."
SELF="$PWD/scripts/companion.sh"

LABEL=nuo.companion
DIR="${NUO_COMPANION_DIR:-$HOME/Library/Application Support/Nuo Companion}"
BIN="$DIR/nuo-companion"
AGENT="$HOME/Library/LaunchAgents/$LABEL.plist"
LOG="$HOME/Library/Logs/nuo-companion.log"

escape() { sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g' <<<"$1"; }

# SuccessfulExit: the program ends with 0 when the app removed this Mac, and must not come back then.
plist() {
  cat <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array>
    <string>$(escape "$BIN")</string>
    <string>run</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>NUO_COMPANION_DIR</key><string>$(escape "$DIR")</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key>
  <dict>
    <key>SuccessfulExit</key><false/>
  </dict>
  <key>ProcessType</key><string>Interactive</string>
  <key>StandardOutPath</key><string>$(escape "$LOG")</string>
  <key>StandardErrorPath</key><string>$(escape "$LOG")</string>
</dict>
</plist>
PLIST
}

unload() { launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true; }

case "${1:-}" in
  install)
    shift
    command -v bun >/dev/null || { echo "install Bun first: https://bun.com" >&2; exit 1; }
    umask 077
    mkdir -p "$DIR" "$(dirname "$AGENT")" "$(dirname "$LOG")"
    bun build --compile src/companion/main.ts --outfile "$BIN.new" >/dev/null
    mv -f "$BIN.new" "$BIN"
    export NUO_COMPANION_DIR="$DIR"
    if [[ ! -f "$DIR/config.json" ]]; then "$BIN" pair "$@"; fi
    plist >"$AGENT"
    unload
    launchctl bootstrap "gui/$(id -u)" "$AGENT"
    "$BIN" status
    echo "log: $LOG"
    ;;
  uninstall)
    unload
    rm -f "$AGENT" "$BIN" "$DIR/config.json"
    echo "uninstalled; also remove this Mac in the Nuo app, Settings > Computers"
    echo "its Chrome profile, with the sessions you opened there, is kept in: $DIR/chrome"
    ;;
  plist) plist ;;
  *)
    sed -n '2,6s/^# \{0,1\}//p' "$SELF"
    exit 2
    ;;
esac
