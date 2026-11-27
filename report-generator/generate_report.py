"""Fill the Aptitude Services pentest Word template from a flow's JSON content.

Usage: python generate_report.py <template.docx> <content.json> <output.docx>

The template keeps its own cover page, logo, styles, headers and footers. This
script replaces the placeholder text and the template's fictional example data
with the real findings, and clones the section-06 vulnerability sheet once per
finding. What the content does not provide keeps its template placeholder or
reads "[à compléter]": nothing is invented.

frontend/src/lib/report/aptitude/docx.ts is a line-by-line port used by the
in-app "Word report" button. Change both together; the README says how to
check that they still produce the same document.
"""
import copy
import json
import sys

from docx import Document
from docx.oxml.ns import qn

W_P = qn('w:p')
W_TBL = qn('w:tbl')
TODO = '[à compléter]'

LEVELS = ('CRITIQUE', 'ÉLEVÉE', 'MOYENNE', 'FAIBLE')
# Colours lifted from the template, so a refilled cell looks like the example it replaces.
BADGE = {'CRITIQUE': '8B1A1A', 'ÉLEVÉE': 'D63A2F', 'MOYENNE': 'E39B12', 'FAIBLE': '2F6FB0'}
SHEET = {'CRITIQUE': 'C0392B', 'ÉLEVÉE': 'E97132', 'MOYENNE': 'D4A017', 'FAIBLE': '2F6FB0'}
GLOBAL = {'FAIBLE': '2F6FB0', 'MODÉRÉ': 'E39B12', 'ÉLEVÉ': 'D63A2F', 'CRITIQUE': '8B1A1A'}
# The template's "Informative" grey, for a level it does not know rather than an example's colour.
NEUTRAL = '7A818C'
# The template's own "Grille de criticité et délais de correction".
HORIZON = {
    'CRITIQUE': ('Immédiat', 'sous 7 jours'),
    'ÉLEVÉE': ('Court terme', 'sous 30 jours'),
    'MOYENNE': ('Moyen terme', 'sous 90 jours'),
    'FAIBLE': ('Long terme', 'prochain cycle de maintenance'),
}
# Criticity matrix cell (row, column): rows are impact Critique..Faible, columns probability.
MATRIX = {'CRITIQUE': (1, 5), 'ÉLEVÉE': (2, 4), 'MOYENNE': (3, 3), 'FAIBLE': (4, 2)}

# OOXML fixes the order of a property element's children; a created child goes before these.
TCPR_AFTER_SHD = ('noWrap', 'tcMar', 'textDirection', 'tcFitText', 'vAlign', 'hideMark')
RPR_AFTER_COLOR = ('spacing', 'w', 'kern', 'position', 'sz', 'szCs', 'highlight', 'u', 'effect',
                   'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang')
RPR_AFTER_SHD = ('fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang')


# ---------- low-level helpers ----------

def para_text(el):
    return ''.join(t.text or '' for t in el.iter(qn('w:t')))


def own_text_nodes(p_el):
    """The paragraph's w:t, without those of the paragraphs nested in its text boxes."""
    out = []
    for t in p_el.iter(qn('w:t')):
        anc = t.getparent()
        while anc is not None and anc.tag != W_P:
            anc = anc.getparent()
        if anc is p_el:
            out.append(t)
    return out


def set_run_text(r, text):
    for t in r.findall(qn('w:t')):
        r.remove(t)
    t = r.makeelement(qn('w:t'), {qn('xml:space'): 'preserve'})
    t.text = text
    r.append(t)


def set_para_text(p_el, text):
    """Replace a paragraph's text, keeping its style and the first run's format."""
    runs = p_el.findall(qn('w:r'))
    if not runs:
        r = p_el.makeelement(qn('w:r'), {})
        p_el.append(r)
        runs = [r]
    for extra in runs[1:]:
        p_el.remove(extra)
    set_run_text(runs[0], text)


def cell_set(tc, text):
    """Set a table cell's text through its first paragraph, keeping style."""
    paras = tc.findall(W_P)
    for p in paras[1:]:
        tc.remove(p)
    set_para_text(paras[0], text)


