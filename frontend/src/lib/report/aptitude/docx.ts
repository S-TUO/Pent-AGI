import type { ReportContent, ReportVulnerability } from './content';

// A line-by-line port of report-generator/generate_report.py: change both together.
// docx.test.ts holds this port to the documents the Python script produces.

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const XML_NS = 'http://www.w3.org/XML/1998/namespace';

export const TODO = '[à compléter]';

export const LEVELS = ['CRITIQUE', 'ÉLEVÉE', 'MOYENNE', 'FAIBLE'] as const;

export type Level = (typeof LEVELS)[number];

// Colours lifted from the template, so a refilled cell looks like the example it replaces.
const BADGE: Record<Level, string> = { CRITIQUE: '8B1A1A', ÉLEVÉE: 'D63A2F', FAIBLE: '2F6FB0', MOYENNE: 'E39B12' };
const SHEET: Record<Level, string> = { CRITIQUE: 'C0392B', ÉLEVÉE: 'E97132', FAIBLE: '2F6FB0', MOYENNE: 'D4A017' };
const GLOBAL: Record<string, string> = { CRITIQUE: '8B1A1A', ÉLEVÉ: 'D63A2F', FAIBLE: '2F6FB0', MODÉRÉ: 'E39B12' };
// The template's "Informative" grey, for a level it does not know rather than an example's colour.
const NEUTRAL = '7A818C';
// The template's own "Grille de criticité et délais de correction".
const HORIZON: Record<Level, [string, string]> = {
    CRITIQUE: ['Immédiat', 'sous 7 jours'],
    ÉLEVÉE: ['Court terme', 'sous 30 jours'],
    FAIBLE: ['Long terme', 'prochain cycle de maintenance'],
    MOYENNE: ['Moyen terme', 'sous 90 jours'],
};
// Criticity matrix cell [row, column]: rows are impact Critique..Faible, columns probability.
const MATRIX: Record<Level, [number, number]> = { CRITIQUE: [1, 5], ÉLEVÉE: [2, 4], FAIBLE: [4, 2], MOYENNE: [3, 3] };

// OOXML fixes the order of a property element's children; a created child goes before these.
const TCPR_AFTER_SHD = ['noWrap', 'tcMar', 'textDirection', 'tcFitText', 'vAlign', 'hideMark'];
const RPR_AFTER_COLOR = [
    'spacing',
    'w',
    'kern',
    'position',
    'sz',
    'szCs',
    'highlight',
    'u',
    'effect',
    'bdr',
    'shd',
    'fitText',
    'vertAlign',
    'rtl',
    'cs',
    'em',
    'lang',
];
const RPR_AFTER_SHD = ['fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang'];

const isLevel = (value: string): value is Level => (LEVELS as readonly string[]).includes(value);

// ---------- low-level helpers ----------

const isW = (node: Node | null | undefined, local: string): node is Element =>
    !!node && node.nodeType === 1 && (node as Element).namespaceURI === W_NS && (node as Element).localName === local;

const elementChildren = (el: Element): Element[] =>
    Array.from(el.childNodes).filter((node): node is Element => node.nodeType === 1);

const wChildren = (el: Element, local: string): Element[] => elementChildren(el).filter((child) => isW(child, local));

const wChild = (el: Element, local: string): Element | null =>
    elementChildren(el).find((child) => isW(child, local)) ?? null;

const wDescendants = (el: Element, local: string): Element[] => Array.from(el.getElementsByTagNameNS(W_NS, local));

const createW = (doc: Document, local: string): Element => doc.createElementNS(W_NS, `w:${local}`);

const getW = (el: Element, name: string): null | string => el.getAttributeNS(W_NS, name);

const setW = (el: Element, name: string, value: string) => el.setAttributeNS(W_NS, `w:${name}`, value);

const insertAfter = (ref: Element, el: Element) => ref.parentNode!.insertBefore(el, ref.nextSibling);

const remove = (el: Element) => el.parentNode?.removeChild(el);

const paraText = (el: Element): string =>
    wDescendants(el, 't')
        .map((t) => t.textContent ?? '')
        .join('');

const nearestParagraph = (el: Element): Element | null => {
    let ancestor = el.parentNode;

    while (ancestor && !isW(ancestor, 'p')) {
        ancestor = ancestor.parentNode;
    }

    return ancestor as Element | null;
};

