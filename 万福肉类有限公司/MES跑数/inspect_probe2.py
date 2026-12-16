# -*- coding: utf-8 -*-
import json, io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
d = json.load(open(r'D:\蚂蚁\万福肉类有限公司\MES跑数\wfrl_probe2.json', encoding='utf-8'))
for k in ['scheme','defectCode','route']:
    print('====', k)
    for r in d[k]['rows']:
        print(json.dumps(r, ensure_ascii=False)[:700])
print('==== factoryOptions')
print(json.dumps(d['factory']['rows'], ensure_ascii=False)[:500])
for k in d:
    if k.startswith('dict_'):
        print('====', k)
        for r in d[k]:
            print(' ', r.get('dictValue'), r.get('dictLabel'))
