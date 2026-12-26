import json,sys,os,subprocess,concurrent.futures as cf,time
S=sys.argv[1]; B='https://jagged-frontier-map.netlify.app/data/'
R=json.load(open(f'{S}/data/results.json'))
out={'e':{},'h':{}}; bad=[]
def get(job):
    l,f=job
    for k in range(4):
        p=subprocess.run(['curl','-sS','--compressed','--fail','-m','60',f'{B}{l}{f}.json'],capture_output=True)
        if p.returncode==0:
            try: return l,f,json.loads(p.stdout)
            except Exception: pass
        time.sleep(2*(k+1))
    return l,f,None
jobs=[(l,f) for l in 'eh' for f in sorted({r[3] for r in R[l].values()})]
with cf.ThreadPoolExecutor(6) as ex:
    for l,f,d in ex.map(get,jobs):
        if d is None: bad.append((l,f)); continue
        for i,t in d.items():
            out[l][i]={'sum':t.get('sum'),'left':t.get('left'),'votes':t.get('votes'),'mk':[m[:3] for m in (t.get('mistakes') or [])],'keys':list(t)}
json.dump(out,open(sys.argv[2],'w')); print(len(out['e']),len(out['h']),'bad',bad)