const ownTextNodes = (p: Element): Element[] => wDescendants(p, 't').filter((t) => nearestParagraph(t) === p);

const setRunText = (r: Element, text: string) => {
    wChildren(r, 't').forEach(remove);
    const t = createW(r.ownerDocument, 't');
    t.setAttributeNS(XML_NS, 'xml:space', 'preserve');
    t.textContent = text;
    r.appendChild(t);
};

const setParaText = (p: Element, text: string) => {
    let runs = wChildren(p, 'r');

    if (!runs.length) {
        const r = createW(p.ownerDocument, 'r');
        p.appendChild(r);
        runs = [r];
    }

    runs.slice(1).forEach(remove);
    setRunText(runs[0]!, text);
};

const cellSet = (tc: Element, text: string) => {
    const paras = wChildren(tc, 'p');
    paras.slice(1).forEach(remove);

    if (paras[0]) {
        setParaText(paras[0], text);
    }
};

const ensureChild = (parent: Element, local: string, successors: string[]): Element => {
    const existing = wChild(parent, local);

    if (existing) {
        return existing;
    }

    const el = createW(parent.ownerDocument, local);

    for (const name of successors) {
        const next = wChild(parent, name);

        if (next) {
            parent.insertBefore(el, next);

            return el;
        }
    }

    parent.appendChild(el);

    return el;
};

const setShading = (shd: Element, hex: string) => {
    setW(shd, 'val', 'clear');
    setW(shd, 'color', 'auto');
    setW(shd, 'fill', hex);
};

const setCellFill = (tc: Element, hex: string) => {
    let tcPr = wChild(tc, 'tcPr');

    if (!tcPr) {
        tcPr = createW(tc.ownerDocument, 'tcPr');
        tc.insertBefore(tcPr, tc.firstChild);
    }

    setShading(ensureChild(tcPr, 'shd', TCPR_AFTER_SHD), hex);
};

const runProps = (r: Element): Element => {
    let rPr = wChild(r, 'rPr');

    if (!rPr) {
        rPr = createW(r.ownerDocument, 'rPr');
        r.insertBefore(rPr, r.firstChild);
    }

    return rPr;
};

const setRunColor = (r: Element, hex: string) => setW(ensureChild(runProps(r), 'color', RPR_AFTER_COLOR), 'val', hex);

const setRunFill = (r: Element, hex: string) => setShading(ensureChild(runProps(r), 'shd', RPR_AFTER_SHD), hex);

const firstRun = (el: Element): Element | null => wDescendants(el, 'r')[0] ?? null;

const isP = (el: Element) => isW(el, 'p');

const isTbl = (el: Element) => isW(el, 'tbl');

const tables = (body: Element) => elementChildren(body).filter(isTbl);

const rowsOf = (tbl: Element) => wChildren(tbl, 'tr');

const cellsOf = (tr: Element) => wChildren(tr, 'tc');

const gridCols = (tbl: Element): Element[] => {
    const grid = wChild(tbl, 'tblGrid');

    return grid ? wChildren(grid, 'gridCol') : [];
};

const cellText = (tc: Element) => wChildren(tc, 'p').map(paraText).join('\n');

const headerOf = (tbl: Element): string[] => {
    const [first] = rowsOf(tbl);

    return first ? cellsOf(first).map((tc) => cellText(tc).trim().toUpperCase()) : [];
};

// The template's list style id is the French 'Paragraphedeliste', so a plain 'List'
// substring test misses it; a numPr marks a list item too.
const isListPara = (el: Element): boolean => {
    if (!isP(el)) {
        return false;
    }

    const pPr = wChild(el, 'pPr');

    if (!pPr) {
        return false;
    }

    if (wChild(pPr, 'numPr')) {
        return true;
    }

    const style = (wChild(pPr, 'pStyle') && getW(wChild(pPr, 'pStyle')!, 'val'))?.toLowerCase() ?? '';

    return style.includes('list') || style.includes('deliste');
};

export const levelOf = (value: unknown): string => {
    const v = String(value ?? '')
        .trim()
        .toUpperCase();

    return ({ ELEVE: 'ÉLEVÉE', ÉLEVÉ: 'ÉLEVÉE', ELEVEE: 'ÉLEVÉE' } as Record<string, string>)[v] ?? v;
};

