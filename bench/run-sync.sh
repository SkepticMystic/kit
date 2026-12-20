#!/bin/bash
# run-sync.sh: drive-sync.mjs for base, base2 (A/A) and all branches; 5 rounds, rotating order, count + alloc modes
export PATH=/opt/n/node-v26.15.1-linux-x64/bin:$PATH
W=/home/user/work; L=$W/logs/sync; mkdir -p $L
VARS=(base params-import-lazy remove-empty-dirs-dirent sort-routes-split-once list-features-no-tracked crawl-startswith sync-skip-component-update page-options-cache lazy-typescript tsconfig-validate-cheaper server-assets-shared-walk base2)
N=${#VARS[@]}
for r in 1 2 3 4 5; do
 for mode in count alloc; do
  for ((k=0;k<N;k++)); do
   v=${VARS[$(( (k + r*5) % N ))]}; d=$v; [ $v = base2 ] && d=base
   $W/use.sh $d; cd $W/app; rm -rf .svelte-kit
   node node_modules/@sveltejs/kit/svelte-kit.js sync >/dev/null 2>&1
   out=$L/$v.$mode.$r.jsonl; rm -f $out
   dump=; [ $r = 1 ] && [ $mode = alloc ] && dump=$L/$v.tree.txt
   BENCH_DUMP_TREE=$dump BENCH_MODE=$mode BENCH_OUT=$out taskset -c 2 node --import $W/bench/instr.mjs $W/bench/drive-sync.mjs > $L/$v.$mode.$r.stdout 2>&1 || echo "FAIL $v $mode $r"
   cd $W; git -C app status >/dev/null 2>&1
  done
 done
done
echo DONE
