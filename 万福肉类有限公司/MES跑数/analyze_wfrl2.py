# -*- coding: utf-8 -*-
import json, os
base = r'D:\蚂蚁\万福肉类有限公司\MES跑数'
data = json.load(open(os.path.join(base, 'wfrl_accounts.json'), encoding='utf-8'))
menus = json.load(open(os.path.join(base, 'wfrl_menu_rows.json'), encoding='utf-8'))
by_id = {m['menuId']: m for m in menus}

def ancestors(m):
    chain = []
    cur = m
    while cur and cur.get('name'):
        chain.append(cur)
        cur = by_id.get(cur['parentId'])
    return chain

lines = []
for r in data['results']:
    if r['user']['userName'] == 'wfrladmin':
        continue
    perm = set(r['perms'])
    matched = [m for m in menus if m['perms'] and m['perms'] in perm]
    groups = {}
    for m in matched:
        chain = ancestors(m)
        top = chain[-1]['name']
        second = chain[-2]['name'] if len(chain) >= 2 else ''
        groups.setdefault(top, set()).add(second)
    lines.append(f"== {r['role']} {r['user']['userName']} {r['user']['nickName']}")
    for top, subs in groups.items():
        subs = sorted(x for x in subs if x and x != top)
        lines.append(f"  {top} | " + '、'.join(subs))
    lines.append('')
open(os.path.join(base, 'wfrl_menu_groups.txt'), 'w', encoding='utf-8').write('\n'.join(lines))
print('\n'.join(lines))
