"""Write a .docx as the line format the frontend's parity test compares.

Usage: python dump_docx.py <report.docx> [<golden.txt>]

Without an output file the lines go to stdout. Prefer the file: Windows PowerShell's
">" re-encodes what it captures as UTF-16, which no longer matches.

One line per table (with its column widths), row, cell (with its fill) and
paragraph (with its own text and its first run's fill and colour), in document
order, for word/document.xml and then every header and footer. A paragraph that
holds text boxes is listed before the paragraphs inside them, each with its own
text only. frontend/src/lib/report/aptitude/docx.test.ts prints the same format.
"""
import sys

from docx import Document
from docx.oxml.ns import qn

W_P = qn('w:p')


def nearest_p(el):
    anc = el.getparent()
    while anc is not None and anc.tag != W_P:
        anc = anc.getparent()
    return anc


def attr(parent, local, name):
    if parent is None:
        return ''
    el = parent.find(qn('w:' + local))
    return el.get(qn('w:' + name)) or '' if el is not None else ''


def paragraph_line(p):
    text = ''.join(t.text or '' for t in p.iter(qn('w:t')) if nearest_p(t) is p)
    run = next((r for r in p.iter(qn('w:r')) if nearest_p(r) is p), None)
    rpr = run.find(qn('w:rPr')) if run is not None else None
    return f'P|{text}|{attr(rpr, "shd", "fill")}|{attr(rpr, "color", "val")}'


def walk(el, out):
    tag = el.tag
    if tag == qn('w:tbl'):
        grid = el.find(qn('w:tblGrid'))
        widths = [c.get(qn('w:w')) or '' for c in grid.findall(qn('w:gridCol'))] if grid is not None else []
        out.append('T|' + ','.join(widths))
    elif tag == qn('w:tr'):
        out.append('R')
    elif tag == qn('w:tc'):
        out.append('C|' + attr(el.find(qn('w:tcPr')), 'shd', 'fill'))
    elif tag == W_P:
        out.append(paragraph_line(el))
    for child in el.iterchildren():
        if isinstance(child.tag, str):
            walk(child, out)
    if tag == qn('w:tbl'):
        out.append('/T')


def dump(path):
    doc = Document(path)
    out = ['== word/document.xml']
    walk(doc.element, out)
    parts = sorted(
        (rel.target_part.partname.lstrip('/'), rel.target_part.element)
        for rel in doc.part.rels.values()
        if not rel.is_external and rel.reltype.endswith(('/header', '/footer')))
    for name, element in parts:
        out.append('== ' + name)
        walk(element, out)
    return out


if __name__ == '__main__':
    text = '\n'.join(dump(sys.argv[1])) + '\n'
    if len(sys.argv) > 2:
        with open(sys.argv[2], 'w', encoding='utf-8', newline='\n') as f:
            f.write(text)
    else:
        sys.stdout.reconfigure(encoding='utf-8', newline='\n')
        sys.stdout.write(text)
