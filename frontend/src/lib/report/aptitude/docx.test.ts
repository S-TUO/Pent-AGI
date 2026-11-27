import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import type { ReportContent } from './content';

import flow3Json from '../../../../../report-generator/examples/content_flow3.json?raw';
import pythonTemplate from '../../../../../report-generator/template_aptitude.docx?inline';
import allLevelsGolden from './fixtures/content-all-levels.golden.txt?raw';
import allLevelsJson from './fixtures/content-all-levels.json?raw';
import flow3Golden from './fixtures/content-flow3.golden.txt?raw';
import { fillDocx } from './index';
import templateDataUrl from './template-aptitude.docx?inline';

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

const bytesOf = (dataUrl: string) =>
    Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (char) => char.charCodeAt(0));
// A checkout with core.autocrlf rewrites the goldens with CRLF.
const lines = (text: string) => text.replaceAll('\r\n', '\n');
const template = () => bytesOf(templateDataUrl);

const isW = (el: Element, local: string) => el.namespaceURI === W_NS && el.localName === local;
const children = (el: Element) => Array.from(el.children);
const child = (el: Element | null | undefined, local: string) =>
    el ? children(el).find((c) => isW(c, local)) : undefined;
const attr = (el: Element | null | undefined, local: string, name: string) =>
    child(el, local)?.getAttributeNS(W_NS, name) ?? '';

const nearestParagraph = (el: Element) => {
    let node = el.parentElement;

    while (node && !isW(node, 'p')) {
        node = node.parentElement;
    }

    return node;
};

const paragraphLine = (p: Element) => {
    const own = (local: string) =>
        Array.from(p.getElementsByTagNameNS(W_NS, local)).filter((el) => nearestParagraph(el) === p);
    const text = own('t')
        .map((t) => t.textContent ?? '')
        .join('');
    const rPr = child(own('r')[0], 'rPr');

    return `P|${text}|${attr(rPr, 'shd', 'fill')}|${attr(rPr, 'color', 'val')}`;
};

// The line format of report-generator/dump_docx.py.
const walk = (el: Element, out: string[]) => {
    if (isW(el, 'tbl')) {
        const grid = child(el, 'tblGrid');
        out.push(`T|${(grid ? children(grid) : []).map((col) => col.getAttributeNS(W_NS, 'w') ?? '').join(',')}`);
    } else if (isW(el, 'tr')) {
        out.push('R');
    } else if (isW(el, 'tc')) {
        out.push(`C|${attr(child(el, 'tcPr'), 'shd', 'fill')}`);
    } else if (isW(el, 'p')) {
        out.push(paragraphLine(el));
    }

    children(el).forEach((c) => walk(c, out));

    if (isW(el, 'tbl')) {
        out.push('/T');
    }
};

const dump = (docx: Uint8Array): string => {
    const files = unzipSync(docx);
    const parts = Object.keys(files)
        .filter((name) => /^word\/(header|footer)\d*\.xml$/.test(name))
        .sort();
    const out: string[] = [];

    for (const name of ['word/document.xml', ...parts]) {
        out.push(`== ${name}`);
        walk(new DOMParser().parseFromString(strFromU8(files[name]!), 'application/xml').documentElement, out);
    }

    return `${out.join('\n')}\n`;
};

describe('fillDocx', { timeout: 60_000 }, () => {
    it('fills the flow 3 example exactly as generate_report.py does', () => {
        const content = JSON.parse(flow3Json) as ReportContent;

        expect(dump(fillDocx(template(), content))).toBe(lines(flow3Golden));
    });

    it('fills every level, a finding without one and missing sections exactly as generate_report.py does', () => {
        const content = JSON.parse(allLevelsJson) as ReportContent;

        expect(dump(fillDocx(template(), content))).toBe(lines(allLevelsGolden));
    });

    it('ships the template generate_report.py fills', () => {
        expect(template()).toEqual(bytesOf(pythonTemplate));
    });
});
