"""Fill the Aptitude Services pentest Word template from a flow's JSON content.

Usage: python generate_report.py <template.docx> <content.json> <output.docx>

The template keeps its own cover page, logo, styles, headers and footers. This
script replaces the placeholder text and example data with the real findings,
and clones the section-06 vulnerability sheet once per finding.
"""
import copy
import json
import sys
from docx import Document
from docx.oxml.ns import qn

W_P = qn('w:p')
W_TBL = qn('w:tbl')


# ---------- low-level helpers ----------

def para_text(p_el):
    return ''.join(t.text or '' for t in p_el.iter(qn('w:t')))


def set_para_text(p_el, text):
    """Replace a paragraph's text, keeping its style and the first run's format."""
    runs = p_el.findall(qn('w:r'))
    if not runs:
        r = p_el.makeelement(qn('w:r'), {})
        p_el.append(r)
        runs = [r]
    first = runs[0]
    for extra in runs[1:]:
        p_el.remove(extra)
    for t in first.findall(qn('w:t')):
        first.remove(t)
    t = first.makeelement(qn('w:t'), {qn('xml:space'): 'preserve'})
    t.text = text
    first.append(t)


def cell_set(cell, text):
    """Set a table cell's text via its first paragraph, keeping style."""
    paras = cell._tc.findall(qn('w:p'))
    for p in paras[1:]:
        cell._tc.remove(p)
    set_para_text(paras[0], text)


def replace_everywhere(doc, mapping):
    """Replace placeholder tokens per paragraph across body, tables, headers, footers.

    Works at the w:t level so text split across runs (or nested in hyperlinks) is
    handled: the joined text is replaced, written back into the first w:t, and the
    remaining w:t blanked.
    """
    parts = [doc.element.body]
    for sec in doc.sections:
        parts.append(sec.header._element)
        parts.append(sec.footer._element)
    for root in parts:
        for p_el in root.iter(qn('w:p')):
            tnodes = list(p_el.iter(qn('w:t')))
            if not tnodes:
                continue
            txt = ''.join(t.text or '' for t in tnodes)
            new = txt
            for k, v in mapping.items():
                if k in new:
                    new = new.replace(k, v)
            if new != txt:
                tnodes[0].text = new
                tnodes[0].set(qn('xml:space'), 'preserve')
                for extra in tnodes[1:]:
                    extra.text = ''


def body_children(doc):
    return list(doc.element.body.iterchildren())


def is_list_para(el):
    """True if a <w:p> is a bullet/list item. The template's list style id is the French
    'Paragraphedeliste', so a plain 'List' substring test misses it; also accept a numPr."""
    if el.tag != W_P:
        return False
    ppr = el.find(qn('w:pPr'))
    if ppr is None:
        return False
    if ppr.find(qn('w:numPr')) is not None:
        return True
    ps = ppr.find(qn('w:pStyle'))
    if ps is not None:
        val = (ps.get(qn('w:val')) or '').lower()
        if 'list' in val or 'deliste' in val:
            return True
    return False


def is_p(el):
    return el.tag == W_P


def is_tbl(el):
    return el.tag == W_TBL


def first_cell_text(tbl_el):
    tc = tbl_el.find(qn('w:tr'))
    if tc is None:
        return ''
    cell = tc.find(qn('w:tc'))
    return para_text(cell) if cell is not None else ''


def tbl_wrapper(doc, tbl_el):
    from docx.table import Table
    return Table(tbl_el, doc)


# ---------- section fillers ----------

def fill_exec(doc, data):
    r = data['resume']
    f = r['figures']
    # Risk highlight row (FAIBLE / MODERE / ELEVE / CRITIQUE) and figures row (1x9)
    for el in body_children(doc):
        if not is_tbl(el):
            continue
        t = tbl_wrapper(doc, el)
        head = [c.text.strip().upper() for c in t.rows[0].cells]
        # risk level row
        if head[:4] == ['FAIBLE', 'MODÉRÉ', 'ÉLEVÉ', 'CRITIQUE'] or 'MODÉRÉ' in head:
            want = r['niveau_global'].upper().replace('MODERE', 'MODÉRÉ').replace('ELEVE', 'ÉLEVÉ')
            for c in t.rows[0].cells:
                if c.text.strip().upper() == want:
                    shade(c, 'C00000')
                else:
                    shade(c, 'D9D9D9')
        # figures row 1x9: numbers at even cells 0,2,4,6,8
        if len(t.columns) == 9 and any(ch.isdigit() for ch in head[0]):
            vals = [f['critiques'], f['elevees'], f['moyennes'], f['faibles'], f['info']]
            for i, v in enumerate(vals):
                cell_set(t.rows[0].cells[i * 2], str(v))


