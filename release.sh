#!/bin/bash
# ./release.sh   puts this development copy on 5193, unless somebody is playing. What was there before is kept in net-test-01/work/before/
cd "$(dirname "$0")"; [ -e HOLD ] && { echo "on hold: $(cat HOLD)"; exit 1; }; to=../net-test-01; n=$(curl -s -m 3 http://127.0.0.1:5293/ | grep -o '"players":[0-9]*' | head -1 | cut -d: -f2); [ "${n:-0}" = 0 ] || { echo "$n playing: not now"; exit 1; }
rm -rf $to/work/before; mkdir -p $to/work/before; list=$(ls -A | grep -vxE 'node_modules|work|data|release.sh|HANDOVER.md|\.git|\.gitignore|\.gitattributes|docs'); for f in $list; do [ -e $to/$f ] && cp -r $to/$f $to/work/before/; done
cp -r $list $to/ && cd $to && ./start.sh
