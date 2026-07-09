#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERVER_PLIST="$HOME/Library/LaunchAgents/com.local.uae-yield-dashboard.server.plist"
REFRESH_PLIST="$HOME/Library/LaunchAgents/com.local.uae-yield-dashboard.refresh.plist"
NODE_BIN="$(command -v node)"
NPM_BIN="$(command -v npm)"

mkdir -p "$HOME/Library/LaunchAgents" "$ROOT_DIR/logs"

cat > "$SERVER_PLIST" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN"
  "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.local.uae-yield-dashboard.server</string>
  <key>WorkingDirectory</key>
  <string>$ROOT_DIR</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>NODE_ENV</key>
    <string>production</string>
    <key>PORT</key>
    <string>4007</string>
    <key>REFRESH_TIME</key>
    <string>08:00</string>
  </dict>
  <key>ProgramArguments</key>
  <array>
    <string>$NODE_BIN</string>
    <string>server/index.js</string>
  </array>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>StandardOutPath</key>
  <string>$ROOT_DIR/logs/launchd-server.out.log</string>
  <key>StandardErrorPath</key>
  <string>$ROOT_DIR/logs/launchd-server.err.log</string>
</dict>
</plist>
PLIST

cat > "$REFRESH_PLIST" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN"
  "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.local.uae-yield-dashboard.refresh</string>
  <key>WorkingDirectory</key>
  <string>$ROOT_DIR</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>$(dirname "$NODE_BIN"):$(dirname "$NPM_BIN"):/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin</string>
    <key>REFRESH_TIME</key>
    <string>08:00</string>
  </dict>
  <key>ProgramArguments</key>
  <array>
    <string>$NPM_BIN</string>
    <string>run</string>
    <string>refresh</string>
    <string>--</string>
    <string>launchd</string>
  </array>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key>
    <integer>8</integer>
    <key>Minute</key>
    <integer>0</integer>
  </dict>
  <key>StandardOutPath</key>
  <string>$ROOT_DIR/logs/launchd-refresh.out.log</string>
  <key>StandardErrorPath</key>
  <string>$ROOT_DIR/logs/launchd-refresh.err.log</string>
</dict>
</plist>
PLIST

launchctl unload "$SERVER_PLIST" >/dev/null 2>&1 || true
launchctl unload "$REFRESH_PLIST" >/dev/null 2>&1 || true
launchctl load "$SERVER_PLIST"
launchctl load "$REFRESH_PLIST"
echo "Installed dashboard server LaunchAgent: $SERVER_PLIST"
echo "Installed daily refresh LaunchAgent: $REFRESH_PLIST"
