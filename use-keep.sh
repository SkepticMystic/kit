#!/bin/bash
# like use.sh but keeps node_modules/$app (generated tsconfig) so vite can load the config without a sync
N=/home/user/work/app/node_modules
S=/home/user/work/.app_keep; rm -rf $S; mkdir -p $S
[ -d "$N/\$app" ] && mv "$N/\$app" $S/app_dir
/home/user/work/use.sh $1
mkdir -p $N; [ -d $S/app_dir ] && mv $S/app_dir "$N/\$app"
exit 0
