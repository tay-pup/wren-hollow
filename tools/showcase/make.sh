#!/usr/bin/env bash
# Build the showcase video end to end. Needs Chrome, Node 18+, ffmpeg on PATH,
# and the game served at http://localhost:5180 (node serve.mjs 5180).
# usage: bash tools/showcase/make.sh [outDir]   (default: tools/showcase/out)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ASSETS="$HERE/../../assets/audio"
OUT="${1:-$HERE/out}"
mkdir -p "$OUT"
cd "$OUT"
rm -rf frames profile   # a fresh profile: no cached modules from an older build

node "$HERE/capture.mjs" frames 5000 "$HERE/director.js" 30 1280 724 | tee capture.log | grep -vE '^cast timeout'
N=$(ls frames/*.jpg | wc -l)

# Every frame's marker strip must match its frame number's parity.
ffmpeg -loglevel error -framerate 30 -i frames/f%05d.jpg \
  -vf "crop=1280:2:0:721,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=marker.txt" -f null -
grep -o 'YAVG=[0-9.]*' marker.txt | cut -d= -f2 |
  awk '{e=(NR-1)%2; g=($1>128)?1:0; if (e!=g) {bad++; b=b" "(NR-1)}} END {print "frames", NR, "out of sync:", bad+0, substr(b,1,300)}'

SECS=$(awk "BEGIN {print $N / 30}")
node "$HERE/fixlog.mjs" frames/audio_log.json audio_log_fixed.json
node "$HERE/mix.mjs" audio_log_fixed.json "$ASSETS" "$SECS" mix.f32

# Master (crop the marker, lift the mix ~6.5 dB to about -16 LUFS), then two
# deliverables: 5 Mbps for the desktop, ~27 MB for a phone (30 MiB limit).
ffmpeg -hide_banner -loglevel error -y -framerate 30 -i frames/f%05d.jpg -f f32le -ar 48000 -ac 2 -i mix.f32 \
  -filter:v "crop=1280:720:0:0" -filter:a "volume=6.5dB,alimiter=limit=0.89:level=false" \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest master.mp4
for spec in "5M 8M 10M 192k WrenHollow_showcase.mp4" "1700k 2600k 3400k 96k WrenHollow_showcase_phone.mp4"; do
  set -- $spec
  ffmpeg -hide_banner -loglevel error -y -i master.mp4 -c:v libx264 -preset slow -b:v "$1" -pass 1 -passlogfile p2 -an -f null -
  ffmpeg -hide_banner -loglevel error -y -i master.mp4 -c:v libx264 -preset slow -b:v "$1" -maxrate "$2" -bufsize "$3" -pass 2 -passlogfile p2 \
    -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a "$4" "$5"
done
rm -f master.mp4 p2-0.log p2-0.log.mbtree
ls -la "$OUT"/*.mp4
