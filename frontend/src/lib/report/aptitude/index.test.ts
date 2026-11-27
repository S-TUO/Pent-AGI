import type { Mock } from 'vitest';

import { strFromU8, unzipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { FlowFragmentFragment, TaskFragmentFragment } from '@/graphql/types';

import { StatusType } from '@/graphql/types';

import { collectResults, FindingsNotFoundError, generateAptitudeReport } from './index';
import templateDataUrl from './template-aptitude.docx?inline';

const template = Uint8Array.from(atob(templateDataUrl.slice(templateDataUrl.indexOf(',') + 1)), (char) =>
    char.charCodeAt(0),
);

const flow = {
    createdAt: '2026-03-02T08:00:00Z',
    id: '7',
    title: 'Pentest example.org',
    updatedAt: '2026-03-04T17:00:00Z',
} as FlowFragmentFragment;

const task = (id: string, result: string, subtasks: [string, string][] = []): TaskFragmentFragment => ({
    createdAt: '',
    flowId: '7',
    id,
    input: '',
    result,
    status: StatusType.Finished,
    subtasks: subtasks.map(([subtaskId, subtaskResult]) => ({
        createdAt: '',
        description: '',
        id: subtaskId,
        result: subtaskResult,
        status: StatusType.Finished,
        taskId: id,
        title: '',
        updatedAt: '',
    })),
    title: '',
    updatedAt: '',
});

const findingsBlock = (findings: object) => `Final report.\n\`\`\`findings\n${JSON.stringify(findings)}\n\`\`\``;

const documentXml = async (blob: Blob) =>
    strFromU8(unzipSync(new Uint8Array(await blob.arrayBuffer()))['word/document.xml']!);

describe('generateAptitudeReport', { timeout: 60_000 }, () => {
    let fetchMock: Mock;

    beforeEach(() => {
        fetchMock = vi.fn(async () => new Response(template));
        vi.stubGlobal('fetch', fetchMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('fills the template from the newest FINDINGS block and counts the findings it cannot grade', async () => {
        const report = await generateAptitudeReport(flow, [
            task('1', 'No findings here.', [
                ['11', findingsBlock({ vulnerabilites: [{ niveau: 'FAIBLE', titre: 'Brouillon de sous-tâche' }] })],
            ]),
            task(
                '2',
                findingsBlock({
                    bilan: 'Bilan final.',
                    vulnerabilites: [
                        { niveau: 'CRITIQUE', titre: 'Injection SQL réelle' },
                        { titre: 'Sans niveau ni score' },
                    ],
                }),
            ),
        ]);
        const xml = await documentXml(report.blob);

        expect(String(fetchMock.mock.calls[0]?.[0])).toMatch(/template-aptitude\.docx$/);
        expect(report.blob.type).toBe('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
        expect(report.dropped).toBe(1);
        expect(xml).toContain('Injection SQL réelle');
        expect(xml).toContain('Bilan final.');
        expect(xml).toContain('BROUILLON');
        expect(xml).not.toContain('Sans niveau ni score');
        expect(xml).not.toContain('Brouillon de sous-tâche');
    });

    it('refuses to fill the report when no result holds a FINDINGS block', async () => {
        await expect(generateAptitudeReport(flow, [task('1', 'Plain text report.')])).rejects.toBeInstanceOf(
            FindingsNotFoundError,
        );
        expect(fetchMock).not.toHaveBeenCalled();
    });
});

describe('collectResults', { timeout: 60_000 }, () => {
    it('lists results oldest first, each task after its subtasks', () => {
        expect(
            collectResults([
                task('10', 'task 10', [
                    ['102', 'subtask 102'],
                    ['101', ''],
                ]),
                task('9', 'task 9', [['90', 'subtask 90']]),
            ]),
        ).toEqual(['subtask 90', 'task 9', 'subtask 102', 'task 10']);
    });
});
