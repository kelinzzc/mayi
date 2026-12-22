import docx, sys
from docx.shared import Pt
sys.stdout.reconfigure(encoding='utf-8')
d = docx.Document('例子.docx')
print('sections', len(d.sections))
s = d.sections[0]
print('page', s.page_width.cm, s.page_height.cm, 'margins', s.left_margin.cm, s.right_margin.cm, s.top_margin.cm, s.bottom_margin.cm)
for i, p in enumerate(d.paragraphs):
    pf = p.paragraph_format
    info = []
    for r in p.runs[:3]:
        info.append((r.text[:12], r.font.name, r.font.size.pt if r.font.size else None, r.bold,
                     r._element.rPr.rFonts.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}eastAsia') if r._element.rPr is not None and r._element.rPr.rFonts is not None else None))
    print(i, '|', p.style.name, '| align', p.alignment, '| indent', pf.first_line_indent.cm if pf.first_line_indent else None,
          '| lineSpacing', pf.line_spacing, pf.line_spacing_rule, '| space', pf.space_before, pf.space_after, '|', info)
print('--- table')
t = d.tables[0]
print('style', t.style.name if t.style else None, 'align', t.alignment, 'autofit', t.autofit)
for r in t.rows:
    print([c.width.cm if c.width else None for c in r.cells])
    for c in r.cells:
        for p in c.paragraphs:
            for run in p.runs[:2]:
                print('   cell run', repr(run.text[:14]), run.font.name, run.font.size.pt if run.font.size else None, run.bold)
        break