def ensure_child(parent, local, successors):
    tag = qn('w:' + local)
    el = parent.find(tag)
    if el is not None:
        return el
    el = parent.makeelement(tag, {})
    for name in successors:
        nxt = parent.find(qn('w:' + name))
        if nxt is not None:
            nxt.addprevious(el)
            return el
    parent.append(el)
    return el


def set_cell_fill(tc, hexcol):
    tcpr = tc.find(qn('w:tcPr'))
    if tcpr is None:
        tcpr = tc.makeelement(qn('w:tcPr'), {})
        tc.insert(0, tcpr)
    shd = ensure_child(tcpr, 'shd', TCPR_AFTER_SHD)
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), hexcol)


def run_props(r):
    rpr = r.find(qn('w:rPr'))
    if rpr is None:
        rpr = r.makeelement(qn('w:rPr'), {})
        r.insert(0, rpr)
    return rpr


def set_run_color(r, hexcol):
    ensure_child(run_props(r), 'color', RPR_AFTER_COLOR).set(qn('w:val'), hexcol)


def set_run_fill(r, hexcol):
    shd = ensure_child(run_props(r), 'shd', RPR_AFTER_SHD)
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), hexcol)


def first_run(el):
    return next(el.iter(qn('w:r')), None)


def children(body):
    return list(body.iterchildren())


def is_p(el):
    return el.tag == W_P


def is_tbl(el):
    return el.tag == W_TBL


def tables(body):
    return [el for el in children(body) if is_tbl(el)]


def rows_of(tbl):
    return tbl.findall(qn('w:tr'))


def cells_of(tr):
    return tr.findall(qn('w:tc'))


def grid_cols(tbl):
    grid = tbl.find(qn('w:tblGrid'))
    return grid.findall(qn('w:gridCol')) if grid is not None else []


def cell_text(tc):
    return '\n'.join(para_text(p) for p in tc.findall(W_P))


def header_of(tbl):
    rows = rows_of(tbl)
    return [cell_text(tc).strip().upper() for tc in cells_of(rows[0])] if rows else []


def is_list_para(el):
    """True if a <w:p> is a bullet/list item. The template's list style id is the French
    'Paragraphedeliste', so a plain 'List' substring test misses it; also accept a numPr."""
    if not is_p(el):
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


def level_of(value):
    v = (value or '').strip().upper()
    return {'ELEVEE': 'ÉLEVÉE', 'ÉLEVÉ': 'ÉLEVÉE', 'ELEVE': 'ÉLEVÉE'}.get(v, v)


def global_level_of(value):
    v = (value or '').strip().upper()
    return {'MODERE': 'MODÉRÉ', 'ELEVE': 'ÉLEVÉ', 'ELEVEE': 'ÉLEVÉ', 'ÉLEVÉE': 'ÉLEVÉ'}.get(v, v)


def status_color(value):
    v = (value or '').lower()
    if 'corrig' in v:
        return '2E7D4F'
    if 'en cours' in v:
        return 'B7791F'
    return '3A3F48'


def field(v, key):
    value = v.get(key)
    return str(value) if value not in (None, '') else TODO


# ---------- placeholders ----------

def replace_in(roots, mapping):
    """Replace placeholder tokens paragraph by paragraph.

    Text split across runs is joined, replaced, written back into the first w:t and the
    rest blanked. A paragraph sees only its own text: the cover page is one paragraph
    whose text boxes hold paragraphs of their own, and joining those would pour the
    whole cover into its first box.
    """
    for root in roots:
        for p_el in root.iter(W_P):
            tnodes = own_text_nodes(p_el)
            if not tnodes:
                continue
            txt = ''.join(t.text or '' for t in tnodes)
            new = txt
            for k, v in mapping:
                if k in new:
                    new = new.replace(k, v)
            if new != txt:
                tnodes[0].text = new
                tnodes[0].set(qn('xml:space'), 'preserve')
                for extra in tnodes[1:]:
                    extra.text = ''


