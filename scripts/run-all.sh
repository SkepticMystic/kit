#!/bin/bash
# Runs every ssr-pair for m-2, one at a time. Logs in mine/logs/.
export PATH=/tmp/node/node-v26.15.1-linux-x64/bin:$PATH KIT_REPO=/home/user/wt/base
cd /home/user/kit-bench; mkdir -p mine/logs
run() { # A B
  echo "=== $1 vs $2 $(date -u +%T)"; node tools/ssr-pair.mjs $1 $2 > mine/logs/$1-vs-$2.log 2>&1; tail -4 mine/logs/$1-vs-$2.log | head -2
}
run base base2
run base2 base
BR="action-json-check-method-first memo-param-matchers resolve-route-static-id ssr-relative-prefix remote-arg-revivers-once csp-lazy-nonce csp-format-directives-once csp-lazy-source-sets"
for b in $BR; do run base $b; done
for v in none nonce hash reportonly; do
  run base-$v base2-$v
  for b in csp-lazy-nonce csp-format-directives-once csp-lazy-source-sets; do run base-$v $b-$v; done
done
run base-rel base2-rel
run base-rel ssr-relative-prefix-rel
run base-rel resolve-route-static-id-rel
echo ALLDONE