const globalLevelOf = (value: unknown): string => {
    const v = String(value ?? '')
        .trim()
        .toUpperCase();

    return ({ ELEVE: 'ÉLEVÉ', ELEVEE: 'ÉLEVÉ', ÉLEVÉE: 'ÉLEVÉ', MODERE: 'MODÉRÉ' } as Record<string, string>)[v] ?? v;
};

const statusColor = (value: string): string => {
    const v = value.toLowerCase();

    if (v.includes('corrig')) {
        return '2E7D4F';
    }

    return v.includes('en cours') ? 'B7791F' : '3A3F48';
};

const field = (v: ReportVulnerability, key: keyof ReportVulnerability): string => {
    const value = v[key];

    return value === undefined || value === null || value === '' ? TODO : String(value);
};

// ---------- placeholders ----------

/**
 * Replace placeholder tokens paragraph by paragraph. Text split across runs is joined,
 * replaced, written back into the first w:t and the rest blanked. A paragraph sees only its
 * own text: the cover page is one paragraph whose text boxes hold paragraphs of their own,
 * and joining those would pour the whole cover into its first box.
 */
const replaceIn = (roots: Element[], mapping: [string, string][]) => {
    for (const root of roots) {
        const paragraphs = isP(root) ? [root, ...wDescendants(root, 'p')] : wDescendants(root, 'p');

        for (const p of paragraphs) {
            const nodes = ownTextNodes(p);

            if (!nodes.length) {
                continue;
            }

            const text = nodes.map((t) => t.textContent ?? '').join('');
            let next = text;

            for (const [token, value] of mapping) {
                if (next.includes(token)) {
                    next = next.split(token).join(value);
                }
            }

            if (next !== text) {
                nodes[0]!.textContent = next;
                nodes[0]!.setAttributeNS(XML_NS, 'xml:space', 'preserve');
                nodes.slice(1).forEach((t) => {
                    t.textContent = '';
                });
            }
        }
    }
};

const metaMapping = (m: ReportContent['meta']): [string, string][] => {
    const version = (m.version ?? '').split(' ')[0] ?? '';
    const pairs: [string, string | undefined][] = [
        ['[NOM DU CLIENT]', m.client],
        ['[APT-PT-2026-001]', m.reference],
        ['[Périmètre testé]', m.perimetre_titre],
        ['[Application web · API · Infrastructure · Active Directory]', m.perimetre_titre],
        ['[Raison sociale du client]', m.client],
        ['[JJ–JJ/MM/AAAA]', m.periode],
        ['[1.0 – Finale]', m.version],
        ['[1.0]', version],
        ['[Externe / Interne]', m.type_test],
        ['[Boîte noire / grise / blanche]', m.approche],
    ];

    return [
        ...pairs.filter((pair): pair is [string, string] => !!pair[1]),
        // The template's own default status would otherwise claim FINAL.
        ['FINAL    [Brouillon / En revue / Final]', m.statut || TODO],
        ['[Brouillon / En revue / Final]', ''],
        ['    [EXEMPLE FICTIF]', ''],
        ['[EXEMPLE FICTIF]', ''],
        [' (EXEMPLE)', ''],
    ];
};

// The report date belongs on the cover and in the identification table only: the template's
// other [JJ/MM/AAAA] are version history, audit agreement, re-test and sign-off dates that
// the test does not know.
const dateRoots = (body: Element): Element[] => {
    const roots: Element[] = [];

    for (const el of elementChildren(body)) {
        if (isP(el) && paraText(el).trim().startsWith('00')) {
            break;
        }

        roots.push(el);
    }

    return [
        ...roots,
        ...tables(body)
            .filter((tbl) => paraText(tbl).includes('Date de diffusion'))
            .slice(0, 1),
    ];
};

// ---------- section fillers ----------

const fillRiskLevel = (body: Element, level: string) => {
    const want = globalLevelOf(level);

    for (const tbl of tables(body)) {
        if (!headerOf(tbl).includes('MODÉRÉ')) {
            continue;
        }

        for (const tc of cellsOf(rowsOf(tbl)[0]!)) {
            const on = cellText(tc).trim().toUpperCase() === want;
            setCellFill(tc, on ? (GLOBAL[want] ?? 'D63A2F') : 'F5F6F8');
            wDescendants(tc, 'r').forEach((r) => setRunColor(r, on ? 'FFFFFF' : '9AA0AA'));
        }

        return;
    }
};