def meta_mapping(m):
    pairs = [
        ('[NOM DU CLIENT]', m.get('client')),
        ('[APT-PT-2026-001]', m.get('reference')),
        ('[Périmètre testé]', m.get('perimetre_titre')),
        ('[Application web · API · Infrastructure · Active Directory]', m.get('perimetre_titre')),
        ('[Raison sociale du client]', m.get('client')),
        ('[JJ–JJ/MM/AAAA]', m.get('periode')),
        ('[1.0 – Finale]', m.get('version')),
        ('[1.0]', (m.get('version') or '').split(' ')[0]),
        ('[Externe / Interne]', m.get('type_test')),
        ('[Boîte noire / grise / blanche]', m.get('approche')),
    ]
    mapping = [(k, v) for k, v in pairs if v]
    mapping += [
        # The template's own default status would otherwise claim FINAL.
        ('FINAL    [Brouillon / En revue / Final]', m.get('statut') or TODO),
        ('[Brouillon / En revue / Final]', ''),
        ('    [EXEMPLE FICTIF]', ''),
        ('[EXEMPLE FICTIF]', ''),
        (' (EXEMPLE)', ''),
    ]
    return mapping


def header_footer_roots(doc):
    return [rel.target_part.element for rel in doc.part.rels.values()
            if not rel.is_external and rel.reltype.endswith(('/header', '/footer'))]


def date_roots(body):
    """The report date belongs on the cover and in the identification table only: the
    template's other [JJ/MM/AAAA] are version history, audit agreement, re-test and
    sign-off dates that the test does not know."""
    roots = []
    for el in children(body):
        if is_p(el) and para_text(el).strip().startswith('00'):
            break
        roots.append(el)
    roots += [t for t in tables(body) if 'Date de diffusion' in para_text(t)][:1]
    return roots


# ---------- section fillers ----------

def fill_risk_level(body, level):
    want = global_level_of(level)
    for tbl in tables(body):
        if 'MODÉRÉ' not in header_of(tbl):
            continue
        for tc in cells_of(rows_of(tbl)[0]):
            on = cell_text(tc).strip().upper() == want
            set_cell_fill(tc, GLOBAL.get(want, 'D63A2F') if on else 'F5F6F8')
            for r in tc.iter(qn('w:r')):
                set_run_color(r, 'FFFFFF' if on else '9AA0AA')
        return


def fill_figures(body, f):
    for tbl in tables(body):
        head = header_of(tbl)
        if len(grid_cols(tbl)) == 9 and head and any(ch.isdigit() for ch in head[0]):
            vals = [f['critiques'], f['elevees'], f['moyennes'], f['faibles'], f['info']]
            tcs = cells_of(rows_of(tbl)[0])
            for i, v in enumerate(vals):
                # The number's own paragraph only: the label is the cell's second paragraph.
                set_para_text(tcs[i * 2].find(W_P), str(v))
            return


def fill_rows(tbl, rows, start_row=1):
    trs = rows_of(tbl)
    while len(trs) - start_row < len(rows):
        trs[-1].addnext(copy.deepcopy(trs[-1]))
        trs = rows_of(tbl)
    while len(trs) - start_row > len(rows):
        trs[-1].getparent().remove(trs[-1])
        trs = rows_of(tbl)
    ncols = len(grid_cols(tbl))
    for ri, rowdata in enumerate(rows):
        tcs = cells_of(trs[start_row + ri])
        for ci in range(min(ncols, len(rowdata), len(tcs))):
            cell_set(tcs[ci], str(rowdata[ci]))


def fill_table(body, signature, rows):
    """Fill the first table whose header row holds every signature substring."""
    for tbl in tables(body):
        head = header_of(tbl)
        if all(any(sig in h for h in head) for sig in signature):
            fill_rows(tbl, rows)
            return tbl
    return None


def badge_cells(tbl, col):
    for tr in rows_of(tbl)[1:]:
        tcs = cells_of(tr)
        if col >= len(tcs):
            continue
        level = level_of(cell_text(tcs[col]))
        r = first_run(tcs[col])
        if r is None:
            continue
        if level in BADGE:
            set_run_text(r, f' {level} ')
        set_run_fill(r, BADGE.get(level, NEUTRAL))


