#!/bin/bash
# every check, about a minute: ./alltests.sh     Results in work/t_*.txt.  Own servers on 5294 to 5314, never the one people play on. At most three at a time, longest first
cd "$(dirname "$0")"; mkdir -p work; rm -f work/t_*.txt; all=$(date +%s)
go() { local n=$1 s=$(date +%s); shift; timeout 120 "$@" > work/t_$n.txt 2>&1; echo "exit $? after $(( $(date +%s) - s )) s" >> work/t_$n.txt; }
crowd() { PORT=5296 bun server/server.js > /dev/null 2>&1 & local s=$!; sleep .5; bun bots.js 40 8 5296 > work/t_crowd.txt 2>&1; kill $s; }
one() { case $1 in units) go units bun test tests;; crowd) crowd;; keys) go keys env ONLY=timed node movetest.mjs play;; two) go two node nettest.mjs;; talk) go talk node talktest.mjs;; group) go group node grouptest.mjs;; grow) go grow node growtest_net.mjs;; menu) go menu node menutest.mjs;; make) go make node maketest.mjs;; hands) go hands node handtest.mjs;; gate) go gate node gatetest.mjs;; call) go call node calltest.mjs;; deep) go deep node deeptest.mjs;; gear) go gear node gearpic.mjs;; worn) go worn node geartest.mjs;; people) go people node peopletest.mjs;; map) go map node maptest.mjs;; smooth) go smooth node smoothtest.mjs;; far) go far node taptest.mjs far 5297;; jump) go jump node jumptest.mjs;;
  plant) go plant env ONLY=rest node movetest.mjs play planted wander;; turn) go turn node movetest.mjs play turning jump hopping ledge people;; fluid) go fluid node movetest.mjs play fluid weight taps;; esac; }
export -f go crowd one
one keys                                                                     # real keys for real seconds: alone, load would distort it
printf '%s\n' ${@:-plant two turn grow group talk menu make hands gate call deep gear worn people map jump far smooth fluid crowd units} | xargs -P ${AT:-3} -I{} bash -c 'one {}'
for f in work/t_*.txt; do echo "$(basename $f .txt): $(grep -c '^ok' $f) ok, $(grep -c '^FAIL\|(fail)' $f) failed, $(tail -1 $f | cut -c1-330)"; grep -h '^FAIL\|(fail)' $f | cut -c1-420; done; grep -h ' pass$\| fail$' work/t_units.txt; echo "all together $(( $(date +%s) - all )) s"