const fillFigures = (body: Element, f: ReportContent['resume']['figures']) => {
    for (const tbl of tables(body)) {
        const head = headerOf(tbl);

        if (gridCols(tbl).length === 9 && head[0] && /\d/.test(head[0])) {
            const values = [f.critiques, f.elevees, f.moyennes, f.faibles, f.info];
            const tcs = cellsOf(rowsOf(tbl)[0]!);
            // The number's own paragraph only: the label is the cell's second paragraph.
            values.forEach((value, i) => {
                const p = wChild(tcs[i * 2]!, 'p');

                if (p) {
                    setParaText(p, String(value));
                }
            });

            return;
        }
    }
};

const fillRows = (tbl: Element, rows: string[][], startRow = 1) => {
    let trs = rowsOf(tbl);

    while (trs.length - startRow < rows.length) {
        const last = trs[trs.length - 1]!;
        insertAfter(last, last.cloneNode(true) as Element);
        trs = rowsOf(tbl);
    }

    while (trs.length - startRow > rows.length) {
        remove(trs[trs.length - 1]!);
        trs = rowsOf(tbl);
    }

    const columns = gridCols(tbl).length;

    rows.forEach((row, ri) => {
        const tcs = cellsOf(trs[startRow + ri]!);

        for (let ci = 0; ci < Math.min(columns, row.length, tcs.length); ci++) {
            cellSet(tcs[ci]!, String(row[ci]));
        }
    });
};

// Fill the first table whose header row holds every signature substring.
const fillTable = (body: Element, signature: string[], rows: string[][]): Element | null => {
    for (const tbl of tables(body)) {
        const head = headerOf(tbl);

        if (signature.every((sig) => head.some((h) => h.includes(sig)))) {
            fillRows(tbl, rows);

            return tbl;
        }
    }

    return null;
};

const badgeCells = (tbl: Element, col: number) => {
    for (const tr of rowsOf(tbl).slice(1)) {
        const tc = cellsOf(tr)[col];

        if (!tc) {
            continue;
        }

        const level = levelOf(cellText(tc));
        const r = firstRun(tc);

        if (!r) {
            continue;
        }

        if (isLevel(level)) {
            setRunText(r, ` ${level} `);
        }

        setRunFill(r, isLevel(level) ? BADGE[level] : NEUTRAL);
    }
};

// A bar is a borderless 1x2 table: the first cell's width is count / scale of the row.
const setBar = (tc: Element, count: number, scale: number) => {
    const inner = wChild(tc, 'tbl');

    if (!inner) {
        return;
    }

    const cols = gridCols(inner);
    const tcs = wDescendants(inner, 'tc');

    if (cols.length !== 2 || tcs.length !== 2) {
        return;
    }

    const total = cols.reduce((sum, col) => sum + Number.parseInt(getW(col, 'w') ?? '0', 10), 0);
    let filled = Math.floor((total * count) / scale + 0.5);

    if (filled < 1) {
        // Word cannot draw a zero-width column: keep a sliver, painted like the empty part.
        filled = 1;
        const rest = getW(wChild(wChild(tcs[1]!, 'tcPr')!, 'shd')!, 'fill') ?? '';
        setCellFill(tcs[0]!, rest);
    }

    [filled, total - filled].forEach((width, i) => {
        setW(cols[i]!, 'w', String(width));
        setW(wChild(wChild(tcs[i]!, 'tcPr')!, 'tcW')!, 'w', String(width));
    });
};

const tableAfter = (body: Element, heading: string): Element | null => {
    const kids = elementChildren(body);
    const index = kids.findIndex((el) => isP(el) && paraText(el).trim() === heading);

    if (index < 0) {
        return null;
    }

    for (const next of kids.slice(index + 1)) {
        if (isTbl(next)) {
            return next;
        }

        if (isP(next) && paraText(next).trim()) {
            return null;
        }
    }

    return null;
};