def shade(cell, hexcol):
    tcpr = cell._tc.get_or_add_tcPr()
    for old in tcpr.findall(qn('w:shd')):
        tcpr.remove(old)
    shd = tcpr.makeelement(qn('w:shd'), {
        qn('w:val'): 'clear', qn('w:color'): 'auto', qn('w:fill'): hexcol})
    tcpr.append(shd)


def fill_bullets(doc, anchor_label, items):
    """Find the heading paragraph == anchor_label; rebuild the List Paragraph bullets after it."""
    kids = body_children(doc)
    for i, el in enumerate(kids):
        if is_p(el) and para_text(el).strip() == anchor_label:
            # collect following list paragraphs
            bullets = []
            j = i + 1
            while j < len(kids) and is_p(kids[j]):
                style = kids[j].find(qn('w:pPr'))
                pstyle = ''
                if style is not None:
                    ps = style.find(qn('w:pStyle'))
                    if ps is not None:
                        pstyle = ps.get(qn('w:val'))
                if pstyle and 'List' in pstyle or para_text(kids[j]).strip().startswith('['):
                    bullets.append(kids[j])
                    j += 1
                else:
                    break
            if not bullets:
                return
            tmpl = bullets[0]
            parent = tmpl.getparent()
            # fill first len(items) by cloning template
            new_els = []
            for it in items:
                clone = copy.deepcopy(tmpl)
                set_para_text(clone, it)
                new_els.append(clone)
            for b in bullets:
                parent.remove(b)
            ref = kids[i]
            for ne in reversed(new_els):
                ref.addnext(ne)
            return


def fill_simple_table(doc, header_sig, rows, start_row=1):
    """Fill a table identified by its header-row signature (list of upper-cased cell texts)."""
    for el in body_children(doc):
        if not is_tbl(el):
            continue
        t = tbl_wrapper(doc, el)
        head = [c.text.strip().upper() for c in t.rows[0].cells]
        if all(any(sig in h for h in head) for sig in header_sig):
            fill_rows(doc, t, rows, start_row)
            return t
    return None


def fill_rows(doc, t, rows, start_row):
    ncols = len(t.columns)
    existing = len(t.rows) - start_row
    # add rows if needed by cloning the last row
    while len(t.rows) - start_row < len(rows):
        last_tr = t.rows[-1]._tr
        clone = copy.deepcopy(last_tr)
        last_tr.addnext(clone)
    # remove extra rows
    while len(t.rows) - start_row > len(rows):
        tr = t.rows[-1]._tr
        tr.getparent().remove(tr)
    for ri, rowdata in enumerate(rows):
        cells = t.rows[start_row + ri].cells
        for ci in range(min(ncols, len(rowdata))):
            cell_set(cells[ci], str(rowdata[ci]))


# ---------- vulnerability sheets (section 06) ----------

def find_fiche_blocks(doc):
    """Return (list_of_blocks, insert_after_el). Each block = list of body elements for one fiche."""
    kids = body_children(doc)
    starts = []
    for i, el in enumerate(kids):
        if is_tbl(el) and first_cell_text(el).strip().startswith('V-'):
            starts.append(i)
    if not starts:
        return [], None
    # end of section 06 = first element after last fiche that is a section heading para (starts with '07')
    end = len(kids)
    for i in range(starts[-1] + 1, len(kids)):
        if is_p(kids[i]) and para_text(kids[i]).strip().startswith('07'):
            end = i
            break
    bounds = starts + [end]
    blocks = []
    for k in range(len(starts)):
        blocks.append(kids[bounds[k]:bounds[k + 1]])
    return blocks, kids[starts[0]]


