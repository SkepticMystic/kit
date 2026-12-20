#!/bin/bash
# runs every measurement, one at a time. logs in logs/
cd $(dirname $0)
R=packages/kit/src
RS=./run.sh
rm -f logs/*.log
BC=base64-encode-chunks; BV=base64-encode-buffer-view
$RS b64chunks-mixed $R/runtime/utils.js base64_encode base64-browser.mjs $BC
for n in 56 1600 100000; do $RS b64chunks-$n $R/runtime/utils.js base64_encode base64-browser-small.mjs $BC WL_N=$n; done
$RS stringify-arg-obj $R/runtime/shared.js stringify_remote_arg stringify-arg-browser.mjs $BC WL_MODE=obj
$RS stringify-arg-filter40 $R/runtime/shared.js stringify_remote_arg stringify-arg-browser.mjs $BC WL_MODE=filter
$RS b64view-identity $R/runtime/utils.js base64_encode base64-view.mjs $BV
$RS b64view-u16-out-of-contract $R/runtime/utils.js base64_encode base64-view.mjs $BV WL_MODE=u16
for n in 16 1024 65536 1048576; do $RS b64view-$n $R/runtime/utils.js base64_encode base64-view.mjs $BV WL_N=$n; done
FU=form-utils-hoist-regex
for m in set_nested convert field_name field_items; do $RS formutils-$m $R/runtime/form-utils.js create_field_proxy form-utils.mjs $FU WL_MODE=$m; done
D=diff-search-params-same-query
for b in base $D; do node extract/extract-diff.mjs /home/user/wt/$b/$R/runtime/client/client.js extract/diff-$b.js; done
for m in all none same diff; do ABS_A=$PWD/extract/diff-base.js ABS_B=$PWD/extract/diff-$D.js $RS diff-$m x diff_search_params diff-search-params.mjs $D WL_MODE=$m; done
LI=link-info-rel
for m in norel noopener all; do $RS link-$m $R/runtime/client/utils.js get_link_info link-info.mjs $LI WL_MODE=$m; done
RR=resolve-route-static-id
$RS resolve-all $R/utils/routing.js resolve_route routing-resolve.mjs $RR
for id in /about /settings/profile '/(app)/admin' '/(app)/settings/billing' '/blog/[slug]'; do $RS "resolve-$(echo $id | tr -c 'a-z\n' _)" $R/utils/routing.js resolve_route routing-resolve.mjs $RR "WL_ID=$id"; done
DP=decode-pathname-no-percent
$RS decode-all $R/utils/url.js decode_pathname decode-pathname.mjs $DP
$RS decode-static $R/utils/url.js decode_pathname decode-pathname.mjs $DP WL_MODE=static
$RS decode-escaped $R/utils/url.js decode_pathname decode-pathname.mjs $DP WL_ID=/caf%C3%A9/a%20b
NR=node-request-headers-object
for m in check chrome fetch; do $RS getrequest-$m $R/exports/node/index.js getRequest get-request.mjs $NR WL_MODE=$m; done
$RS collect-remote $R/runtime/server/remote-functions.js collect_remote_data collect-remote.mjs collect-remote-data-early-return
RV=remote-arg-revivers-once
for m in all obj str set custom; do $RS parse-$m $R/runtime/shared.js parse_remote_arg parse-remote-arg.mjs $RV WL_MODE=$m; done
echo ALLDONE