// rows: [label, count] pairs; a null label keeps the template's label.
const fillDistribution = (body: Element, heading: string, rows: [null | string, number][]) => {
    const tbl = tableAfter(body, heading);

    if (!tbl) {
        return;
    }

    fillRows(
        tbl,
        rows.map(() => []),
        0,
    );
    const scale = Math.max(0, ...rows.map(([, count]) => count)) + 1;

    rowsOf(tbl).forEach((tr, i) => {
        const row = rows[i];

        if (!row) {
            return;
        }

        const [label, count] = row;
        const tcs = cellsOf(tr);

        if (label !== null) {
            cellSet(tcs[0]!, label);
        }

        setBar(tcs[1]!, count, scale);
        cellSet(tcs[2]!, String(count));
    });
};

const removeParagraphs = (body: Element, substring: string) =>
    elementChildren(body)
        .filter((el) => isP(el) && paraText(el).includes(substring))
        .forEach(remove);

// rules: [substring, new full text]; the first matching rule wins per paragraph.
const replaceParagraphs = (body: Element, rules: [string, string][]) => {
    for (const el of elementChildren(body)) {
        if (!isP(el)) {
            continue;
        }

        const text = paraText(el);
        const rule = rules.find(([substring]) => text.includes(substring));

        if (rule) {
            setParaText(el, rule[1]);
        }
    }
};

// Info box: its last cell holds the label paragraph, then the body text.
const fillBox = (body: Element, labelSubstring: string, text: string) => {
    for (const tbl of tables(body)) {
        if (!paraText(tbl).includes(labelSubstring)) {
            continue;
        }

        const tcs = wDescendants(tbl, 'tc');

        if (tcs.length !== 1 && tcs.length !== 2) {
            continue;
        }

        const target = tcs[tcs.length - 1]!;
        const paras = wChildren(target, 'p');

        if (paras.length < 2) {
            return;
        }

        paras.slice(2).forEach(remove);
        setParaText(paras[1]!, text);

        return;
    }
};

// Rebuild a run of list bullets whose first bullet starts with one of startTokens.
const fillLabelBullets = (body: Element, items: string[] | undefined, startTokens: string[]) => {
    const kids = elementChildren(body);
    const index = kids.findIndex((el) => isP(el) && startTokens.some((token) => paraText(el).trim().startsWith(token)));

    if (index < 0) {
        return;
    }

    const first = kids[index]!;
    const bullets = [first];

    for (let j = index + 1; j < kids.length && isListPara(kids[j]!); j++) {
        bullets.push(kids[j]!);
    }

    const created = (items?.length ? items : [TODO]).map((item) => {
        const clone = first.cloneNode(true) as Element;
        setParaText(clone, item);

        return clone;
    });
    const anchor = first.previousElementSibling!;
    bullets.forEach(remove);
    [...created].reverse().forEach((el) => insertAfter(anchor, el));
};

// ---------- vulnerability sheets (section 06) ----------

/**
 * Each example sheet runs from its V-xx table to the spacer after its recommendation box.
 * What follows the last sheet (the page break and drawing that open section 07) is not part
 * of it, and the anchor is where the new sheets go.
 */
const findFicheBlocks = (body: Element): { anchor: Element | null; blocks: Element[][] } => {
    const kids = elementChildren(body);
    const starts = kids.flatMap((el, i) =>
        isTbl(el) &&
        cellText(cellsOf(rowsOf(el)[0]!)[0]!)
            .trim()
            .startsWith('V-')
            ? [i]
            : [],
    );

    if (!starts.length) {
        return { anchor: null, blocks: [] };
    }

    let end = kids.length;

    for (let i = starts[starts.length - 1]! + 1; i < kids.length; i++) {
        if (isP(kids[i]!) && paraText(kids[i]!).trim().startsWith('07')) {
            end = i;
            break;
        }
    }

    let anchor: Element | null = kids[end] ?? null;
    const bounds = [...starts, end];
    const blocks = starts.map((_, k) => {
        const block = kids.slice(bounds[k], bounds[k + 1]);
        const found = block.findIndex((el) => isTbl(el) && paraText(el).toUpperCase().includes('RECOMMANDATION'));
        const reco = found < 0 ? block.length - 2 : found;
        const core = block.slice(0, reco + 2);

        if (k === starts.length - 1 && block.length > core.length) {
            anchor = block[core.length]!;
        }

        return core;
    });

    return { anchor, blocks };
};

