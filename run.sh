#!/bin/bash
# ./run.sh check          headless checks (tests/check.gd)
# ./run.sh shots          screenshots of Day 1 into shots/ (needs xvfb-run)
# ./run.sh export         Windows build into export/windows/ (needs the 4.5.1 export templates)
cd "$(dirname "$0")"
G=${GODOT:-godot}
[ -d .godot/imported ] || $G --headless --path . --import >/dev/null 2>&1
case "$1" in
  check) $G --headless --path . --script res://tests/check.gd 2>&1 | grep -vE "^\s*$|Godot Engine" ;;
  shots) timeout 300 xvfb-run -a -s "-screen 0 1280x720x24" $G --rendering-driver opengl3 --resolution 1280x720 --path . --script res://tests/shots.gd 2>&1 | grep -vE "ALSA|^\s*$|audio|Godot Engine" ;;
  export) mkdir -p export/windows && $G --headless --path . --export-release "Windows" export/windows/ContraryQuest.exe 2>&1 | grep -E "ERROR|DONE.*savepack" ;;
  *) echo "usage: ./run.sh check|shots|export" ;;
esac
