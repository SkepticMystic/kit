#!/bin/bash
export PATH=/opt/n/node-v26.15.1-linux-x64/bin:$PATH
W=/home/user/work; L=$W/logs/sort; mkdir -p $L
VARS=(base sort-routes-split-once base2)
for r in 1 2 3 4 5 6; do for mode in count alloc; do for ((k=0;k<3;k++)); do
  v=${VARS[$(( (k + r) % 3 ))]}; $W/use-keep.sh $v; cd $W/app
  out=$L/$v.$mode.$r.jsonl; rm -f $out
  BENCH_MODE=$mode BENCH_OUT=$out taskset -c 2 node --import $W/bench/instr.mjs $W/bench/drive-sort.mjs > $L/$v.$mode.$r.stdout 2>&1 || echo "FAIL $v $mode $r"
done; done; done; echo DONE
