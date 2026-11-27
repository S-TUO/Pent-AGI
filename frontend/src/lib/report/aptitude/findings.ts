import type { ReportVulnerability } from './content';

// What an agent reports in its FINDINGS block; report-generator/README.md gives agents the format.
export interface Findings {
    actifs?: string[][];
    approche?: string;
    attention_direction?: string;
    bilan?: string;
    conclusion?: string;
    constats?: string[];
    contexte?: string;
    hors_perimetre?: string[];
    impacts_metier?: string[][];
    objectifs?: string[];
    perimetre?: string[][];
    perimetre_titre?: string;
    points_forts?: string[];
    risque_residuel?: string;
    scenario?: string;
    type_test?: string;
    vulnerabilites: ReportVulnerability[];
}

const FENCE = /```[^\n`]*\r?\n([\s\S]*?)```/g;

const text = (value: unknown): string | undefined => {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return String(value);
    }

    return typeof value === 'string' ? value.trim() || undefined : undefined;
};

const textList = (value: unknown): string[] | undefined => {
    const list = Array.isArray(value) ? value.flatMap((item) => text(item) ?? []) : [];

    return list.length ? list : undefined;
};

// A row comes as an array, or as an object whose values are in column order.
const rows = (value: unknown, width: number): string[][] | undefined => {
    const list = (Array.isArray(value) ? value : []).flatMap((row: unknown) => {
        const cells = Array.isArray(row) ? row : row && typeof row === 'object' ? Object.values(row) : null;

        if (!cells) {
            return [];
        }

        const filled = Array.from({ length: width }, (_, i) => text(cells[i]) ?? '');

        return filled.some(Boolean) ? [filled] : [];
    });

    return list.length ? list : undefined;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
    !!value && typeof value === 'object' && !Array.isArray(value);

const vulnerability = (value: unknown): ReportVulnerability[] => {
    if (!isRecord(value)) {
        return [];
    }

    const v: ReportVulnerability = {
        actif: text(value.actif),
        cwe: text(value.cwe),
        description: text(value.description),
        id: text(value.id),
        impact: text(value.impact),
        niveau: text(value.niveau),
        preuves: textList(value.preuves),
        recommandation: text(value.recommandation),
        score: text(value.score),
        statut: text(value.statut),
        titre: text(value.titre),
        vecteur: text(value.vecteur),
    };

    return v.titre || v.description ? [v] : [];
};

// Agent output is untrusted: a field of the wrong type is dropped, never the whole block.
const sanitize = (value: unknown): Findings | null => {
    if (!isRecord(value) || !Array.isArray(value.vulnerabilites)) {
        return null;
    }

    return {
        actifs: rows(value.actifs, 4),
        approche: text(value.approche),
        attention_direction: text(value.attention_direction),
        bilan: text(value.bilan),
        conclusion: text(value.conclusion),
        constats: textList(value.constats),
        contexte: text(value.contexte),
        hors_perimetre: textList(value.hors_perimetre),
        impacts_metier: rows(value.impacts_metier, 3),
        objectifs: textList(value.objectifs),
        perimetre: rows(value.perimetre, 4),
        perimetre_titre: text(value.perimetre_titre),
        points_forts: textList(value.points_forts),
        risque_residuel: text(value.risque_residuel),
        scenario: text(value.scenario),
        type_test: text(value.type_test),
        vulnerabilites: value.vulnerabilites.flatMap(vulnerability),
    };
};

// Models often leave a trailing comma; that is the only repair attempted.
const parseJson = (raw: string): unknown => {
    for (const candidate of [raw, raw.replace(/,(\s*[}\]])/g, '$1')]) {
        try {
            return JSON.parse(candidate);
        } catch {
            // try the next candidate
        }
    }

    return undefined;
};

/**
 * The newest FINDINGS block: the last fenced code block, in the last text that has one, whose
 * JSON holds a `vulnerabilites` array. Texts are given oldest first.
 */
export const extractFindings = (texts: string[]): Findings | null => {
    for (const source of [...texts].reverse()) {
        for (const match of [...source.matchAll(FENCE)].reverse()) {
            const findings = sanitize(parseJson(match[1] ?? ''));

            if (findings) {
                return findings;
            }
        }
    }

    return null;
};
