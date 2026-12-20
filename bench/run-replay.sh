#!/bin/bash
export PATH=/opt/n/node-v26.15.1-linux-x64/bin:$PATH
W=/home/user/work; L=$W/logs/replay; mkdir -p $L
VARS=(base list-features-no-tracked server-assets-shared-walk crawl-startswith base2 params-import-lazy remove-empty-dirs-dirent sort-routes-split-once sync-skip-component-update page-options-cache lazy-typescript tsconfig-validate-cheaper)
N=${#VARS[@]}
for r in 1 2 3 4 5; do for mode in count alloc; do for ((k=0;k<N;k++)); do
  v=${VARS[$(( (k + r*5) % N ))]}; $W/use.sh $v; cd $W/app
  out=$L/$v.$mode.$r.jsonl; rm -f $out
  BENCH_MODE=$mode BENCH_OUT=$out taskset -c 2 node --import $W/bench/instr.mjs $W/bench/drive-replay.mjs $W/capture2/cap $W/pages > $L/$v.$mode.$r.stdout 2>&1 || echo "FAIL $v $mode $r"
done; done; done; echo DONE
