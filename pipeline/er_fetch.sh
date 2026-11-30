#!/bin/bash
# Download Cambridge examiner reports (2019-2025) for the given syllabus codes into pipeline/er
cd "$(dirname "$0")/er"
for code in "$@"; do for y in 19 20 21 22 23 24 25; do for s in m s w; do
  f=${code}_${s}${y}_er.pdf
  if [ -s "$f" ] && head -c 4 "$f" | grep -q "%PDF" && tail -c 1024 "$f" | grep -q "%%EOF"; then continue; fi
  curl -s -L --retry 3 --retry-delay 3 -A "Mozilla/5.0" -o "$f" "https://pastpapers.papacambridge.com/directories/CAIE/CAIE-pastpapers/upload/$f"
  if head -c 4 "$f" 2>/dev/null | grep -q "%PDF" && tail -c 1024 "$f" | grep -q "%%EOF"; then echo "ok $f"; else rm -f "$f"; echo "none $f"; fi
  sleep 1
done; done; done