const setCells = (tr: Element, values: Record<number, string>) => {
    const tcs = cellsOf(tr);

    for (const [index, value] of Object.entries(values)) {
        const tc = tcs[Number(index)];
        const p = tc ? wChild(tc, 'p') : null;

        if (p) {
            setParaText(p, value);
        }
    }
};

// Fill one cloned sheet (a detached element list) and return the new element list.
const fillFiche = (block: Element[], v: ReportVulnerability): Element[] => {
    const level = levelOf(v.niveau);
    const rows = rowsOf(block[0]!);
    setCells(rows[0]!, { 0: field(v, 'id'), 1: field(v, 'titre'), 2: field(v, 'score'), 3: field(v, 'niveau') });
    setCells(rows[2]!, { 0: field(v, 'actif'), 1: field(v, 'cwe'), 2: field(v, 'vecteur'), 3: field(v, 'statut') });

    const head = cellsOf(rows[0]!);
    setCellFill(head[0]!, isLevel(level) ? SHEET[level] : NEUTRAL);
    setCellFill(head[3]!, isLevel(level) ? SHEET[level] : NEUTRAL);

    const labelNext: Record<string, string> = {
        Description: field(v, 'description'),
        'Impact technique et métier': field(v, 'impact'),
    };
    const out: Element[] = [];
    let j = 0;

    while (j < block.length) {
        const el = block[j]!;

        if (isP(el)) {
            const label = paraText(el).trim();
            const next = block[j + 1];

            if (label in labelNext && next && isP(next)) {
                setParaText(next, labelNext[label]!);
                out.push(el, next);
                j += 2;
                continue;
            }

            if (label === 'Preuves / Observations') {
                out.push(el);
                let k = j + 1;
                let template: Element | null = null;

                while (k < block.length && isP(block[k]!) && paraText(block[k]!).trim().startsWith('■')) {
                    template ??= block[k]!;
                    k++;
                }

                if (template) {
                    for (const proof of v.preuves?.length ? v.preuves : [TODO]) {
                        const clone = template.cloneNode(true) as Element;
                        setParaText(clone, `■  ${proof}`);
                        out.push(clone);
                    }
                }

                j = k;
                continue;
            }
        }

        if (isTbl(el)) {
            const tcs = wDescendants(el, 'tc');

            if (tcs.length === 2 && paraText(el).toUpperCase().includes('RECOMMANDATION')) {
                const paras = wChildren(tcs[1]!, 'p');

                if (paras.length) {
                    setParaText(paras[paras.length - 1]!, field(v, 'recommandation'));
                }
            }
        }

        out.push(el);
        j++;
    }

    return out;
};

const fillFiches = (body: Element, vulns: ReportVulnerability[]) => {
    const { anchor, blocks } = findFicheBlocks(body);

    if (!blocks.length) {
        return;
    }

    const template = blocks[0]!.map((el) => el.cloneNode(true) as Element);
    blocks.flat().forEach(remove);

    for (const v of vulns) {
        for (const el of fillFiche(
            template.map((t) => t.cloneNode(true) as Element),
            v,
        )) {
            if (anchor) {
                anchor.parentNode!.insertBefore(el, anchor);
            } else {
                body.appendChild(el);
            }
        }
    }
};

// ---------- sections 05, 07, 08 ----------

const fillRegistre = (body: Element, vulns: ReportVulnerability[]) => {
    const rows = vulns.map((v) => [
        field(v, 'id'),
        field(v, 'titre'),
        field(v, 'actif'),
        field(v, 'score'),
        levelOf(v.niveau) || TODO,
        field(v, 'statut'),
    ]);
    const tbl = fillTable(body, ['ID', 'VULN', 'ACTIF', 'CVSS', 'NIVEAU', 'STATUT'], rows);

    if (!tbl) {
        return;
    }

    badgeCells(tbl, 4);

    for (const tr of rowsOf(tbl).slice(1)) {
        const tc = cellsOf(tr)[5]!;
        const r = firstRun(tc);

        if (r) {
            setRunColor(r, statusColor(cellText(tc)));
        }
    }
};

