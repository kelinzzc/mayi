# -*- coding: utf-8 -*-
from docx import Document
from docx.shared import Pt, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_ALIGN_VERTICAL
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

TARGET = r'D:\蚂蚁\万福肉类有限公司\万福肉类_2.2主营业务.docx'
OUT = r'D:\蚂蚁\万福肉类有限公司\万福肉类_2.2主营业务（含产能表）.docx'

doc = Document(TARGET)

# 1. 删除原有图片段落（案例工艺/产能截图）
body = doc.element.body
for p in list(doc.paragraphs):
    if p._p.findall('.//' + qn('w:drawing')) or p._p.findall('.//' + qn('w:pict')):
        body.remove(p._p)

# 2. 表格数据：工艺名称 / 主要产品 / 产能 / 计量单位
header = ['生产工艺名称（13）', '主要产品（14）', '主要产品产能', '计量单位']
rows = [
    ['活畜接收检验-屠宰-排酸冷却-分割修整-检验-成品',
     '鲜冻部位分割牛肉：外脊、里脊、眼肉、上脑、板腱、辣椒条、米龙、霖肉、腱子、牛腩等',
     '', ''],
    ['分割修整-调理成型-检验-成品',
     '肥牛系列：一号肥牛、二号肥牛、三号肥牛、精品一号、雪花肥牛、美式肥牛、胶原肥牛、三筋肥牛',
     '', ''],
    ['分割修整-调理成型-检验-成品',
     '调理牛排：战斧牛排、T骨扒',
     '', ''],
    ['分割修整-检验-成品',
     '牛副产品：牛油、牛骨、牛尾、牛舌、牛心、牛耳、皮张、板筋等',
     '', ''],
    ['包装-入库-待售',
     '预包装产品：真空袋装、热缩袋装、纸箱装、礼品箱装牛羊肉制品',
     '', ''],
]

widths = [Cm(5.4), Cm(5.0), Cm(2.6), Cm(3.0)]

def set_borders(tbl):
    tblPr = tbl._tbl.tblPr
    borders = OxmlElement('w:tblBorders')
    for edge in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
        e = OxmlElement('w:' + edge)
        e.set(qn('w:val'), 'single')
        e.set(qn('w:sz'), '4')
        e.set(qn('w:space'), '0')
        e.set(qn('w:color'), '000000')
        borders.append(e)
    tblPr.append(borders)

def set_cell_text(cell, text, bold=False, align=WD_ALIGN_PARAGRAPH.LEFT):
    cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    p = cell.paragraphs[0]
    p.alignment = align
    p.paragraph_format.line_spacing = 1.25
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(2)
    r = p.add_run(text)
    r.font.name = 'Times New Roman'
    r.font.size = Pt(10.5)
    r.font.bold = bold
    rf = r._element.get_or_add_rPr().find(qn('w:rFonts'))
    if rf is None:
        rf = OxmlElement('w:rFonts'); r._element.get_or_add_rPr().append(rf)
    rf.set(qn('w:eastAsia'), '宋体')

def row_no_split(row, header=False):
    trPr = row._tr.get_or_add_trPr()
    cs = OxmlElement('w:cantSplit'); trPr.append(cs)
    if header:
        th = OxmlElement('w:tblHeader'); trPr.append(th)

table = doc.add_table(rows=1 + len(rows), cols=4)
table.autofit = False
set_borders(table)

# 表头
hrow = table.rows[0]
row_no_split(hrow, header=True)
for j, txt in enumerate(header):
    c = hrow.cells[j]
    c.width = widths[j]
    set_cell_text(c, txt, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER)

# 数据行
for i, rowdata in enumerate(rows, start=1):
    row = table.rows[i]
    row_no_split(row)
    for j, txt in enumerate(rowdata):
        c = row.cells[j]
        c.width = widths[j]
        align = WD_ALIGN_PARAGRAPH.CENTER if j in (2, 3) else WD_ALIGN_PARAGRAPH.LEFT
        set_cell_text(c, txt, align=align)

# 固定列宽
tblGrid = table._tbl.find(qn('w:tblGrid'))
if tblGrid is not None:
    for gc, w in zip(tblGrid.findall(qn('w:gridCol')), widths):
        gc.set(qn('w:w'), str(int(w.twips)))

doc.save(OUT)
print('table rebuilt: ' + OUT)
