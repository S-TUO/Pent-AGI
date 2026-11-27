import { describe, expect, it } from 'vitest';

import { extractFindings } from './findings';

const fence = (info: string, body: string) => `\`\`\`${info}\n${body}\n\`\`\``;

describe('extractFindings', { timeout: 60_000 }, () => {
    it('returns the last block of the newest text that has one', () => {
        const texts = [
            fence('findings', '{"vulnerabilites": [{"titre": "old"}]}'),
            `Report\n${fence('findings', '{"vulnerabilites": [{"titre": "first"}]}')}\nmore\n${fence('findings', '{"vulnerabilites": [{"titre": "last"}]}')}`,
            'A later text without any block.',
        ];

        expect(extractFindings(texts)?.vulnerabilites.map((v) => v.titre)).toEqual(['last']);
    });

    it('accepts any fenced block whose JSON holds a vulnerabilites array', () => {
        expect(extractFindings([fence('json', '{"bilan": "ok", "vulnerabilites": []}')])).toMatchObject({
            bilan: 'ok',
            vulnerabilites: [],
        });
    });

    it('repairs a trailing comma', () => {
        expect(extractFindings([fence('findings', '{"vulnerabilites": [{"titre": "a",},],}')])?.vulnerabilites).toEqual(
            [expect.objectContaining({ titre: 'a' })],
        );
    });

    it('returns null when no block is JSON with a vulnerabilites array', () => {
        expect(
            extractFindings([
                fence('findings', 'not json'),
                fence('json', '{"vulnerabilities": []}'),
                fence('json', '[1, 2]'),
                '{"vulnerabilites": []}',
            ]),
        ).toBeNull();
    });

    it('drops fields of the wrong type and keeps the rest', () => {
        const findings = extractFindings([
            fence(
                'findings',
                JSON.stringify({
                    actifs: [{ nom: 'www', role: 'site' }, 'junk', ['api', 'REST', 'Go', 'Internet', 'extra']],
                    bilan: 42,
                    constats: 'not a list',
                    points_forts: ['TLS 1.3', 7, '', null],
                    vulnerabilites: [
                        { niveau: 'MOYENNE', preuves: ['p1', 3, {}], score: 5.3, titre: '  Missing header  ' },
                        { niveau: 'FAIBLE' },
                        'junk',
                    ],
                }),
            ),
        ]);

        expect(findings).toMatchObject({
            actifs: [
                ['www', 'site', '', ''],
                ['api', 'REST', 'Go', 'Internet'],
            ],
            bilan: '42',
            points_forts: ['TLS 1.3', '7'],
            vulnerabilites: [{ niveau: 'MOYENNE', preuves: ['p1', '3'], score: '5.3', titre: 'Missing header' }],
        });
        expect(findings?.constats).toBeUndefined();
    });
});
