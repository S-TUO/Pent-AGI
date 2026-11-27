import { describe, expect, it } from 'vitest';

import type { Findings } from './findings';

import { buildContent, formatPeriod } from './content';

const now = new Date('2026-03-05T10:00:00Z');
const build = (findings: Findings, flow = {}) => buildContent(findings, flow, { now, timeZone: 'UTC' });

describe('buildContent', { timeout: 60_000 }, () => {
    it('grades findings by level, a synonym or the CVSS score, and counts the ones it cannot grade', () => {
        const { content, dropped } = build({
            vulnerabilites: [
                { id: 'A', niveau: 'Élevée', titre: 'a' },
                { id: 'B', niveau: 'high', titre: 'b' },
                { id: 'C', niveau: 'Modéré', titre: 'c' },
                { id: 'D', score: '9.1', titre: 'd' },
                { id: 'E', score: '3,9', titre: 'e' },
                { id: 'F', niveau: 'info', titre: 'f' },
                { id: 'G', score: '0.0', titre: 'g' },
            ],
        });

        expect(content.vulnerabilites.map((v) => [v.id, v.niveau])).toEqual([
            ['D', 'CRITIQUE'],
            ['E', 'FAIBLE'],
            ['A', 'ÉLEVÉE'],
            ['B', 'ÉLEVÉE'],
            ['C', 'MOYENNE'],
        ]);
        expect(dropped).toBe(2);
    });

    it('sorts by decreasing score and numbers only the findings without an id', () => {
        const { content } = build({
            vulnerabilites: [
                { niveau: 'FAIBLE', score: '2', titre: 'low' },
                { id: 'V-01', niveau: 'MOYENNE', score: '5', titre: 'kept' },
                { niveau: 'CRITIQUE', score: '9.5', titre: 'top' },
            ],
        });

        expect(content.vulnerabilites.map((v) => [v.id, v.titre])).toEqual([
            ['V-02', 'top'],
            ['V-01', 'kept'],
            ['V-03', 'low'],
        ]);
    });

    it('derives the summary, the priorities and the follow-up from the graded findings', () => {
        const { content } = build({
            vulnerabilites: [
                { actif: 'app', id: 'V-01', niveau: 'CRITIQUE', recommandation: 'Patch', score: '9.8', titre: 'SQLi' },
                { actif: 'api', id: 'V-02', niveau: 'MOYENNE', score: '5.0', titre: 'Headers' },
                {
                    actif: 'app',
                    id: 'V-03',
                    niveau: 'MOYENNE',
                    recommandation: 'Rate-limit',
                    score: '4.1',
                    titre: 'Brute',
                },
                { actif: 'srv', id: 'V-04', niveau: 'FAIBLE', recommandation: 'Hide', score: '2.0', titre: 'Banner' },
            ],
        });

        expect(content.resume).toMatchObject({
            constats: ['SQLi (app)', 'Headers (api)', 'Brute (app)'],
            decisions: [
                ['CRITIQUE', 'Corriger les vulnérabilités de niveau CRITIQUE (V-01)', 'Sous 7 jours'],
                ['MOYENNE', 'Corriger les vulnérabilités de niveau MOYENNE (V-02, V-03)', 'Sous 90 jours'],
                ['FAIBLE', 'Corriger les vulnérabilités de niveau FAIBLE (V-04)', 'Prochain cycle de maintenance'],
            ],
            figures: { critiques: 1, elevees: 0, faibles: 1, info: 0, moyennes: 2 },
            niveau_global: 'CRITIQUE',
        });
        expect(content.remediation_p1).toEqual(['Patch (V-01)']);
        expect(content.remediation_p2).toEqual(['[à compléter] (V-02)', 'Rate-limit (V-03)']);
        expect(content.remediation_p3).toEqual(['Hide (V-04)']);
        expect(content.risques.lecture_matrice).toBe(
            'Lecture : 1 constat de niveau CRITIQUE, 2 constats de niveau MOYENNE et 1 constat de niveau FAIBLE.',
        );
        expect(content.risques.residuel_1).toBe(
            'Le niveau de risque global de l’environnement testé est évalué à CRITIQUE.',
        );
        expect(content.suivi?.[1]).toEqual([
            '[à compléter]',
            'V-02',
            '[à compléter]',
            '[à compléter]',
            '[à compléter]',
            'À faire',
        ]);
    });

    it('marks a report built from findings as an unreviewed draft and leaves unknown facts out', () => {
        const { content } = build(
            { vulnerabilites: [] },
            { createdAt: '2026-03-02T08:00:00Z', title: 'Pentest of example.org', updatedAt: '2026-03-04T17:00:00Z' },
        );

        expect(content.meta).toEqual({
            approche: undefined,
            date_rapport: '05/03/2026',
            perimetre_titre: 'Pentest of example.org',
            periode: '02–04/03/2026',
            statut: 'BROUILLON',
            type_test: undefined,
            version: '0.1',
        });
        expect(content.resume.niveau_global).toBe('FAIBLE');
        expect(content.resume.decisions).toEqual([]);
        expect(content.risques.lecture_matrice).toBe('Lecture : aucun constat.');
        expect(content.cadre).toEqual({
            contexte: undefined,
            hors_perimetre: undefined,
            objectifs: undefined,
            perimetre_inclus: undefined,
        });
        expect(content.conclusion).toBeUndefined();
    });
});

describe('formatPeriod', { timeout: 60_000 }, () => {
    it('writes a day, a span within a month, or two dates, in the given time zone', () => {
        expect(formatPeriod('2026-03-02T08:00:00Z', '2026-03-02T17:00:00Z', 'UTC')).toBe('02/03/2026');
        expect(formatPeriod('2026-03-02T22:30:00Z', '2026-03-04T08:00:00Z', 'UTC')).toBe('02–04/03/2026');
        expect(formatPeriod('2026-03-02T22:30:00Z', '2026-03-04T08:00:00Z', 'Asia/Riyadh')).toBe('03–04/03/2026');
        expect(formatPeriod('2026-02-27T10:00:00Z', '2026-03-02T10:00:00Z', 'UTC')).toBe('27/02/2026 – 02/03/2026');
    });
});
