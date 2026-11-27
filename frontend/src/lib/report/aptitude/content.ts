import type { Findings } from './findings';

import { type Level, levelOf, LEVELS, TODO } from './docx';

export interface BuiltContent {
    content: ReportContent;
    // Findings left out because neither their level nor their score says how severe they are.
    dropped: number;
}

export interface FlowFacts {
    createdAt?: string;
    title?: string;
    updatedAt?: string;
}

// The shape of report-generator/examples/content_flow3.json, which both generators fill from.
export interface ReportContent {
    cadre: {
        contexte?: string;
        hors_perimetre?: string[];
        objectifs?: string[];
        perimetre_inclus?: string[][];
    };
    conclusion?: string;
    environnement: { actifs?: string[][] };
    meta: {
        approche?: string;
        client?: string;
        date_rapport?: string;
        perimetre_titre?: string;
        periode?: string;
        reference?: string;
        statut?: string;
        type_test?: string;
        version?: string;
    };
    remediation_p1?: string[];
    remediation_p2?: string[];
    remediation_p3?: string[];
    resume: {
        conclusion?: string;
        constats?: string[];
        decisions?: string[][];
        figures: { critiques: number; elevees: number; faibles: number; info: number; moyennes: number };
        niveau_global: string;
        points_forts?: string[];
        total_phrase?: string;
    };
    risques: {
        attention_direction?: string;
        impacts_metier?: string[][];
        lecture_matrice?: string;
        residuel_1?: string;
        residuel_2?: string;
        scenario?: string;
    };
    suivi?: string[][];
    vulnerabilites: ReportVulnerability[];
}

export interface ReportVulnerability {
    actif?: string;
    cwe?: string;
    description?: string;
    id?: string;
    impact?: string;
    niveau?: string;
    preuves?: string[];
    recommandation?: string;
    score?: number | string;
    statut?: string;
    titre?: string;
    vecteur?: string;
}

const SYNONYMS: Record<string, Level> = {
    BASSE: 'FAIBLE',
    CRITICAL: 'CRITIQUE',
    HAUTE: 'ÉLEVÉE',
    HIGH: 'ÉLEVÉE',
    LOW: 'FAIBLE',
    MEDIUM: 'MOYENNE',
    MODERATE: 'MOYENNE',
    MODÉRÉ: 'MOYENNE',
    MODEREE: 'MOYENNE',
    MODÉRÉE: 'MOYENNE',
    MOYEN: 'MOYENNE',
};

// The template's "Grille de criticité et délais de correction".
const DEADLINE: Record<Level, string> = {
    CRITIQUE: 'Sous 7 jours',
    ÉLEVÉE: 'Sous 30 jours',
    FAIBLE: 'Prochain cycle de maintenance',
    MOYENNE: 'Sous 90 jours',
};

const GLOBAL_LEVEL: Record<Level, string> = {
    CRITIQUE: 'CRITIQUE',
    ÉLEVÉE: 'ÉLEVÉ',
    FAIBLE: 'FAIBLE',
    MOYENNE: 'MODÉRÉ',
};

const parseScore = (score: unknown): null | number => {
    const text = String(score ?? '')
        .replace(/,/g, '.')
        .trim();

    return /^\d+(\.\d+)?$/.test(text) ? Number(text) : null;
};

// The level a finding states, else the one its CVSS score falls in on the template's grid.
export const severityOf = (niveau: unknown, score: unknown): Level | null => {
    const stated = levelOf(niveau);
    const level = (LEVELS as readonly string[]).includes(stated) ? (stated as Level) : SYNONYMS[stated];

    if (level) {
        return level;
    }

    const value = parseScore(score);

    if (value === null || value <= 0) {
        return null;
    }

    if (value >= 9) {
        return 'CRITIQUE';
    }

    if (value >= 7) {
        return 'ÉLEVÉE';
    }

    return value >= 4 ? 'MOYENNE' : 'FAIBLE';
};

const dateParts = (iso: string, timeZone: string) => {
    const parts = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: '2-digit', timeZone, year: 'numeric' })
        .formatToParts(new Date(iso))
        .reduce<Record<string, string>>((acc, part) => ({ ...acc, [part.type]: part.value }), {});

    return { day: parts.day!, month: parts.month!, year: parts.year! };
};

export const formatDate = (iso: string, timeZone: string): string => {
    const { day, month, year } = dateParts(iso, timeZone);

    return `${day}/${month}/${year}`;
};

// The template's [JJ–JJ/MM/AAAA]: a single day, a span within one month, or two full dates.
export const formatPeriod = (start: string, end: string, timeZone: string): string => {
    const a = dateParts(start, timeZone);
    const b = dateParts(end, timeZone);

    if (a.year === b.year && a.month === b.month) {
        return a.day === b.day ? formatDate(start, timeZone) : `${a.day}–${b.day}/${a.month}/${a.year}`;
    }

    return `${formatDate(start, timeZone)} – ${formatDate(end, timeZone)}`;
};

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;