def fill_fiche(block, v):
    """Fill one deep-copied fiche block (detached element list) and return the new element list."""
    tbl_el = block[0]
    rows = tbl_el.findall(qn('w:tr'))

    def set_row_cells(tr, values_by_index):
        tcs = tr.findall(qn('w:tc'))
        for idx, val in values_by_index.items():
            if idx < len(tcs):
                p = tcs[idx].find(qn('w:p'))
                if p is not None:
                    set_para_text(p, val)

    set_row_cells(rows[0], {0: v['id'], 1: v['titre'], 2: v['score'], 3: v['niveau']})
    set_row_cells(rows[2], {0: v['actif'], 1: v['cwe'], 2: v['vecteur'], 3: v['statut']})

    label_next = {'Description': v['description'], 'Impact technique et métier': v['impact']}
    out = []
    j = 0
    while j < len(block):
        el = block[j]
        if is_p(el):
            lbl = para_text(el).strip()
            if lbl in label_next and j + 1 < len(block) and is_p(block[j + 1]):
                set_para_text(block[j + 1], label_next[lbl])
                out.append(el)
                out.append(block[j + 1])
                j += 2
                continue
            if lbl == 'Preuves / Observations':
                out.append(el)
                # find the bullet template among following elements
                k = j + 1
                tmpl = None
                while k < len(block) and is_p(block[k]) and para_text(block[k]).strip().startswith('■'):
                    if tmpl is None:
                        tmpl = block[k]
                    k += 1
                if tmpl is not None:
                    for pr in v['preuves']:
                        c = copy.deepcopy(tmpl)
                        set_para_text(c, '■  ' + pr)
                        out.append(c)
                j = k
                continue
        if is_tbl(el):
            cells = el.findall('.//' + qn('w:tc'))
            if len(cells) == 2 and 'RECOMMANDATION' in (para_text(el).upper()):
                p = cells[1].findall(qn('w:p'))
                if p:
                    set_para_text(p[-1], v['recommandation'])
        out.append(el)
        j += 1
    return out


def fill_fiches(doc, vulns):
    blocks, anchor = find_fiche_blocks(doc)
    if not blocks:
        return
    template_block = blocks[0]
    # deep copy the template block elements BEFORE removing anything
    tmpl_copy = [copy.deepcopy(e) for e in template_block]
    body = doc.element.body
    # remove ALL example fiche elements
    for blk in blocks:
        for e in blk:
            if e.getparent() is not None:
                body.remove(e)
    # insert filled clones before the section-07 marker (anchor is gone; find 07 para)
    kids = body_children(doc)
    marker = None
    for el in kids:
        if is_p(el) and para_text(el).strip().startswith('07'):
            marker = el
            break
    built = []
    for v in vulns:
        blk = [copy.deepcopy(e) for e in tmpl_copy]
        built.extend(fill_fiche(blk, v))
    if marker is not None:
        for e in built:
            marker.addprevious(e)
    else:
        for e in built:
            body.append(e)


# ---------- registre (section 05) ----------

def fill_registre(doc, vulns):
    fill_simple_table(
        doc,
        ['ID', 'VULN', 'ACTIF', 'CVSS', 'NIVEAU', 'STATUT'],
        [[v['id'], v['titre'], v['actif'], v['score'], v['niveau'], v['statut']] for v in vulns],
    )


def place_matrix(doc, vulns):
    """5x6 criticity matrix: clear example V-refs and place findings by severity level.
    Rows: r1 Critique, r2 Eleve, r3 Moyen, r4 Faible. Cols: 1..5 impact low->high."""
    by_level = {'CRITIQUE': [], 'ÉLEVÉE': [], 'MOYENNE': [], 'FAIBLE': []}
    for v in vulns:
        by_level.setdefault(v['niveau'].upper(), []).append(v['id'])
    for el in body_children(doc):
        if not is_tbl(el):
            continue
        t = tbl_wrapper(doc, el)
        if len(t.columns) != 6 or 'Probabilité' not in para_text(el):
            continue
        for ri in range(1, len(t.rows)):
            for ci in range(1, 6):
                cell_set(t.rows[ri].cells[ci], '')
        # Moyen row (r3) / Moyenne col (3)
        if len(t.rows) > 3:
            cell_set(t.rows[3].cells[3], '  '.join(by_level.get('MOYENNE', [])))
        # Faible row (r4) / Faible col (2)
        if len(t.rows) > 4:
            cell_set(t.rows[4].cells[2], '  '.join(by_level.get('FAIBLE', [])))
        return


