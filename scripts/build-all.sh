#!/bin/bash
# builds every variant used for m-2
set -e
W=/home/user/wt
BR="action-json-check-method-first memo-param-matchers resolve-route-static-id ssr-relative-prefix remote-arg-revivers-once csp-lazy-nonce csp-format-directives-once csp-lazy-source-sets"
CSPBR="csp-lazy-nonce csp-format-directives-once csp-lazy-source-sets"
for b in $BR; do node tools/build-ssr.mjs $b $W/$b; done
for v in none nonce hash reportonly; do
  tpl=""; if [ $v = none ] || [ $v = hash ]; then tpl=1; fi
  export KIT_BENCH_CSP=$v KIT_BENCH_NO_NONCE_TPL=$tpl
  node tools/build-ssr.mjs base-$v $W/base
  node tools/build-ssr.mjs base2-$v $W/base
  for b in $CSPBR; do node tools/build-ssr.mjs $b-$v $W/$b; done
done
unset KIT_BENCH_CSP KIT_BENCH_NO_NONCE_TPL
export KIT_BENCH_REL=1
node tools/build-ssr.mjs base-rel $W/base
node tools/build-ssr.mjs base2-rel $W/base
node tools/build-ssr.mjs ssr-relative-prefix-rel $W/ssr-relative-prefix
node tools/build-ssr.mjs resolve-route-static-id-rel $W/resolve-route-static-id
