import json,sys
for l in open(sys.argv[1]):
    r=json.loads(l)
    if r['kind']=='win':
        c=r.get('C') or {}
        print(f"{r['name']:32s} {r.get('i','')!s:2} alloc={r['alloc']/1e6:7.2f}MB cpu={r['cpu_us']/1e3:6.1f}ms", {k:v for k,v in c.items() if k in('fs.statSync','fs.readdirSync','fs.existsSync','fs.readFileSync','fs.writeFileSync','str.split','str.slice','oxc_parse','ts_parse')} or '')
    elif r['kind']=='hash': print('HASH',r['name'],r['digest'][:10],r['n'])
    elif r['kind']=='total' and r['thread']==0: print('TOTAL',r['flags'])
