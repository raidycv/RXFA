#!/bin/sh
set -eu
cd "$(dirname "$0")"
root=${1:-}
case "$root" in /*) ;; *) echo 'Provide the absolute directory containing your Mainsail or Fluidd index.html.' >&2; exit 2;; esac
test -f "$root/index.html" || { echo 'No existing frontend index.html here.' >&2; exit 1; }
file="$root/rxfa.html"
if [ -e "$file" ] || [ -L "$file" ]; then echo "Already exists: $file. Back it up and move it before installing."; exit 1; fi
( set -C; cat web/index.html > "$file" )
chmod 644 "$file"
echo 'Installed. Open /rxfa.html at your printer web address. Demo mode starts first.'
