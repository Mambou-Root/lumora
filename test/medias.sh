#!/bin/sh
# Recree les videos de test (mire + son) utilisees par test/fake.py. Necessite ffmpeg.
set -e; cd "$(dirname "$0")"; mkdir -p media/hls media/hls2 media/hls3; cd media
S="-f lavfi -i testsrc2=size=1280x720:rate=25 -f lavfi -i sine=frequency=440:sample_rate=48000 -t 60"
E="-c:v libx264 -preset veryfast -g 50 -keyint_min 50 -sc_threshold 0 -c:a aac -b:a 64k"
ffmpeg -v error -y $S -vf scale=640:360 $E -b:v 1800k -movflags +faststart a.mp4
ffmpeg -v error -y $S -vf scale=640:360 $E -b:v 1500k -f mpegts a.ts
hls() { ffmpeg -v error -y $S -vf scale=$2 $E -b:v $3 -maxrate $3 -bufsize $3 -f hls -hls_time 4 -hls_list_size 0 -hls_segment_filename "$1/$4%d.ts" "$1/$4.m3u8"; }
hls hls 640:360 540k lo; hls hls 1280:720 2200k hi
printf '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=600000,RESOLUTION=640x360\nlo.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=2400000,RESOLUTION=1280x720\nhi.m3u8\n' > hls/master.m3u8
hls hls3 1280:720 1800k hi; hls hls3 256:144 100k lo
printf '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1900000,RESOLUTION=1280x720\nhi.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=170000,RESOLUTION=256x144\nlo.m3u8\n' > hls3/master.m3u8
ffmpeg -v error -y $S -vf scale=640:360 $E -b:v 1200k -f dash -seg_duration 4 -use_template 1 -use_timeline 0 dash.mpd
echo "Videos de test pretes dans test/media"