def set_bar(tc, count, scale):
    """A bar is a borderless 1x2 table: the first cell's width is count / scale of the row."""
    inner = tc.find(W_TBL)
    if inner is None:
        return
    cols = grid_cols(inner)
    tcs = inner.findall('.//' + qn('w:tc'))
    if len(cols) != 2 or len(tcs) != 2:
        return
    total = sum(int(c.get(qn('w:w'))) for c in cols)
    filled = int(total * count / scale + 0.5)
    if filled < 1:
        # Word cannot draw a zero-width column: keep a sliver, painted like the empty part.
        filled = 1
        rest = tcs[1].find(qn('w:tcPr')).find(qn('w:shd')).get(qn('w:fill'))
        set_cell_fill(tcs[0], rest)
    widths = (filled, total - filled)
    for col, tcell, width in zip(cols, tcs, widths):
        col.set(qn('w:w'), str(width))
        tcell.find(qn('w:tcPr')).find(qn('w:tcW')).set(qn('w:w'), str(width))


def table_after(body, heading):
    kids = children(body)
    for i, el in enumerate(kids):
        if is_p(el) and para_text(el).strip() == heading:
            for nxt in kids[i + 1:]:
                if is_tbl(nxt):
                    return nxt
                if is_p(nxt) and para_text(nxt).strip():
                    return None
    return None


def fill_distribution(body, heading, rows):
    """rows: (label, count) pairs; a label of None keeps the template's label."""
    tbl = table_after(body, heading)
    if tbl is None:
        return
    fill_rows(tbl, [[] for _ in rows], start_row=0)
    scale = max([c for _, c in rows] + [0]) + 1
    for tr, (label, count) in zip(rows_of(tbl), rows):
        tcs = cells_of(tr)
        if label is not None:
            cell_set(tcs[0], label)
        set_bar(tcs[1], count, scale)
        cell_set(tcs[2], str(count))


def remove_paragraphs(body, substring):
    for el in children(body):
        if is_p(el) and substring in para_text(el):
            body.remove(el)


def replace_paragraphs(body, rules):
    """rules: list of (substring, new_full_text). First matching rule wins per paragraph."""
    for el in children(body):
        if not is_p(el):
            continue
        t = para_text(el)
        for sub, new in rules:
            if sub in t:
                set_para_text(el, new)
                break


def fill_box(body, label_sub, text):
    """Info box: its last cell holds the label paragraph, then the body text."""
    for tbl in tables(body):
        if label_sub not in para_text(tbl):
            continue
        tcs = tbl.findall('.//' + qn('w:tc'))
        if len(tcs) not in (1, 2):
            continue
        target = tcs[-1]
        ps = target.findall(W_P)
        if len(ps) < 2:
            return
        for extra in ps[2:]:
            target.remove(extra)
        set_para_text(ps[1], text)
        return


def fill_label_bullets(body, items, start_tokens):
    """Rebuild a run of list bullets whose first bullet starts with one of start_tokens."""
    kids = children(body)
    for i, el in enumerate(kids):
        if is_p(el) and any(para_text(el).strip().startswith(tok) for tok in start_tokens):
            bl = [el]
            j = i + 1
            while j < len(kids) and is_list_para(kids[j]):
                bl.append(kids[j])
                j += 1
            news = []
            for it in items or [TODO]:
                c = copy.deepcopy(el)
                set_para_text(c, it)
                news.append(c)
            anchor = el.getprevious()
            for b in bl:
                body.remove(b)
            for ne in reversed(news):
                anchor.addnext(ne)
            return


# ---------- vulnerability sheets (section 06) ----------

