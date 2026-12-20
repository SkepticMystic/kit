#!/bin/bash
# fresh-process samples, 15 rounds, rotating order base / lazy-typescript / base2 (A/A); pinned to one core
export PATH=/opt/n/node-v26.15.1-linux-x64/bin:$PATH
W=/home/user/work; L=$W/logs/lazyts; mkdir -p $L $W/cc; rm -f $L/*.jsonl
VARS=(base lazy-typescript base2)
# build once with base so preview has output
$W/use-keep.sh base; cd $W/app; rm -rf .svelte-kit; node node_modules/@sveltejs/kit/svelte-kit.js sync >/dev/null 2>&1; node node_modules/vite/bin/vite.js build >/dev/null 2>&1
# ts_loaded flag (one sample each)
for v in base lazy-typescript; do $W/use-keep.sh $v; cd $W/app; for s in import preview; do echo "$v $(node --import $W/bench/tsflag.mjs $W/bench/drive-lazyts.mjs $s)" >> $L/flags.txt; done; done
for v in "${VARS[@]}"; do d=$v; [ $v = base2 ] && d=base; $W/use-keep.sh $d; cd $W/app; rm -rf $W/cc/$v; for s in import preview; do CC=$W/cc/$v node $W/bench/drive-lazyts.mjs $s >/dev/null; done; done  # warm caches
for r in $(seq 1 15); do
 for ((k=0;k<3;k++)); do
  v=${VARS[$(( (k + r) % 3 ))]}; d=$v; [ $v = base2 ] && d=base
  $W/use-keep.sh $d; cd $W/app
  echo "$v nocache $(taskset -c 2 node $W/bench/drive-lazyts.mjs import)" >> $L/import-nocache.txt
  echo "$v cache $(CC=$W/cc/$v taskset -c 2 node $W/bench/drive-lazyts.mjs import)" >> $L/import-cache.txt
  echo "$v cache $(CC=$W/cc/$v taskset -c 2 node $W/bench/drive-lazyts.mjs preview)" >> $L/preview-cache.txt
 done
done
echo DONE