def replace_paragraphs(doc, rules):
    """rules: list of (substring, new_full_text). First matching rule wins per paragraph."""
    for el in body_children(doc):
        if not is_p(el):
            continue
        t = para_text(el)
        for sub, new in rules:
            if sub in t:
                set_para_text(el, new)
                break


def replace_group_bullets(doc, header_sub, items, new_header=None):
    """Find a body paragraph containing header_sub; optionally relabel it, then rebuild the
    following List Paragraph bullets with items."""
    kids = body_children(doc)
    for i, el in enumerate(kids):
        if is_p(el) and header_sub in para_text(el):
            if new_header is not None:
                set_para_text(el, new_header)
            bl = []
            j = i + 1
            while j < len(kids) and is_p(kids[j]):
                if is_list_para(kids[j]):
                    bl.append(kids[j]); j += 1
                else:
                    break
            if not bl:
                return
            tmpl = bl[0]
            parent = tmpl.getparent()
            news = []
            for it in items:
                c = copy.deepcopy(tmpl)
                set_para_text(c, it)
                news.append(c)
            for b in bl:
                parent.remove(b)
            for ne in reversed(news):
                el.addnext(ne)
            return


def blank_group(doc, header_sub):
    kids = body_children(doc)
    for i, el in enumerate(kids):
        if is_p(el) and header_sub in para_text(el):
            set_para_text(el, '')
            j = i + 1
            while j < len(kids) and is_p(kids[j]):
                if is_list_para(kids[j]):
                    nxt = kids[j + 1] if j + 1 < len(kids) else None
                    kids[j].getparent().remove(kids[j])
                    j += 1
                else:
                    break
            return


def replace_boxtable(doc, label_sub, newtext):
    """Info box (1x1 label+body, or 1x2 label|body): set the body text, keep the label."""
    for el in body_children(doc):
        if not is_tbl(el):
            continue
        cells = el.findall('.//' + qn('w:tc'))
        if label_sub not in para_text(el):
            continue
        if len(cells) == 2:
            target = cells[1]
            ps = target.findall(qn('w:p'))
            keep = 0  # replace first (and only) body paragraph
        elif len(cells) == 1:
            target = cells[0]
            ps = target.findall(qn('w:p'))
            keep = 1  # keep the label paragraph, replace the rest
        else:
            continue
        if len(ps) > keep:
            for extra in ps[keep + 1:]:
                target.remove(extra)
            set_para_text(ps[keep], newtext)
        return


