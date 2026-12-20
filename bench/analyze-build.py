import json,glob,statistics as st,sys
L='/home/user/work/logs/build'
VARS=['params-import-lazy','remove-empty-dirs-dirent','sort-routes-split-once','list-features-no-tracked','crawl-startswith','sync-skip-component-update','page-options-cache','lazy-typescript','tsconfig-validate-cheaper','server-assets-shared-walk']
def runs(v,mode):
    out=[]
    for f in sorted(glob.glob(f'{L}/{v}.{mode}.*.jsonl')):
        t=[json.loads(l) for l in open(f)]; t=[r for r in t if r['kind']=='total']
        out.append(t)
    return out
def f(x,d=1e6): return f'{st.median(x)/d:.1f} ({min(x)/d:.1f}-{max(x)/d:.1f})'
def pct(a,b): return f'{(st.median(b)-st.median(a))/st.median(a)*100:+.2f}%'
def tot(t): return sum(r['alloc'] for r in t)
def main(t): return [r for r in t if r['thread']==0][0]
ba=runs('base','alloc'); b2=runs('base2','alloc')
print('## whole `vite build` (main + 2 worker threads), V8 total_allocated_bytes, MB: median (min-max), n=%d'%len(ba))
print(f"base          sum {f([tot(t) for t in ba])}  main {f([main(t)['alloc'] for t in ba])}  cpu_ms {f([main(t)['cpu_us'] for t in ba],1e3)}")
print(f"base2 (A/A)   sum {f([tot(t) for t in b2])} ({pct([tot(t) for t in ba],[tot(t) for t in b2])})  main {f([main(t)['alloc'] for t in b2])} ({pct([main(t)['alloc'] for t in ba],[main(t)['alloc'] for t in b2])})  cpu_ms {f([main(t)['cpu_us'] for t in b2],1e3)} ({pct([main(t)['cpu_us'] for t in ba],[main(t)['cpu_us'] for t in b2])})")
for v in VARS:
    x=runs(v,'alloc')
    s=[tot(t) for t in x]; m=[main(t)['alloc'] for t in x]; c=[main(t)['cpu_us'] for t in x]
    print(f"{v:28s} sum {f(s)} ({pct([tot(t) for t in ba],s)})  main {f(m)} ({pct([main(t)['alloc'] for t in ba],m)})  cpu_ms {f(c,1e3)} ({pct([main(t)['cpu_us'] for t in ba],c)})")
# counts from count mode
print('\n## per-function accumulators inside the real build (count mode; per whole build): calls, counters')
for v in ['base','base2']+VARS:
    x=runs(v,'count'); agg={}
    for t in x[:1]:
        for r in t:
            for k,a in r['acc'].items():
                g=agg.setdefault(k,{'calls':0,'C':{}}); g['calls']+=a['calls']
                for kk,vv in a['C'].items(): g['C'][kk]=g['C'].get(kk,0)+vv
    print(v, {k:(g['calls'],g['C']) for k,g in agg.items()})
# whole-build output hashes
print('\n## build tree digests (sha1 over every file in .svelte-kit + node_modules/$app), all runs')
import collections
d=collections.Counter()
for l in open(L+'/hashes.txt'): d[tuple(l.split()[3:5])]+=1
print(dict(d))
# result hashes of acc (function outputs in real build) identical?
print('\n## acc result-hash lists identical to base (real build, run 1 count mode)?')
def hl(v):
    t=runs(v,'count')[0]; o={}
    for r in t:
        for k,a in r['acc'].items(): o.setdefault(k,[]).extend(a['hashes'])
    return {k:sorted(v) for k,v in o.items()}
hb=hl('base')
for v in VARS: print(v, hl(v)==hb)