const placeMatrix = (body: Element, vulns: ReportVulnerability[]) => {
    const byLevel: Record<Level, string[]> = { CRITIQUE: [], ÉLEVÉE: [], FAIBLE: [], MOYENNE: [] };

    for (const v of vulns) {
        const level = levelOf(v.niveau);

        if (isLevel(level)) {
            byLevel[level].push(field(v, 'id'));
        }
    }

    for (const tbl of tables(body)) {
        if (gridCols(tbl).length !== 6 || !paraText(tbl).includes('Probabilité')) {
            continue;
        }

        const trs = rowsOf(tbl);
        trs.slice(1).forEach((tr) =>
            cellsOf(tr)
                .slice(1, 6)
                .forEach((tc) => cellSet(tc, '')),
        );

        for (const level of LEVELS) {
            const [ri, ci] = MATRIX[level];

            if (ri < trs.length && byLevel[level].length) {
                cellSet(cellsOf(trs[ri]!)[ci]!, byLevel[level].join('  '));
            }
        }

        return;
    }
};

const remediationGroups = (data: ReportContent, vulns: ReportVulnerability[]): [Level, string[]][] => {
    const present = LEVELS.filter((level) => vulns.some((v) => levelOf(v.niveau) === level));
    const lists = [data.remediation_p1 ?? [], data.remediation_p2 ?? [], data.remediation_p3 ?? []];

    return lists.map((items, k) => [present[k] ?? present[present.length - 1] ?? LEVELS[k]!, items]);
};

// The deadline the summary's decision table gives this level, else the template grid's.
const horizonOf = (level: Level, decisions: string[][] | undefined): [string, string] => {
    for (const row of decisions ?? []) {
        if (row.length && levelOf(row[0]) === level && row.length > 2 && row[2]) {
            const delay = String(row[2]);
            const digits = delay.match(/\d+/);
            const days = digits ? Number.parseInt(digits[0], 10) : null;
            let horizon: string;

            if (days === null) {
                horizon = HORIZON[level][0];
            } else if (days <= 7) {
                horizon = 'Immédiat';
            } else if (days <= 30) {
                horizon = 'Court terme';
            } else if (days <= 90) {
                horizon = 'Moyen terme';
            } else {
                horizon = 'Long terme';
            }

            return [horizon, delay.slice(0, 1).toLowerCase() + delay.slice(1)];
        }
    }

    return HORIZON[level];
};

// The template has three priority slots; each gets its level's badge, horizon and delay.
const fillRemediation = (body: Element, groups: [Level, string[]][], decisions: string[][] | undefined) => {
    groups.forEach(([level, items], k) => {
        const kids = elementChildren(body);
        const index = kids.findIndex((el) => isP(el) && paraText(el).includes(`Priorité ${k + 1} —`));

        if (index < 0) {
            return;
        }

        const header = kids[index]!;
        const bullets: Element[] = [];

        for (let j = index + 1; j < kids.length && isListPara(kids[j]!); j++) {
            bullets.push(kids[j]!);
        }

        if (!items.length) {
            [header, ...bullets].forEach(remove);

            return;
        }

        const runs = wChildren(header, 'r');

        if (runs.length >= 3) {
            const [horizon, delay] = horizonOf(level, decisions);
            setRunText(runs[0]!, ` ${level} `);
            setRunFill(runs[0]!, BADGE[level]);
            setRunText(runs[1]!, `   Priorité ${k + 1} — ${horizon}`);
            setRunText(runs[2]!, `   ·   ${delay}`);
        }

        if (!bullets.length) {
            return;
        }

        const created = items.map((item) => {
            const clone = bullets[0]!.cloneNode(true) as Element;
            setParaText(clone, item);

            return clone;
        });
        bullets.forEach(remove);
        [...created].reverse().forEach((el) => insertAfter(header, el));
    });
};

const countByAsset = (vulns: ReportVulnerability[]): [string, number][] => {
    const counts = new Map<string, number>();

    for (const v of vulns) {
        const asset = field(v, 'actif');
        counts.set(asset, (counts.get(asset) ?? 0) + 1);
    }

    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
};

const totalPhrase = (data: ReportContent): string => {
    if (data.resume.total_phrase) {
        return data.resume.total_phrase;
    }

    const n = data.vulnerabilites.length;

    return `${n} constat${n > 1 ? 's' : ''} au total.`;
};

// Python's float(): a plain decimal (comma accepted), anything else sorts last.
const scoreOf = (v: ReportVulnerability): number => {
    const text = String(v.score).replace(/,/g, '.').trim();

    return /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(text) ? Number(text) : -1;
};

