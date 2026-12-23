#!/bin/bash
# t.sh <area folder> <regex of situations> [heard] : your copy of the bridge against the sentences; prints what is not right
S=/tmp/claude-0/s/640383035059/scratchpad; cd $S; export BRIDGE=$S/w/$1/bridge ONLY="$2"; P=said/people
if [ "$3" = heard ]; then F=tts/t.heard.jsonl; else F=$P-a.jsonl,$P-b.jsonl,$P-c.jsonl,$P-d.jsonl; fi
node trial.mjs $F w/$1/out.jsonl 2
node trial.mjs said/questions-en.jsonl,said/questions-zh.jsonl w/$1/q.jsonl 2 | tail -1
python3 - $1 <<'P'
import json,sys
for f in ('out','q'):
    for l in open(f'w/{sys.argv[1]}/{f}.jsonl'):
        d=json.loads(l)
        if d['got']!='right' and not (f=='q' and d['what'].startswith('says ')): print(d['got'],'|',d['s'],'|',d['say'],'|',json.dumps(d.get('want'),ensure_ascii=False),'=>',d['what'][:110])
P
