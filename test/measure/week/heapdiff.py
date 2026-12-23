import json,sys,collections
def load(p):
    d=json.load(open(p)); m=d['snapshot']['meta']; F=m['node_fields']; n=d['nodes']; S=d['strings']; k=len(F)
    types=m['node_types'][0]; c=collections.Counter(); s=collections.Counter()
    for i in range(0,len(n),k):
        t=types[n[i]]; name=S[n[i+1]]
        key = t if t in ('string','concatenated string','sliced string','number','code','array','hidden','object shape') else f'{t}:{name[:60]}'
        c[key]+=1; s[key]+=n[i+3]
    return c,s
a,sa=load(sys.argv[1]); b,sb=load(sys.argv[2])
for key in sorted(sb,key=lambda k:-(sb[k]-sa.get(k,0)))[:25]: print(f'{(sb[key]-sa.get(key,0))/1024:9.0f} kB {b[key]-a.get(key,0):8d}  {key}')
print('total', (sum(sb.values())-sum(sa.values()))/1024)
