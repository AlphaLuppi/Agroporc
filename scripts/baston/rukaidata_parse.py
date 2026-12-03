import re, html, json, sys, os
def cells(s):
    return [html.unescape(re.sub(r'<[^>]+>','',c)).strip() for c in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>', s, flags=re.S)]
def parse(path):
    t = open(path).read()
    out = {}
    # total frames : en-têtes numérotés du tableau des frames
    m = re.search(r'Run\s*</', t)
    head = t[:t.find('Run')] if 'Run' in t else t
    nums = [int(x) for x in re.findall(r'id="set_frame_(\d+)"', t)]
    out['total'] = max(nums) if nums else None
    st = {}
    i = t.find('Stats')
    if i >= 0:
        blk = t[i:t.find('Hitboxes', i+10) if t.find('Hitboxes', i+10) > 0 else i+5000]
        c = cells(blk)
        for k in range(0, len(c)-1):
            if c[k].endswith(':'): st[c[k][:-1]] = c[k+1]
    out['stats'] = st
    hbs = []
    zone = t[t.find('Move staling'):] if 'Move staling' in t else ''
    for m in re.finditer(r'Frames?:\s*([\d\-, ]+?)\s*<(.*?)</table>', zone, flags=re.S):
        fr = m.group(1).strip(); c = cells(m.group(2))
        # en-tête jusqu'à 'Targets'
        if 'Targets' not in c: continue
        j = c.index('Targets'); hdr = c[:j+1]
        # première cellule vide
        if hdr and hdr[0] == '': hdr = hdr[1:]
        rows = c[j+1:]
        w = len(hdr)
        for r in range(0, len(rows)//w):
            hbs.append(dict(frames=fr, **dict(zip(hdr, rows[r*w:(r+1)*w]))))
    out['table'] = hbs
    s = t[t.find('<h2>Scripts</h2>'):]
    s = s[:s.find('Jabs')]
    txt = html.unescape(re.sub(r'<[^>]+>', '', re.sub(r'</li>', '\n', s)))
    out['script'] = [l.strip() for l in txt.split('\n') if re.search(r'HitBox|SpecifyThrow|Wait|Intangib|Invinc|HurtBox|Article|FrameSpeed|ApplyThrow|Loop|Goto|Subroutine|Delete', l)]
    return out
if __name__ == '__main__':
    base = sys.argv[1]
    res = {}
    for c in sorted(os.listdir(base)):
        res[c] = {f[:-5]: parse(os.path.join(base, c, f)) for f in sorted(os.listdir(os.path.join(base, c)))}
    json.dump(res, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
