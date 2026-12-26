"""Reconstruct the source row behind every gap. The fixture is never updated by a normal build."""
import collections,json,sys
from build import rows, BY_OSIS, OUT, RAW, ROOT, BOOKS
from contract import digest, unique
from pathlib import Path

load=lambda p:json.loads(p.read_text(), object_pairs_hook=unique)
books=load(OUT/'library.json')
text={b['slug']:load(OUT/'text'/(b['slug']+'.json')) for b in books}
empty=sorted(f'{s} {c}:{v}' for s,t in text.items() for c,vs in t.items() for v,a in vs.items() if not a)
raw=collections.defaultdict(list)
for line,((b,c,v),r) in enumerate(rows(),2):
    if r[5].strip():
        raw[b['slug'],c,v].append((float(r[1] if r[4]=='Greek' else r[0]),line,r[7].strip(),r[8].strip(),r[10].strip() or r[11].strip(),r[18].strip(),r[9].strip()))
issues=[]; bare=[]; aligned=[]; counts=collections.Counter()
for p in sorted((OUT/'bible').glob('*/*.json')):
    ch=load(p)
    for k in ch['blocks']:
        for run in k.get('r',[]):
            v=run['v']; key=(ch['b'],ch['c'],v)
            ordered=sorted(raw[key])
            for t in run['t']:
                if not t[3]: continue
                _,line,tr,code,num,en,label=ordered[t[7]]
                at=f"{ch['b']} {ch['c']}:{v}#{t[7]}"
                if (t[5],t[6][1:],bool(t[4]))!=(code,num,bool(tr)): raise ValueError(at)
                if not num: bare.append([at,line])
                elif not tr or not code or code not in ch['p']:
                    if code and tr: raise ValueError('conversion gap '+at)
                    issues.append([at,line,t[6],'parsing' if not code else 'transliteration'])
                if t[6].startswith('G') and not en:
                    if t[0] or t[8] != 3: raise ValueError('Unmarked source blank '+at)
                    aligned.append([at,line,t[6],'unresolved'])
                if t[6]: counts[t[6]]+=1
filters=collections.Counter(); ranges=collections.Counter(); dropped=[]
with open(RAW/'cross_references.txt') as f:
    next(f)
    for i,row in enumerate(f,2):
        a,z,n=row.rstrip().split('\t')[:3]; s,c,v=a.split('.'); b,d,w=z.split('-')[0].split('.')
        reason='nonpositive vote' if int(n)<1 else 'unknown origin' if s not in BY_OSIS else 'unknown target' if b not in BY_OSIS else 'missing target' if w not in text[BY_OSIS[b]['slug']].get(d,{}) else ''
        if reason:
            filters[reason]+=1; dropped.append([i,reason]); continue
        if v not in text[BY_OSIS[s]['slug']].get(c,{}):
            ranges['missing origin']+=1; print('Unreachable reference',i,a,z)
        if not text[BY_OSIS[b]['slug']][d][w]: ranges['empty target']+=1
        if '-' in z:
            x,y,u=z.split('-')[1].split('.')
            if (x,y)!=(b,d):ranges['cross chapter or book (first only)']+=1
            elif u not in text[BY_OSIS[b]['slug']][d] or int(u)<int(w):ranges['invalid end']+=1
for lang,n in [('en',31086),('grc',7941),('hbo',23144)]:
    ids=[tuple(l.split('\t')[:3]) for l in (OUT/'search'/f'{lang}.tsv').read_text().splitlines()]
    if len(ids)!=n or len(set(ids))!=n:raise ValueError(lang)
pin=dict(slugs=[b['slug'] for b in books],blankBSB=empty,numbered=issues,greek=aligned,bareCount=len(bare),bareSHA=digest(json.dumps(bare).encode()),dropped=filters,otherReferenceFlags=ranges)
print('Numbered',sum(counts.values()),'incomplete',len(issues),'bare',len(bare),'Greek unresolved',len(aligned),'filtered',filters,'remaining flags',ranges)
fixture=ROOT/'data/fixtures/bsb-exceptions.json'
if '--record' in sys.argv:
    with fixture.open('x') as f:json.dump(pin,f,indent=1)
if pin!=load(fixture) or sum(counts.values())!=437587 or len(books)!=66:raise ValueError('BSB exceptions or IDs changed. Review affected rows.')
if '--report' in sys.argv:
    Path(sys.argv[-1]).write_text(json.dumps(dict(**pin,bare=bare,filteredRows=dropped),indent=1))
