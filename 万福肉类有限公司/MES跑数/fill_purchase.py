# -*- coding: utf-8 -*-
import copy
from docx import Document
from docx.oxml.ns import qn

TARGET = r'D:\蚂蚁\万福肉类有限公司\数字化水平评测申报书.docx'
NEW_TEXT = ('采购管理模块实现供应商档案、采购需求与采购订单的线上规范化管理。'
            '企业在系统中统一维护肉牛、肉羊养殖企业及养殖户等供应商档案共22家，'
            '活牛、外购油面、外购油芯等原料及各类包装辅料的采购信息集中建档；'
            '排产过程中系统结合现有库存测算原料需求，库存不足时生成采购订单并关联对应生产工单，'
            '采购需求、订单下达、到货验收各环节单据线上流转、全程留痕可追溯。'
            '采购业务与生产、仓储环节数据联动，便于掌握原料到货与供货情况，减少库存积压与物料断料风险，'
            '替代了以往电话沟通、纸质单据和Excel台账的作业方式。')

doc = Document(TARGET)
target = None
tmpl = None
for p in doc.paragraphs:
    t = p.text.strip()
    if t == '介绍达到相应等级的情况。':
        target = p
    if t.startswith('全面适配物料入库'):
        tmpl = p

if target is None or tmpl is None:
    raise SystemExit('未定位到占位段或模板段')

# 复制模板段段落属性
old_ppr = target._p.find(qn('w:pPr'))
new_ppr = copy.deepcopy(tmpl._p.find(qn('w:pPr')))
if old_ppr is not None:
    target._p.replace(old_ppr, new_ppr)
else:
    target._p.insert(0, new_ppr)

# 复用模板首个 run 的字符属性，替换文字
trun = tmpl.runs[0]._element
trpr = trun.find(qn('w:rPr'))
runs = target.runs
first = runs[0]
for extra in runs[1:]:
    extra._element.getparent().remove(extra._element)
old_rpr = first._element.find(qn('w:rPr'))
if trpr is not None:
    new_rpr = copy.deepcopy(trpr)
    if old_rpr is not None:
        first._element.replace(old_rpr, new_rpr)
    else:
        first._element.insert(0, new_rpr)
first.text = NEW_TEXT

doc.save(TARGET)
print('采购管理小节已填写: ' + TARGET)