/**
 * Fill the template's body and its header/footer parts in place. `body` is the w:body
 * element of word/document.xml.
 */
export const fillDocument = (body: Element, headerFooterRoots: Element[], data: ReportContent) => {
    const m = data.meta;
    const r = data.resume;
    const cadre = data.cadre;
    // The template states that the register is sorted by decreasing score; the sheets follow it.
    const vulns = [...data.vulnerabilites].sort((a, b) => scoreOf(b) - scoreOf(a));
    const rk = data.risques;

    replaceIn([body, ...headerFooterRoots], metaMapping(m));

    if (m.date_rapport) {
        replaceIn(dateRoots(body), [['[JJ/MM/AAAA]', m.date_rapport]]);
    }

    for (const el of elementChildren(body)) {
        const text = isP(el) ? paraText(el).trim() : '';

        if (text.startsWith('[NOM DU CLIENT] a mandaté') || (m.client && text.startsWith(`${m.client} a mandaté`))) {
            setParaText(el, cadre.contexte || TODO);
        }
    }

    // Section 01: executive summary
    fillRiskLevel(body, r.niveau_global);
    fillBox(body, 'CONCLUSION PRINCIPALE', r.conclusion || TODO);
    fillFigures(body, r.figures);
    replaceParagraphs(body, [['constats au total', totalPhrase(data)]]);
    fillLabelBullets(body, r.constats, ['[Constat 1]']);
    fillLabelBullets(body, r.points_forts, ['[Mesure efficace']);
    const decisions = fillTable(
        body,
        ['PRIORITÉ', 'ACTION', 'ÉCHÉANCE'],
        r.decisions?.length ? r.decisions : [[TODO, TODO, TODO]],
    );

    if (decisions) {
        badgeCells(decisions, 0);
    }

    // Sections 02 and 04: scope and environment
    fillLabelBullets(body, cadre.objectifs, ['[Identifier les vulnérabilités']);
    fillLabelBullets(body, cadre.hors_perimetre, ['[Tests de déni']);
    fillTable(
        body,
        ['CIBLE', 'TYPE', 'ADRESSE'],
        cadre.perimetre_inclus?.length ? cadre.perimetre_inclus : [[TODO, '', '', '']],
    );
    fillTable(
        body,
        ['ACTIF', 'TECHNOLOGIE', 'EXPOSITION'],
        data.environnement.actifs?.length ? data.environnement.actifs : [[TODO, '', '', '']],
    );
    fillTable(body, ['COMPTE', 'FOURNI PAR'], [[TODO, TODO, TODO, TODO]]);

    // Section 05: results
    const f = r.figures;
    fillDistribution(body, 'Répartition par niveau de criticité', [
        [null, f.critiques],
        [null, f.elevees],
        [null, f.moyennes],
        [null, f.faibles],
        [null, f.info],
    ]);
    const byAsset = countByAsset(vulns);
    fillDistribution(body, 'Répartition par périmètre', byAsset.length ? byAsset : [['Aucun constat', 0]]);
    removeParagraphs(body, 'exemple fictives');
    fillRegistre(body, vulns);

    // Section 06: one sheet per finding
    fillFiches(body, vulns);

    // Section 07: risk evaluation
    placeMatrix(body, vulns);
    replaceParagraphs(body, [
        ['positionnées en haut à droite', rk.lecture_matrice || TODO],
        ['Le niveau de risque global de l', rk.residuel_1 || TODO],
        ['application prioritaire des mesures', rk.residuel_2 || TODO],
    ]);
    fillBox(body, 'CHAÎNE D', rk.scenario || TODO);
    fillBox(body, 'POINT D', rk.attention_direction || TODO);
    fillTable(
        body,
        ['DOMAINE', 'IMPACT', 'VULNÉRABILITÉS'],
        rk.impacts_metier?.length ? rk.impacts_metier : [[TODO, '', '']],
    );

    // Sections 08 to 10
    fillRemediation(body, remediationGroups(data, vulns), r.decisions);
    fillTable(body, ['ACTION', 'RÉF', 'RESPONSABLE'], data.suivi?.length ? data.suivi : [[TODO, '', '', '', '', '']]);
    replaceParagraphs(body, [['[Bilan en 3', data.conclusion || TODO]]);
};
