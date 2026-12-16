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

for r in data['results']:
    if r['user']['userName'] == 'wfrladmin':
        print('\n== 主账号 超管：全模块可见（*:*:*）')
        continue
    perm = set(r['perms'])
    matched = [m for m in menus if m['perms'] and m['perms'] in perm]
    groups = {}
    for m in matched:
        chain = ancestors(m)
        if len(chain) >= 2:
            top = chain[-1]['name']
            second = chain[-2]['name'] if len(chain) >= 2 else ''
        else:
            top = m['name']; second = ''
        groups.setdefault(top, set()).add(second)
    print(f"\n== {r['role']} {r['user']['userName']} {r['user']['nickName']} 权限项 {r['permCount']}")
    for top, subs in groups.items():
        subs = sorted(x for x in subs if x and x != top)
        print(f"  · {top}" + (('：' + '、'.join(subs[:12])) if subs else ''))
