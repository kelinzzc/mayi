# -*- coding: utf-8 -*-
import json, io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
d = json.load(open(r'D:\蚂蚁\万福肉类有限公司\MES跑数\wfrl_master.json', encoding='utf-8'))
# master children lost qty; re-read from probe? master children only code/name/unit/type. Print grouping.
for b in d['bom']:
    ch = '; '.join(f"{c['code']}:{c['name']}" for c in b['children'])
    print(b['code'], b['name'], '|', ch)