def find_fiche_blocks(body):
    """Return (blocks, anchor): each example sheet runs from its V-xx table to the spacer after
    its recommendation box. What follows the last sheet (the page break and drawing that open
    section 07) is not part of it, and the anchor is where the new sheets go."""
    kids = children(body)
    starts = [i for i, el in enumerate(kids)
              if is_tbl(el) and cell_text(cells_of(rows_of(el)[0])[0]).strip().startswith('V-')]
    if not starts:
        return [], None
    end = len(kids)
    for i in range(starts[-1] + 1, len(kids)):
        if is_p(kids[i]) and para_text(kids[i]).strip().startswith('07'):
            end = i
            break
    anchor = kids[end] if end < len(kids) else None
    bounds = starts + [end]
    blocks = []
    for k in range(len(starts)):
        blk = kids[bounds[k]:bounds[k + 1]]
        reco = next((i for i, el in enumerate(blk)
                     if is_tbl(el) and 'RECOMMANDATION' in para_text(el).upper()), len(blk) - 2)
        core = blk[:reco + 2]
        if k == len(starts) - 1 and len(blk) > len(core):
            anchor = blk[len(core)]
        blocks.append(core)
    return blocks, anchor


def set_cells(tr, values_by_index):
    tcs = cells_of(tr)
    for idx, val in values_by_index.items():
        p = tcs[idx].find(W_P) if idx < len(tcs) else None
        if p is not None:
            set_para_text(p, val)


def fill_fiche(block, v):
    """Fill one deep-copied fiche block (detached element list) and return the new element list."""
    level = level_of(v.get('niveau'))
    rows = rows_of(block[0])
    set_cells(rows[0], {0: field(v, 'id'), 1: field(v, 'titre'), 2: field(v, 'score'), 3: field(v, 'niveau')})
    set_cells(rows[2], {0: field(v, 'actif'), 1: field(v, 'cwe'), 2: field(v, 'vecteur'), 3: field(v, 'statut')})
    head = cells_of(rows[0])
    set_cell_fill(head[0], SHEET.get(level, NEUTRAL))
    set_cell_fill(head[3], SHEET.get(level, NEUTRAL))

    label_next = {'Description': field(v, 'description'), 'Impact technique et métier': field(v, 'impact')}
    out = []
    j = 0
    while j < len(block):
        el = block[j]
        if is_p(el):
            lbl = para_text(el).strip()
            if lbl in label_next and j + 1 < len(block) and is_p(block[j + 1]):
                set_para_text(block[j + 1], label_next[lbl])
                out.extend((el, block[j + 1]))
                j += 2
                continue
            if lbl == 'Preuves / Observations':
                out.append(el)
                k = j + 1
                tmpl = None
                while k < len(block) and is_p(block[k]) and para_text(block[k]).strip().startswith('■'):
                    if tmpl is None:
                        tmpl = block[k]
                    k += 1
                if tmpl is not None:
                    for pr in v.get('preuves') or [TODO]:
                        c = copy.deepcopy(tmpl)
                        set_para_text(c, '■  ' + pr)
                        out.append(c)
                j = k
                continue
        if is_tbl(el):
            tcs = el.findall('.//' + qn('w:tc'))
            if len(tcs) == 2 and 'RECOMMANDATION' in para_text(el).upper():
                ps = tcs[1].findall(W_P)
                if ps:
                    set_para_text(ps[-1], field(v, 'recommandation'))
        out.append(el)
        j += 1
    return out


def fill_fiches(body, vulns):
    blocks, anchor = find_fiche_blocks(body)
    if not blocks:
        return
    tmpl = [copy.deepcopy(e) for e in blocks[0]]
    for blk in blocks:
        for e in blk:
            body.remove(e)
    for v in vulns:
        for e in fill_fiche([copy.deepcopy(e) for e in tmpl], v):
            if anchor is not None:
                anchor.addprevious(e)
            else:
                body.append(e)


# ---------- sections 05, 07, 08 ----------

def fill_registre(body, vulns):
    rows = [[field(v, 'id'), field(v, 'titre'), field(v, 'actif'), field(v, 'score'),
             level_of(v.get('niveau')) or TODO, field(v, 'statut')] for v in vulns]
    tbl = fill_table(body, ['ID', 'VULN', 'ACTIF', 'CVSS', 'NIVEAU', 'STATUT'], rows)
    if tbl is None:
        return
    badge_cells(tbl, 4)
    for tr in rows_of(tbl)[1:]:
        tc = cells_of(tr)[5]
        r = first_run(tc)
        if r is not None:
            set_run_color(r, status_color(cell_text(tc)))