def main():
    tpl, content, out = sys.argv[1], sys.argv[2], sys.argv[3]
    with open(content, encoding='utf-8') as f:
        data = json.load(f)
    doc = Document(tpl)
    m = data['meta']

    mapping = {
        '[NOM DU CLIENT]': m['client'],
        '[APT-PT-2026-001]': m['reference'],
        '[Périmètre testé]': m['perimetre_titre'],
        '[Application web • API • Infrastructure • Active Directory]': m['perimetre_titre'],
        '[Raison sociale du client]': m['client'],
        '[JJ–JJ/MM/AAAA]': m['periode'],
        '[JJ/MM/AAAA]': m['date_rapport'],
        '[1.0 – Finale]': m['version'],
        '[1.0]': m['version'].split(' ')[0],
        '[Externe / Interne]': m['type_test'],
        'FINAL    [Brouillon / En revue / Final]': m['statut'],
        '[Brouillon / En revue / Final]': '',
        '[Boîte noire / grise / blanche]': m['approche'],
        '    [EXEMPLE FICTIF]': '',
        '[EXEMPLE FICTIF]': '',
    }
    replace_everywhere(doc, mapping)

    # Cadre texts
    cadre = data['cadre']
    for el in body_children(doc):
        if is_p(el):
            t = para_text(el).strip()
            if t.startswith('[NOM DU CLIENT] a mandaté') or t.startswith(m['client'] + ' a mandaté'):
                set_para_text(el, cadre['contexte'])

    fill_exec(doc, data)
    replace_boxtable(doc, 'CONCLUSION PRINCIPALE', data['resume']['conclusion'])
    fill_bullets(doc, 'Principaux constats', None) if False else None
    # exec bullets
    _fill_label_bullets(doc, data['resume']['constats'], ['[Constat 1]'])
    _fill_label_bullets(doc, data['resume']['points_forts'], ['[Mesure efficace'])
    _fill_label_bullets(doc, cadre['objectifs'], ['[Identifier les vulnérabilités'])
    _fill_label_bullets(doc, cadre['hors_perimetre'], ['[Tests de déni'])

    # decisions direction (4x3 PRIORITE/ACTION/ECHEANCE)
    fill_simple_table(doc, ['PRIORITÉ', 'ACTION', 'ÉCHÉANCE'], data['resume']['decisions'])
    # perimetre inclus (CIBLE/TYPE/ADRESSE/ENVIRONNEMENT)
    fill_simple_table(doc, ['CIBLE', 'TYPE', 'ADRESSE'], cadre['perimetre_inclus'])
    # actifs testes (ACTIF/ROLE/TECHNOLOGIE/EXPOSITION)
    fill_simple_table(doc, ['ACTIF', 'TECHNOLOGIE', 'EXPOSITION'], data['environnement']['actifs'])
    # remediation (section 08) PRIORITE/ACTION/ECHEANCE second occurrence handled separately
    fill_registre(doc, data['vulnerabilites'])
    fill_fiches(doc, data['vulnerabilites'])

    # --- Section 07: risk evaluation (replace fictional examples) ---
    rk = data['risques']
    # 7.1 criticity matrix: clear example V-refs, place real findings by level
    place_matrix(doc, data['vulnerabilites'])
    replace_paragraphs(doc, [
        ('positionnées en haut à droite', rk['lecture_matrice']),
        ("Le niveau de risque global de l", rk['residuel_1']),
        ('application prioritaire des mesures', rk['residuel_2']),
    ])
    replace_boxtable(doc, "CHAÎNE D", rk['scenario'])
    replace_boxtable(doc, "POINT D", rk['attention_direction'])
    fill_simple_table(doc, ['DOMAINE', 'IMPACT', 'VULNÉRABILITÉS'], rk['impacts_metier'])

    # --- Section 08: remediation grouped by priority ---
    replace_group_bullets(doc, 'Priorité 1 — Immédiat', data['remediation_p1'],
                          new_header='MOYENNE    Priorité 1 — Court terme   ·   sous 30 jours')
    replace_group_bullets(doc, 'Priorité 2 — Court terme', data['remediation_p2'],
                          new_header='FAIBLE    Priorité 2 — Moyen terme   ·   sous 90 jours')
    blank_group(doc, 'Priorité 3 — Moyen terme')

    # --- Section 09: action tracking ---
    fill_simple_table(doc, ['ACTION', 'RÉF', 'RESPONSABLE'], data['suivi'])

    # --- Section 10: conclusion ---
    replace_paragraphs(doc, [('[Bilan en 3', data['conclusion'])])

    doc.save(out)
    print('saved', out, '| vulns:', len(data['vulnerabilites']))


def _fill_label_bullets(doc, items, start_tokens):
    """Rebuild a run of List Paragraph bullets whose first bullet starts with one of start_tokens."""
    kids = body_children(doc)
    for i, el in enumerate(kids):
        if is_p(el) and any(para_text(el).strip().startswith(tok) for tok in start_tokens):
            # gather consecutive list paragraphs
            bl = [el]
            j = i + 1
            while j < len(kids) and is_p(kids[j]):
                if is_list_para(kids[j]):
                    bl.append(kids[j]); j += 1
                else:
                    break
            tmpl = bl[0]
            parent = tmpl.getparent()
            news = []
            for it in items:
                c = copy.deepcopy(tmpl)
                set_para_text(c, it)
                news.append(c)
            anchor = tmpl.getprevious()
            for b in bl:
                parent.remove(b)
            if anchor is not None:
                for ne in reversed(news):
                    anchor.addnext(ne)
            return


if __name__ == '__main__':
    main()
