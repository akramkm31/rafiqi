#!/bin/sh
# sh film/lighter.sh : makes the films of the site lighter (same picture, no sound). Once per new film: films already done carry the mark "r2".
# Originals: git history before 2027-01-02.
FF=${FF:-C:/Users/nazih/motion-tools/ffmpeg}
one() { f=$1; "$FF/ffprobe.exe" -v error -show_entries format_tags=comment -of csv=p=0 "$f" | grep -q r2 && return
  w=$("$FF/ffprobe.exe" -v error -select_streams v -show_entries stream=width,height -of csv=p=0 "$f" | tr -d '\r'); max=720; [ "${w%,*}" -gt "${w#*,}" ] && max=1600
  "$FF/ffmpeg.exe" -v error -y -i "$f" -an -vf "scale='min($max,iw)':-2:flags=lanczos" -c:v libx264 -threads 2 -preset slower -crf 30 -pix_fmt yuv420p -profile:v high -g 96 -metadata comment=r2 -movflags +faststart "$f.tmp.mp4" || return
  a=$(stat -c %s "$f"); b=$(stat -c %s "$f.tmp.mp4"); if [ $((b * 10)) -lt $((a * 9)) ]; then mv "$f.tmp.mp4" "$f"; else rm "$f.tmp.mp4"; b=$a; fi; echo "$((a / 1024)) $((b / 1024)) $f"; }
if [ -n "$1" ]; then one "$1"; else ls public/film/img/*.mp4 public/day/film/*.mp4 | xargs -P 3 -n 1 sh "$0"; fi
