# -*- coding: utf-8 -*-
import json, io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
d = json.load(open(r'D:\蚂蚁\万福肉类有限公司\MES跑数\wfrl_master.json', encoding='utf-8'))
print('== 客户')
for c in d['customers']: print(c['code'], c['name'])
print('== 供应商')
for s in d['suppliers']: print(s['code'], s['name'])
print('== 001成品(千克)前30')
for m in d['mats']:
    if m['classCode']=='001' and m['unitName']=='千克':
        print(m['code'], m['name'])