def place_matrix(body, vulns):
    by_level = {lvl: [] for lvl in LEVELS}
    for v in vulns:
        lvl = level_of(v.get('niveau'))
        if lvl in by_level:
            by_level[lvl].append(field(v, 'id'))
    for tbl in tables(body):
        if len(grid_cols(tbl)) != 6 or 'Probabilité' not in para_text(tbl):
            continue
        trs = rows_of(tbl)
        for tr in trs[1:]:
            for tc in cells_of(tr)[1:6]:
                cell_set(tc, '')
        for lvl, (ri, ci) in MATRIX.items():
            if ri < len(trs) and by_level[lvl]:
                cell_set(cells_of(trs[ri])[ci], '  '.join(by_level[lvl]))
        return


def remediation_groups(data):
    present = [lvl for lvl in LEVELS
               if any(level_of(v.get('niveau')) == lvl for v in data['vulnerabilites'])]
    lists = [data.get('remediation_p1') or [], data.get('remediation_p2') or [],
             data.get('remediation_p3') or []]
    groups = []
    for k, items in enumerate(lists):
        if k < len(present):
            level = present[k]
        else:
            level = present[-1] if present else LEVELS[k]
        groups.append((level, items))
    return groups


def horizon_of(level, decisions):
    """The deadline the summary's decision table gives this level, else the template grid's."""
    for row in decisions or []:
        if row and level_of(row[0]) == level and len(row) > 2 and row[2]:
            delay = str(row[2])
            digits = ''.join(ch if ch.isdigit() else ' ' for ch in delay).split()
            days = int(digits[0]) if digits else None
            if days is None:
                horizon = HORIZON[level][0]
            elif days <= 7:
                horizon = 'Immédiat'
            elif days <= 30:
                horizon = 'Court terme'
            elif days <= 90:
                horizon = 'Moyen terme'
            else:
                horizon = 'Long terme'
            return horizon, delay[:1].lower() + delay[1:]
    return HORIZON[level]


def fill_remediation(body, groups, decisions):
    """The template has three priority slots; each gets its level's badge, horizon and delay."""
    for k, (level, items) in enumerate(groups):
        kids = children(body)
        idx = next((i for i, el in enumerate(kids)
                    if is_p(el) and f'Priorité {k + 1} —' in para_text(el)), None)
        if idx is None:
            continue
        header = kids[idx]
        bullets = []
        j = idx + 1
        while j < len(kids) and is_list_para(kids[j]):
            bullets.append(kids[j])
            j += 1
        if not items:
            for el in [header] + bullets:
                body.remove(el)
            continue
        runs = header.findall(qn('w:r'))
        if len(runs) >= 3:
            horizon, delay = horizon_of(level, decisions)
            set_run_text(runs[0], f' {level} ')
            set_run_fill(runs[0], BADGE[level])
            set_run_text(runs[1], f'   Priorité {k + 1} — {horizon}')
            set_run_text(runs[2], f'   ·   {delay}')
        if not bullets:
            continue
        news = []
        for it in items:
            c = copy.deepcopy(bullets[0])
            set_para_text(c, it)
            news.append(c)
        for b in bullets:
            body.remove(b)
        for ne in reversed(news):
            header.addnext(ne)


def count_by_asset(vulns):
    counts = {}
    for v in vulns:
        asset = field(v, 'actif')
        counts[asset] = counts.get(asset, 0) + 1
    return sorted(counts.items(), key=lambda kv: -kv[1])


def total_phrase(data):
    phrase = data['resume'].get('total_phrase')
    if phrase:
        return phrase
    n = len(data['vulnerabilites'])
    return f'{n} constat{"s" if n > 1 else ""} au total.'


def score_of(v):
    try:
        return float(str(v.get('score')).replace(',', '.'))
    except ValueError:
        return -1.0


