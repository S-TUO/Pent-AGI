import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

import type { FlowFragmentFragment, TaskFragmentFragment } from '@/graphql/types';

import { buildContent, type ReportContent } from './content';
import { fillDocument } from './docx';
import { extractFindings } from './findings';

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const DOCX_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const MAIN_PART = 'word/document.xml';

export interface AptitudeReport {
    blob: Blob;
    // Findings left out because neither their level nor their score says how severe they are.
    dropped: number;
}

export class FindingsNotFoundError extends Error {
    constructor() {
        super('No FINDINGS block in the flow results');
        this.name = 'FindingsNotFoundError';
    }
}

const parseXml = (name: string, source: string): Document => {
    const doc = new DOMParser().parseFromString(source, 'application/xml');

    if (doc.getElementsByTagName('parsererror').length) {
        throw new Error(`The template part ${name} is not well-formed XML`);
    }

    return doc;
};

// XMLSerializer drops the XML declaration, which Word expects at the head of every part.
const serializeXml = (doc: Document, source: string): string => {
    const xml = new XMLSerializer().serializeToString(doc);
    const declaration = /^<\?xml[^>]*\?>\s*/.exec(source)?.[0];

    return declaration && !xml.startsWith('<?xml') ? declaration + xml : xml;
};

// Fill the Aptitude template (the bytes of a .docx) and return the new document's bytes.
export const fillDocx = (template: Uint8Array, content: ReportContent): Uint8Array<ArrayBuffer> => {
    const files = unzipSync(template);
    const names = Object.keys(files).filter(
        (name) => name === MAIN_PART || /^word\/(header|footer)\d*\.xml$/.test(name),
    );
    const sources = new Map(names.map((name) => [name, strFromU8(files[name]!)]));
    const docs = new Map(names.map((name) => [name, parseXml(name, sources.get(name)!)]));
    const body = docs.get(MAIN_PART)?.getElementsByTagNameNS(W_NS, 'body')[0];

    if (!body) {
        throw new Error(`The template has no ${MAIN_PART} body`);
    }

    fillDocument(
        body,
        names.filter((name) => name !== MAIN_PART).map((name) => docs.get(name)!.documentElement),
        content,
    );

    for (const name of names) {
        files[name] = strToU8(serializeXml(docs.get(name)!, sources.get(name)!));
    }

    return zipSync(files, { level: 6 }).slice();
};

// Oldest first: a task's result is written after its subtasks'.
export const collectResults = (tasks: TaskFragmentFragment[]): string[] =>
    [...tasks]
        .sort((a, b) => +a.id - +b.id)
        .flatMap((task) => [
            ...[...(task.subtasks ?? [])].sort((a, b) => +a.id - +b.id).map((subtask) => subtask.result),
            task.result,
        ])
        .filter(Boolean);

/**
 * Build the client Word report of a flow from the FINDINGS block its agents wrote. Throws
 * FindingsNotFoundError when no result holds one: the report is never filled from guesses.
 */
export const generateAptitudeReport = async (
    flow: FlowFragmentFragment,
    tasks: TaskFragmentFragment[],
    now = new Date(),
): Promise<AptitudeReport> => {
    const findings = extractFindings(collectResults(tasks));

    if (!findings) {
        throw new FindingsNotFoundError();
    }

    const response = await fetch(new URL('./template-aptitude.docx', import.meta.url));

    if (!response.ok) {
        throw new Error(`The report template could not be downloaded (HTTP ${response.status})`);
    }

    const template = new Uint8Array(await response.arrayBuffer());
    const { content, dropped } = buildContent(findings, flow, {
        now,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });

    return { blob: new Blob([fillDocx(template, content)], { type: DOCX_TYPE }), dropped };
};
