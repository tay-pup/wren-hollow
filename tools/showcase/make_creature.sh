#!/usr/bin/env bash
# The creature reel from the real game, with its sound: headless Chrome on
# Ultra, frame-exact, 1080p30, the soundtrack rebuilt from the game's own sound
# files (the same log and mixer as make.sh). Route: creature_director.js.
# Needs Chrome, Node 18+, ffmpeg on PATH and the game served at
# http://localhost:5180 (node serve.mjs 5180).
# usage: bash tools/showcase/make_creature.sh [outDir]   (default: tools/showcase/out_creature)
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ASSETS="$HERE/../../assets/audio"
OUT="${1:-$HERE/out_creature}"
mkdir -p "$OUT"
cd "$OUT"
rm -rf frames profile audio_log.json   # a fresh profile: no cached modules from an older build

node "$HERE/capture.mjs" frames 2400 "$HERE/creature_director.js" 30 1920 1084 > capture.log 2>&1
N=$(ls frames/*.jpg | wc -l)

# Every frame's marker strip must match its frame number's parity.
ffmpeg -loglevel error -framerate 30 -i frames/f%05d.jpg \
  -vf "crop=1920:2:0:1081,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=marker.txt" -f null -
grep -o 'YAVG=[0-9.]*' marker.txt | cut -d= -f2 |
  awk '{e=(NR-1)%2; g=($1>128)?1:0; if (e!=g) {bad++}} END {print "frames", NR, "out of sync:", bad+0}'

SECS=$(awk "BEGIN {print $N / 30}")
node "$HERE/fixlog.mjs" frames/audio_log.json audio_log_fixed.json
node "$HERE/mix.mjs" audio_log_fixed.json "$ASSETS" "$SECS" mix.f32

# One desktop copy (~8 Mbps) and one under the phone's 30 MiB upload limit.
ffmpeg -hide_banner -loglevel error -y -framerate 30 -i frames/f%05d.jpg -f f32le -ar 48000 -ac 2 -i mix.f32 \
  -filter:v "crop=1920:1080:0:0" -filter:a "volume=6.5dB,alimiter=limit=0.89:level=false" \
  -c:v libx264 -preset slow -b:v 8M -maxrate 12M -bufsize 16M -pix_fmt yuv420p -movflags +faststart \
  -c:a aac -b:a 192k -shortest wren_creature_ingame.mp4
BR=$(awk "BEGIN {printf \"%d\", (26 * 8 * 1024) / $SECS - 128}")k
ffmpeg -hide_banner -loglevel error -y -i wren_creature_ingame.mp4 -c:v libx264 -preset slow -b:v "$BR" \
  -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 128k wren_creature_ingame_phone.mp4
ls -la "$OUT"/*.mp4
