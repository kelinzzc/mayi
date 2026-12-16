# -*- coding: utf-8 -*-
import json, io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
d = json.load(open(r'D:\蚂蚁\万福肉类有限公司\MES跑数\wfrl_schema_ops.json', encoding='utf-8'))
S = d['schemas']
keys = ['PurchaseRequestBo','PurchaseRequestCreateOrderBo','PurchaseOrderBo','PurchaseOrderDetailBo','PurchaseOrderArrivalBo','ArrivalDetail','SalesOrderBo','SalesOrderDetailBo','SalesScheduleWorkOrderVo','WorkOrderReleaseBo','WorkOrderPickBo','WorkOrderPickLineBo']
for k in keys:
    print('====', k)
    print(json.dumps(S.get(k, {}), ensure_ascii=False, indent=0))