def fill(doc, data):
    body = doc.element.body
    m = data['meta']
    r = data['resume']
    cadre = data['cadre']
    # The template states that the register is sorted by decreasing score; the sheets follow it.
    vulns = sorted(data['vulnerabilites'], key=score_of, reverse=True)
    rk = data['risques']

    replace_in([body] + header_footer_roots(doc), meta_mapping(m))
    if m.get('date_rapport'):
        replace_in(date_roots(body), [('[JJ/MM/AAAA]', m['date_rapport'])])

    for el in children(body):
        t = para_text(el).strip() if is_p(el) else ''
        if t.startswith('[NOM DU CLIENT] a mandaté') or (m.get('client') and t.startswith(m['client'] + ' a mandaté')):
            set_para_text(el, cadre.get('contexte') or TODO)

    # Section 01: executive summary
    fill_risk_level(body, r['niveau_global'])
    fill_box(body, 'CONCLUSION PRINCIPALE', r.get('conclusion') or TODO)
    fill_figures(body, r['figures'])
    replace_paragraphs(body, [('constats au total', total_phrase(data))])
    fill_label_bullets(body, r.get('constats'), ['[Constat 1]'])
    fill_label_bullets(body, r.get('points_forts'), ['[Mesure efficace'])
    decisions = fill_table(body, ['PRIORITÉ', 'ACTION', 'ÉCHÉANCE'], r.get('decisions') or [[TODO, TODO, TODO]])
    if decisions is not None:
        badge_cells(decisions, 0)

    # Sections 02 and 04: scope and environment
    fill_label_bullets(body, cadre.get('objectifs'), ['[Identifier les vulnérabilités'])
    fill_label_bullets(body, cadre.get('hors_perimetre'), ['[Tests de déni'])
    fill_table(body, ['CIBLE', 'TYPE', 'ADRESSE'], cadre.get('perimetre_inclus') or [[TODO, '', '', '']])
    fill_table(body, ['ACTIF', 'TECHNOLOGIE', 'EXPOSITION'], data['environnement'].get('actifs') or [[TODO, '', '', '']])
    fill_table(body, ['COMPTE', 'FOURNI PAR'], [[TODO, TODO, TODO, TODO]])

    # Section 05: results
    f = r['figures']
    fill_distribution(body, 'Répartition par niveau de criticité', [
        (None, f['critiques']), (None, f['elevees']), (None, f['moyennes']),
        (None, f['faibles']), (None, f['info'])])
    fill_distribution(body, 'Répartition par périmètre', count_by_asset(vulns) or [('Aucun constat', 0)])
    remove_paragraphs(body, 'exemple fictives')
    fill_registre(body, vulns)

    # Section 06: one sheet per finding
    fill_fiches(body, vulns)

    # Section 07: risk evaluation
    place_matrix(body, vulns)
    replace_paragraphs(body, [
        ('positionnées en haut à droite', rk.get('lecture_matrice') or TODO),
        ("Le niveau de risque global de l", rk.get('residuel_1') or TODO),
        ('application prioritaire des mesures', rk.get('residuel_2') or TODO),
    ])
    fill_box(body, 'CHAÎNE D', rk.get('scenario') or TODO)
    fill_box(body, 'POINT D', rk.get('attention_direction') or TODO)
    fill_table(body, ['DOMAINE', 'IMPACT', 'VULNÉRABILITÉS'], rk.get('impacts_metier') or [[TODO, '', '']])

    # Sections 08 to 10
    fill_remediation(body, remediation_groups(data), r.get('decisions'))
    fill_table(body, ['ACTION', 'RÉF', 'RESPONSABLE'], data.get('suivi') or [[TODO, '', '', '', '', '']])
    replace_paragraphs(body, [('[Bilan en 3', data.get('conclusion') or TODO)])


def main():
    tpl, content, out = sys.argv[1], sys.argv[2], sys.argv[3]
    with open(content, encoding='utf-8') as f:
        data = json.load(f)
    doc = Document(tpl)
    fill(doc, data)
    doc.save(out)
    print('saved', out, '| vulns:', len(data['vulnerabilites']))


if __name__ == '__main__':
    main()
