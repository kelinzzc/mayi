# -*- coding: utf-8 -*-
import json, io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
rows = json.load(open(r'D:\蚂蚁\万福肉类有限公司\MES跑数\wfrl_menu_rows.json', encoding='utf-8'))
kw = ['质检配置','质检任务','入库','出库','库存','采购管理','销售管理','生产计划','生产管理','工厂日历','车间','工作中心','工艺路线','标准工序','不良','质检方案','检验方案','检验项']
for r in rows:
    n=r.get('name','')
    if any(k in n for k in kw):
        print(r.get('menuId'), '|', n, '| type=', r.get('type'), '| perms=', r.get('perms'))
