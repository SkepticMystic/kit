#!/bin/bash
# run-build.sh: full `vite build` (incl. prerender + analyse workers) per variant; 4 rounds x (count, alloc); tree hash each run
export PATH=/opt/n/node-v26.15.1-linux-x64/bin:$PATH
W=/home/user/work; L=$W/logs/build; mkdir -p $L
VARS=(base params-import-lazy remove-empty-dirs-dirent sort-routes-split-once list-features-no-tracked crawl-startswith sync-skip-component-update page-options-cache lazy-typescript tsconfig-validate-cheaper server-assets-shared-walk base2)
N=${#VARS[@]}
for r in 1 2 3 4; do
 for mode in count alloc; do
  for ((k=0;k<N;k++)); do
   v=${VARS[$(( (k + r*5) % N ))]}; d=$v; [ $v = base2 ] && d=base
   $W/use.sh $d; cd $W/app; rm -rf .svelte-kit
   node node_modules/@sveltejs/kit/svelte-kit.js sync >/dev/null 2>&1
   out=$L/$v.$mode.$r.jsonl; rm -f $out
   BENCH_MODE=$mode BENCH_OUT=$out taskset -c 2,3 node --import $W/bench/instr.mjs node_modules/vite/bin/vite.js build > $L/$v.$mode.$r.stdout 2>&1 || echo "FAIL $v $mode $r"
   tree=; [ $r = 1 ] && [ $mode = alloc ] && tree=$L/$v.tree.txt
   echo "$v $mode $r $(node $W/bench/hashtree.mjs $tree)" >> $L/hashes.txt
  done
 done
done
echo DONE
