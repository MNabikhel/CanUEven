import json,sys
by={};tot={}
for f in sys.argv[1:]:
    for l in open(f):
        d=json.loads(l); by.setdefault(d['s'],{}); by[d['s']][d['got']]=by[d['s']].get(d['got'],0)+1; tot[d['got']]=tot.get(d['got'],0)+1
for k,v in by.items(): print(k.ljust(14),v)
print(tot)
