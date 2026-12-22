#!/bin/zsh
# usage: runjs.sh file.js
# Runs the JS in the active tab of the dedicated test window and prints the return value.
# Env: BROWSER (default "Google Chrome"; any Chromium browser: Vivaldi, Brave Browser, Microsoft Edge, Arc)
#      QA_DIR  (default /tmp/qa-ui; the window id lives in $QA_DIR/winid.txt, written by newwin.sh)
QA_DIR=${QA_DIR:-/tmp/qa-ui}
BROWSER=${BROWSER:-Google Chrome}
WID=$(cat "$QA_DIR/winid.txt" 2>/dev/null) || { echo "no window id: run newwin.sh first" >&2; exit 1; }
osascript <<OSA
set js to read POSIX file "$1" as «class utf8»
tell application "$BROWSER" to execute active tab of window id $WID javascript js
OSA
