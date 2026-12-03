import re, html, sys, json
def recs(path):
    t = open(path).read()
    t = re.sub(r'<script.*?</script>', '', t, flags=re.S); t = re.sub(r'<style.*?</style>', '', t, flags=re.S)
    t = re.sub(r'<(tr|br|p|div|h\d|li|td|th|span|dd|dt)[^>]*>', '\n', t)
    t = html.unescape(re.sub(r'<[^>]+>', '', t))
    lines = [l.strip() for l in t.split('\n') if l.strip()]
    out, cur = [], None
    for i, l in enumerate(lines):
        if l == 'chara' and i + 1 < len(lines):
            if cur: out.append(cur)
            cur = {}
            k = None
        if cur is None: continue
        if l in ('chara','attack','hit_label','seq_hit_set','hitbox_effect','damage','trajectory','kbg','bkb','wdsk','size','sound','sequence_num','hitbox_size','shieldstun','notes'):
            k = l; continue
        if k:
            cur[k] = l; k = None
        elif l.startswith('Move Mode') or 'edit source' in l:
            out.append(cur); cur = None
    if cur: out.append(cur)
    return out
if __name__ == '__main__':
    for c in sys.argv[1:]:
        r = recs(f'dd/{c}.html')
        print('==', c, len(r))
        for x in r:
            if not str(x.get('attack','')).startswith(('Attack','Catch','Throw','Cliff','Down')):
                print('  ', x)
