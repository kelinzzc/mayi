import docx, sys
from docx.table import Table
from docx.text.paragraph import Paragraph
from docx.oxml.ns import qn

def iter_block(parent):
    from docx.oxml.table import CT_Tbl
    from docx.oxml.text.paragraph import CT_P
    for child in parent.element.body.iterchildren():
        if isinstance(child, CT_P):
            yield Paragraph(child, parent)
        elif isinstance(child, CT_Tbl):
            yield Table(child, parent)

p = sys.argv[1]
d = docx.Document(p)
print("=== FILE:", p)
n=0
for b in iter_block(d):
    if isinstance(b, Paragraph):
        t=b.text.strip()
        if t:
            n+=1
            print(f"[P{n}|{b.style.name}] {t}")
    else:
        n+=1
        print(f"[TABLE{n}] rows={len(b.rows)} cols={len(b.columns)}")
        for r in b.rows[:60]:
            cells=[c.text.strip().replace('\n',' / ') for c in r.cells]
            print("   | " + " | ".join(cells))