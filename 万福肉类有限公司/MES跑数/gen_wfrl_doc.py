# -*- coding: utf-8 -*-
from docx import Document
from docx.shared import Pt, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

IMG = r'C:\Users\zzc03\AppData\Local\Doubao\User Data\ClipboardTemp\65d454f4-39a5-41f4-9a66-2dfe3466c6af.png'
OUT = r'D:\蚂蚁\万福肉类有限公司\万福肉类_2.2主营业务.docx'

doc = Document()
sec = doc.sections[0]
sec.page_width, sec.page_height = Cm(21.0), Cm(29.7)
sec.top_margin = sec.bottom_margin = sec.left_margin = sec.right_margin = Cm(2.5)

def set_run(run, bold=False, size=12, font_cn='宋体'):
    run.font.name = 'Times New Roman'
    run.font.size = Pt(size)
    run.font.bold = bold
    rpr = run._element.get_or_add_rPr()
    rf = rpr.find(qn('w:rFonts'))
    if rf is None:
        rf = OxmlElement('w:rFonts'); rpr.append(rf)
    rf.set(qn('w:eastAsia'), font_cn)

def add_heading(text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(14)
    p.paragraph_format.space_after = Pt(6)
    r = p.add_run(text)
    set_run(r, bold=True, size=14, font_cn='黑体')
    return p

def add_body(text, indent=True):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.line_spacing = 1.5
    pf.space_before = Pt(0)
    pf.space_after = Pt(0)
    pf.first_line_indent = Pt(24) if indent else Pt(0)
    r = p.add_run(text)
    set_run(r, size=12)
    return p

add_heading('2.2主营业务')

add_body('大厂回族自治县万福肉类有限公司坐落于河北省廊坊市大厂回族自治县祁各庄镇定福庄村，成立于2007年4月28日，法定代表人唐海军，注册资本1000万元。公司主营肉牛屠宰、羊肉加工与销售，同时开展速冻生制菜肴制品加工、预包装食品批发零售业务。依托大厂清真肉食产业优势，企业深耕肉类加工领域，严控食品安全，面向连锁超市、餐饮连锁及食品加工客户供应鲜冻分割牛肉、肥牛系列、调理牛排及牛油、骨类、皮张等牛副产品。')

add_body('目前企业在生产运营管理平台中建档物料100种，其中自制牛肉分割产品及制品87种，外购原料3种，包装辅料10种；合作客户24家，供应商22家（含肉牛、肉羊养殖户及养殖企业），并已按成品建立产品BOM 87项。主要产品涵盖外脊、里脊、眼肉、上脑、肋排、腱子、牛腩、牛腩块、牛尾、牛舌、板腱、辣椒条等部位分割肉，一号至三号肥牛、雪花肥牛、美式肥牛、胶原肥牛等肥牛产品，战斧牛排、T骨扒等调理牛排，以及牛油、牛骨、皮张等副产品；包装辅料包括白膜、蓝膜、真空袋、热缩袋、纸箱、箱套、打包袋、礼品箱等。')

add_body('具体的生产工艺流程如下：')

add_body('整个生产分为活畜接收检验、屠宰、排酸冷却、分割修整、调理成型等核心环节，后续经包装、检验合格后冷藏入库，按需冷链出库发货：')

steps = [
    '活畜接收检验：进厂活牛、活羊先进行检疫验收，核对来源与健康状况，检验合格后方可投入生产；',
    '屠宰：按屠宰工序完成屠宰、放血、剥皮、去脏、劈半等处理；',
    '排酸冷却：胴体进入排酸间冷却排酸，稳定肉品色泽与品质；',
    '分割修整：依据产品方案剔骨、分割、修整，产出各部位鲜肉、排类、腱子及牛油、骨类、皮张等副产品；',
    '调理成型：对肥牛、牛排等产品进行拼接、修整与定型；',
    '包装入库：检验合格后采用真空袋、热缩袋、纸箱、礼品箱等包装并标注批次，入冷库冷藏、冷冻储存，按需冷链出库发货。'
]
for s in steps:
    add_body(s)

pic_p = doc.add_paragraph()
pic_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
pic_p.paragraph_format.space_before = Pt(6)
pic_p.add_run().add_picture(IMG, width=Cm(14.64))

doc.save(OUT)
print('saved: ' + OUT)