const joinFrench = (parts: string[]) =>
    parts.length > 1 ? `${parts.slice(0, -1).join(', ')} et ${parts[parts.length - 1]}` : (parts[0] ?? '');

const label = (value: string | undefined) => value || TODO;

/**
 * Turn the findings an agent reported into the generators' content. Only facts the test
 * produced go in; counts, ordering, the global level and the deadlines follow from the
 * findings and the template's grid, and everything else stays "[à compléter]".
 */
export const buildContent = (
    findings: Findings,
    flow: FlowFacts,
    options: { now: Date; timeZone: string },
): BuiltContent => {
    let dropped = 0;
    const graded = findings.vulnerabilites.flatMap((v) => {
        const level = severityOf(v.niveau, v.score);

        if (!level) {
            dropped++;

            return [];
        }

        return [{ ...v, niveau: level }];
    });
    const sorted = graded
        .map((v, index) => ({ index, score: parseScore(v.score) ?? -1, v }))
        .sort((a, b) => b.score - a.score || a.index - b.index)
        .map(({ v }) => v);
    const taken = new Set(sorted.flatMap((v) => (v.id ? [v.id] : [])));
    let next = 1;
    const vulns = sorted.map((v) => {
        if (v.id) {
            return v;
        }

        while (taken.has(`V-${String(next).padStart(2, '0')}`)) {
            next++;
        }

        const id = `V-${String(next).padStart(2, '0')}`;
        taken.add(id);

        return { ...v, id };
    });

    const byLevel = (level: Level) => vulns.filter((v) => v.niveau === level);
    const present = LEVELS.filter((level) => byLevel(level).length);
    const counts = Object.fromEntries(LEVELS.map((level) => [level, byLevel(level).length])) as Record<Level, number>;
    const globalLevel = present[0] ? GLOBAL_LEVEL[present[0]] : 'FAIBLE';
    const fix = (v: ReportVulnerability) => `${label(v.recommandation)} (${v.id})`;
    // Three priority slots in the template: the third takes every level below the second.
    const priority = (levels: Level[]) => levels.flatMap((level) => byLevel(level).map(fix));

    return {
        content: {
            cadre: {
                contexte: findings.contexte,
                hors_perimetre: findings.hors_perimetre,
                objectifs: findings.objectifs,
                perimetre_inclus: findings.perimetre,
            },
            conclusion: findings.bilan,
            environnement: { actifs: findings.actifs },
            meta: {
                approche: findings.approche,
                date_rapport: formatDate(options.now.toISOString(), options.timeZone),
                perimetre_titre: findings.perimetre_titre || flow.title,
                periode:
                    flow.createdAt && flow.updatedAt
                        ? formatPeriod(flow.createdAt, flow.updatedAt, options.timeZone)
                        : undefined,
                // Generated straight from a flow, the report has not been reviewed yet.
                statut: 'BROUILLON',
                type_test: findings.type_test,
                version: '0.1',
            },
            remediation_p1: priority(present.slice(0, 1)),
            remediation_p2: priority(present.slice(1, 2)),
            remediation_p3: priority(present.slice(2)),
            resume: {
                conclusion: findings.conclusion,
                constats: findings.constats ?? vulns.slice(0, 3).map((v) => `${label(v.titre)} (${label(v.actif)})`),
                decisions: present.map((level) => [
                    level,
                    `Corriger les vulnérabilités de niveau ${level} (${byLevel(level)
                        .map((v) => v.id)
                        .join(', ')})`,
                    DEADLINE[level],
                ]),
                figures: {
                    critiques: counts.CRITIQUE,
                    elevees: counts['ÉLEVÉE'],
                    faibles: counts.FAIBLE,
                    info: 0,
                    moyennes: counts.MOYENNE,
                },
                niveau_global: globalLevel,
                points_forts: findings.points_forts,
            },
            risques: {
                attention_direction: findings.attention_direction,
                impacts_metier: findings.impacts_metier,
                lecture_matrice: present.length
                    ? `Lecture : ${joinFrench(present.map((level) => `${plural(counts[level], 'constat')} de niveau ${level}`))}.`
                    : 'Lecture : aucun constat.',
                residuel_1: `Le niveau de risque global de l’environnement testé est évalué à ${globalLevel}.`,
                residuel_2: findings.risque_residuel,
                scenario: findings.scenario,
            },
            suivi: vulns.map((v) => [label(v.recommandation), v.id!, TODO, TODO, TODO, 'À faire']),
            vulnerabilites: vulns,
        },
        dropped,
    };
};
