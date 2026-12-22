#!/bin/zsh
# usage: resize.sh WIDTH HEIGHT   -> resizes the test window (desktop/tablet viewport checks)
QA_DIR=${QA_DIR:-/tmp/qa-ui}; BROWSER=${BROWSER:-Google Chrome}
WID=$(cat "$QA_DIR/winid.txt")
osascript -e "tell application \"$BROWSER\" to set bounds of window id $WID to {0, 0, $1, $2}"
