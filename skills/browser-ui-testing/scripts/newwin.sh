#!/bin/zsh
# usage: newwin.sh [url]
# Opens a dedicated browser window for testing (so the user's own tabs are never touched),
# saves its id to $QA_DIR/winid.txt, and optionally navigates it to a URL.
QA_DIR=${QA_DIR:-/tmp/qa-ui}
BROWSER=${BROWSER:-Google Chrome}
mkdir -p "$QA_DIR/ev"
osascript -e "tell application \"$BROWSER\" to make new window" \
          -e "tell application \"$BROWSER\" to get id of front window" > "$QA_DIR/winid.txt"
WID=$(cat "$QA_DIR/winid.txt")
if [[ -n "$1" ]]; then
  osascript -e "tell application \"$BROWSER\" to set URL of active tab of window id $WID to \"$1\""
fi
echo "window $WID"
