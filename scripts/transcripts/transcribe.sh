#!/bin/zsh
# Transcribe talk recordings into src/content/transcripts-generated/.
#
# usage: scripts/transcripts/transcribe.sh AUDIO_DIR
#   AUDIO_DIR holds one audio or video file per talk, named after the event slug,
#   e.g. hacking-design.mp4 for src/content/events/hacking-design.md.
#
# Needs ffmpeg (brew install ffmpeg) and mlx-whisper (uv tool install mlx-whisper),
# which runs on Apple Silicon. Raw Whisper output is kept in AUDIO_DIR/whisper/.
# Existing transcripts are not overwritten.
set -e
setopt null_glob
root="${0:A:h}/../.."
audio="${1:?usage: transcribe.sh AUDIO_DIR}"
mkdir -p "$audio/whisper"
for f in "$audio"/*.*; do
  slug="${${f:t}%.*}"
  ev="$root/src/content/events/$slug.md"
  [ -f "$ev" ] || { echo "skip $f: no event $slug"; continue; }
  [ -f "$root/src/content/transcripts/$slug.md" ] && { echo "skip $slug: has exported transcript"; continue; }
  [ -f "$root/src/content/transcripts-generated/$slug.md" ] && { echo "skip $slug: already transcribed"; continue; }
  [ -f "$audio/whisper/$slug.json" ] && continue
  title=$(sed -n 's/^title: "\(.*\)"/\1/p' "$ev")
  echo "transcribing $slug"
  mlx_whisper "$f" --model mlx-community/whisper-large-v3-turbo --language en \
    --output-format json --output-dir "$audio/whisper" --condition-on-previous-text False \
    --initial-prompt "Designers + Geeks talk: $title."
done
python3 -I "${0:A:h}/clean.py" "$audio/whisper" "$root/src/content/events" "$root/src/content/transcripts-generated"
