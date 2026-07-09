#!/usr/bin/env bash
set -euo pipefail

SERVER_PLIST="$HOME/Library/LaunchAgents/com.local.uae-yield-dashboard.server.plist"
REFRESH_PLIST="$HOME/Library/LaunchAgents/com.local.uae-yield-dashboard.refresh.plist"

launchctl unload "$SERVER_PLIST" >/dev/null 2>&1 || true
launchctl unload "$REFRESH_PLIST" >/dev/null 2>&1 || true
rm -f "$SERVER_PLIST" "$REFRESH_PLIST"
echo "Removed dashboard server LaunchAgent: $SERVER_PLIST"
echo "Removed daily refresh LaunchAgent: $REFRESH_PLIST"
