#!/bin/bash
# usage: run-fields.sh <label> <worktree-name>   -> logs/fields-<label>.log ; one process per run
export PATH=/tmp/claude-0/node/node-v26.15.1-linux-x64/bin:$PATH
HERE=$(cd $(dirname $0) && pwd); WT=${WT:-/home/user/wt}
label=$1; wt=$2; extra=$3
D=$WT/$wt/packages/kit/src/runtime/client/remote-functions
cp $HERE/workloads/fields-alloc.spec.js $D/zz-fields-alloc.spec.js
( export FIELDS_LABEL=$label FIELDS_OUT=$HERE/logs/fields-$label.log; cd $WT/$wt/packages/kit && taskset -c 2 npx vitest run -c vitest.kit.config.js src/runtime/client/remote-functions/zz-fields-alloc.spec.js $extra 2>&1 ) | grep -E "FAIL|Error|passed|failed"
rm -f $D/zz-fields-alloc.spec.js
