import json,glob,collections,statistics as st,sys,os
L=sys.argv[1] if len(sys.argv)>1 else '/home/user/work/logs/sync'
def load(v,mode):
    runs=[]
    for f in sorted(glob.glob(f'{L}/{v}.{mode}.*.jsonl')):
        runs.append([json.loads(l) for l in open(f)])
    return runs
def series(runs,name,key,skip_first=False):
    """per-process value: median over windows named `name` (excluding i==0 for warm/update), then list over processes"""
    out=[]
    for rr in runs:
        vals=[]
        for r in rr:
            if r['kind']=='win' and r['name']==name:
                if skip_first and r.get('i')==0: continue
                if key=='alloc': vals.append(r['alloc'])
                elif key=='cpu': vals.append(r['cpu_us'])
                else: vals.append((r.get('C') or {}).get(key,0))
        if vals: out.append(st.median(vals))
    return out
def fmt(x,unit):
    if not x: return '-'
    m=st.median(x)
    if unit=='MB': return f'{m/1e6:.2f} ({min(x)/1e6:.2f}-{max(x)/1e6:.2f})'
    if unit=='ms': return f'{m/1e3:.1f} ({min(x)/1e3:.1f}-{max(x)/1e3:.1f})'
    return f'{m:.0f}' + ('' if min(x)==max(x) else f' ({min(x):.0f}-{max(x):.0f})')
def pct(a,b):
    if not a or not b: return ''
    ma,mb=st.median(a),st.median(b)
    return f'{(mb-ma)/ma*100:+.1f}%' if ma else ''
VARS=['params-import-lazy','remove-empty-dirs-dirent','sort-routes-split-once','list-features-no-tracked','crawl-startswith','sync-skip-component-update','page-options-cache','lazy-typescript','tsconfig-validate-cheaper','server-assets-shared-walk']
data={v:{m:load(v,m) for m in ('count','alloc')} for v in ['base','base2']+VARS}
def row(label,win,key,unit,skip=False,variants=VARS,mode=None):
    mode=mode or ('count' if unit=='n' else 'alloc')
    b=series(data['base'][mode],win,key,skip); b2=series(data['base2'][mode],win,key,skip)
    print(f'\n### {label}: {win} [{key}]  base {fmt(b,unit)} | base2(A/A) {fmt(b2,unit)} ({pct(b,b2)})')
    for v in variants:
        x=series(data[v][mode],win,key,skip)
        print(f'  {v:28s} {fmt(x,unit):28s} vs base {pct(b,x)}')
for v in ['params-import-lazy','remove-empty-dirs-dirent']:
    pass
row('fs calls, one warm sync.create','warm.sync.create','fs.statSync','n',True)
row('fs calls, one warm sync.create','warm.sync.create','fs.readdirSync','n',True)
row('fs calls, one warm sync.create','warm.sync.create','fs.existsSync','n',True)
row('fs calls, one warm sync.create','warm.sync.create','fs.readFileSync','n',True)
row('alloc, one warm sync.create','warm.sync.create','alloc','MB',True)
row('cpu (alloc-mode run), warm sync.create','warm.sync.create','cpu','ms',True)
row('splits, create_manifest_data','warm.create_manifest_data','str.split','n',True)
row('alloc, create_manifest_data','warm.create_manifest_data','alloc','MB',True)
row('first sync (load_config incl. first tsconfig validation): readdir','first.load_config','fs.readdirSync','n')
row('first sync (load_config): stat','first.load_config','fs.statSync','n')
row('first sync (load_config): alloc','first.load_config','alloc','MB')
row('first sync: total readdir','first.total','fs.readdirSync','n')
row('first sync: total stat','first.total','fs.statSync','n')
row('first sync: total alloc (incl init_typescript)','first.total','alloc','MB')
row('first sync: total cpu','first.total','cpu','ms')
for ev in ['page.svelte','layout.svelte','page.server.js','page.js']:
    for key,unit in [('alloc','MB'),('fs.readFileSync','n'),('oxc_parse','n'),('ts_parse','n')]:
        row(f'dev save {ev}',f'update.{ev}',key,unit,True)
    row(f'dev save {ev}',f'update.{ev}','cpu','ms',True)
