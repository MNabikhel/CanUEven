import json,os
S=os.path.dirname(os.path.abspath(__file__))
for n in 'thq':
    src={}
    for l in open(f'{S}/tts/{n}.src.jsonl'): d=json.loads(l); src[d['id']]=d
    out=open(f'{S}/tts/{n}.heard.jsonl','w'); c=0
    for m in ('base','better'):
        f=f'{S}/tts/{n}.{m}.jsonl'
        if not os.path.exists(f): continue
        for l in open(f):
            d=json.loads(l)
            if d['heard']: out.write(json.dumps({**src[d['id']],'spoken':d['text'],'say':d['heard'],'model':m},ensure_ascii=False)+'\n'); c+=1
    print(n,c)
