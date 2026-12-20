#!/bin/bash
# use.sh <variant>: point /home/user/work/app/node_modules at worktree wt/<variant> (all of kit's deps linked)
set -e
V=$1; [ $V = base2 ] && V=base
if [ $V = base ]; then REF=f9d091c46; else REF=origin/perf/$V; fi
git -C /home/user/wt/cur checkout -q --detach $REF
K=/home/user/wt/cur/packages/kit
N=/home/user/work/app/node_modules
rm -rf $N; mkdir -p $N/@sveltejs
for e in $(ls $K/node_modules); do
  if [[ $e == @* ]]; then mkdir -p $N/$e; for s in $(ls $K/node_modules/$e); do ln -s $(readlink -f $K/node_modules/$e/$s) $N/$e/$s; done
  else ln -s $(readlink -f $K/node_modules/$e) $N/$e; fi
done
rm -rf $N/@sveltejs/kit; ln -s $K $N/@sveltejs/kit
