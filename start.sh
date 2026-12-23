#!/bin/bash
# starts the server (5293) and the page (5193) if they aren't running; both keep running.   ./start.sh again = restart the server only
cd "$(dirname "$0")"; mkdir -p work
pkill -f "^bun server/server.js$" 2>/dev/null && sleep .5
setsid nohup bun server/server.js > work/server.log 2>&1 < /dev/null &
ss -ltn | grep -q 127.0.0.1:5193 || setsid nohup npx vite --port 5193 --strictPort --host 127.0.0.1 > work/page.log 2>&1 < /dev/null &
sleep 2; tail -2 work/server.log; curl -s http://127.0.0.1:5293/; echo; curl -sI http://127.0.0.1:5193/ | head -1
