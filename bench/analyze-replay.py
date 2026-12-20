import json,glob,statistics as st,collections
L='/home/user/work/logs/replay'
VARS=['list-features-no-tracked','server-assets-shared-walk','crawl-startswith']
ALL=['base','base2']+VARS
def load(v,mode):
    o=[]
    for f in sorted(glob.glob(f'{L}/{v}.{mode}.*.jsonl')): o.append([json.loads(l) for l in open(f)])
    return o
def per_pass(runs,name,key):
    out=[]
    for rr in runs:
        vals=[]
        for r in rr:
            if r['kind']=='win' and r['name']==name:
                if key=='alloc': vals.append(r['alloc']/r['passes'])
                elif key=='cpu': vals.append(r['cpu_us']/r['passes'])
                else: vals.append((r.get('C') or {}).get(key,0)/r['passes'])
        if vals: out.append(st.median(vals))
    return out
def fmt(x,d=1,u=''): return f'{st.median(x)/d:.2f}{u} ({min(x)/d:.2f}-{max(x)/d:.2f})' if x else '-'
def pct(a,b): return f'{(st.median(b)-st.median(a))/st.median(a)*100:+.1f}%' if a and b and st.median(a) else ''
rows=[('replay.list_features.untracked','list_features, tracked_features {} (as in the real build)'),('replay.list_features.tracked_one','list_features, hooks chunk tracked'),('replay.list_features.tracked_many','list_features, 1+~22 tracked chunks'),('replay.find_server_assets','find_server_assets (build calls, 4 calls/pass)'),('replay.find_server_assets.injected','find_server_assets, assets injected'),('replay.crawl','crawl, 3 prerendered pages/pass')]
for name,label in rows:
    print(f'\n### {label}  [{name}], per pass')
    for key,d,u in [('alloc',1e6,'MB'),('cpu',1e3,'ms'),('Set.add',1,''),('Array.find',1,''),('find_deps',1,''),('resolve_symlinks',1,''),('str.slice',1,'')]:
        mode='alloc' if key in('alloc','cpu') else 'count'
        b=per_pass(load('base',mode),name,key)
        if not b or st.median(b)==0 and key not in('alloc','cpu'): continue
        b2=per_pass(load('base2',mode),name,key)
        print(f'  {key:17s} base {fmt(b,d,u)} | A/A {fmt(b2,d,u)} {pct(b,b2)}')
        for v in VARS:
            x=per_pass(load(v,mode),name,key); print(f'      {v:28s} {fmt(x,d,u)}  {pct(b,x)}')
print('\n### result hashes (function outputs) per variant')
H=collections.defaultdict(lambda: collections.defaultdict(set))
for f in glob.glob(L+'/*.jsonl'):
    v=f.split('/')[-1].split('.')[0]
    for l in open(f):
        r=json.loads(l)
        if r['kind']=='result': H[r['name']][r['hash'][:10]].add(v)
for n,d in H.items(): print(n,{k:len(v) for k,v in d.items()}, 'ALL IDENTICAL' if len(d)==1 else {k:sorted(v) for k,v in d.items()})
