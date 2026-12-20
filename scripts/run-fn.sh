#!/bin/bash
export PATH=/tmp/node/node-v26.15.1-linux-x64/bin:$PATH KIT_REPO=/home/user/wt/base
cd /home/user/kit-bench; mkdir -p mine/logs-fn; W=/home/user/wt; K=packages/kit/src; WL=mine/workloads
fn() { # name branch file export workload [A/A when branch=aa]
  local name=$1 br=$2 file=$3 exp=$4 wl=$5
  if [ "$br" = aa ]; then node tools/fn-pair.mjs $W/base/$K/$file $exp $WL/$wl --aa > mine/logs-fn/$name-aa.log 2>&1
  else node tools/fn-pair.mjs $W/base/$K/$file $W/$br/$K/$file $exp $WL/$wl > mine/logs-fn/$name-$br.log 2>&1; fi
  echo "done $name $br"
}
node tools/fn-pair.mjs mine/fn-extract/base.actions.mjs is_action_json_request $WL/action-json.workload.mjs --aa > mine/logs-fn/action-json-aa.log 2>&1
node tools/fn-pair.mjs mine/fn-extract/base.actions.mjs mine/fn-extract/action-json-check-method-first.actions.mjs is_action_json_request $WL/action-json.workload.mjs > mine/logs-fn/action-json-action-json-check-method-first.log 2>&1
#fn resolve-route aa utils/routing.js resolve_route resolve-route.workload.mjs
#fn resolve-route resolve-route-static-id utils/routing.js resolve_route resolve-route.workload.mjs
#fn parse-remote-arg aa runtime/shared.js parse_remote_arg parse-remote-arg.workload.mjs
#fn parse-remote-arg remote-arg-revivers-once runtime/shared.js parse_remote_arg parse-remote-arg.workload.mjs
for c in none nonce hash reportonly; do
  export KIT_BENCH_CSP_WL=$c
  fn csp-$c aa runtime/server/page/csp.js Csp csp.workload.mjs
  for b in csp-lazy-nonce csp-format-directives-once csp-lazy-source-sets; do fn csp-$c $b runtime/server/page/csp.js Csp csp.workload.mjs; done
done
echo FNDONE
