import type { dashboard as source } from '../en/dashboard';

export const dashboard: typeof source = {
    analytics: {
        cost: {
            description:
                "Dépenses LLM par jour. Elles peuvent rester proches de zéro avec des moteurs locaux — c'est normal.",
            title: 'Coût dans le temps',
        },
        executions: {
            assistants_one: '{{count}} assistant',
            assistants_other: '{{count}} assistants',
            description: "Temps d'exécution et répartition des appels d'outils par flow",
            empty: 'Aucune exécution de flow sur cette période',
            flow: 'Flow #{{id}}',
            subtask: 'Sous-tâche #{{id}}',
            subtasks_one: '{{count}} sous-tâche',
            subtasks_other: '{{count}} sous-tâches',
            task: 'Tâche #{{id}}',
            tasks_one: '{{count}} tâche',
            tasks_other: '{{count}} tâches',
            title: "Détails d'exécution des flows",
        },
        flowsActivity: {
            description: 'Flows, tâches et sous-tâches créés par jour',
            title: 'Activité des flows dans le temps',
        },
        series: {
            costIn: 'Coût en entrée',
            costOut: 'Coût en sortie',
            flows: 'Flows',
            subtasks: 'Sous-tâches',
            tasks: 'Tâches',
            tokensIn: 'Tokens en entrée',
            tokensOut: 'Tokens en sortie',
            toolCalls: "Appels d'outils",
        },
        tokenUsage: {
            description: "Tokens d'entrée et de sortie traités par jour",
            title: 'Utilisation des tokens dans le temps',
        },
        toolCalls: {
            description: "Nombre d'exécutions d'outils par jour",
            title: "Appels d'outils dans le temps",
        },
    },
    loadFailed: 'Chargement impossible',
    noData: 'Aucune donnée pour cette période',
    overview: {
        agent: 'Agent',
        columns: {
            avgDuration: 'Durée moyenne',
            cacheIn: 'Cache en entrée',
            cacheOut: 'Cache en sortie',
            costIn: 'Coût en entrée',
            costOut: 'Coût en sortie',
            count: 'Nombre',
            function: 'Fonction',
            tokensIn: 'Tokens en entrée',
            tokensOut: 'Tokens en sortie',
            totalCost: 'Coût total',
            totalDuration: 'Durée totale',
            type: 'Type',
        },
        flowsBreakdown: 'Tâches : {{tasks}} · Sous-tâches : {{subtasks}} · Assistants : {{assistants}}',
        tool: 'Outil',
        toolCalls: "Appels d'outils",
        toolCallsByFunction: {
            description: "Statistiques d'exécution pour chaque fonction d'outil",
            title: "Appels d'outils par fonction",
        },
        totalCost: 'Coût total',
        totalCostDescription: 'Dépenses LLM totales, tous fournisseurs confondus',
        totalDuration: 'Durée totale : {{duration}}',
        totalFlows: 'Total des flows',
        totalTokens: 'Total des tokens',
        totalTokensDescription: 'Tokens en entrée + en sortie traités',
        usageByAgentType: {
            description: "Utilisation des tokens LLM et coûts regroupés par type d'agent",
            title: "Utilisation par type d'agent",
        },
        usageByModel: {
            description: 'Utilisation des tokens LLM et coûts regroupés par modèle',
            title: 'Utilisation par modèle',
        },
        usageByProvider: {
            description: 'Utilisation des tokens LLM et coûts regroupés par fournisseur',
            title: 'Utilisation par fournisseur',
        },
    },
    periods: {
        month: 'Mois',
        quarter: 'Trimestre',
        week: 'Semaine',
    },
    tabs: {
        analytics: 'Analyses',
        overview: "Vue d'ensemble",
    },
    title: 'Tableau de bord',
    tooltipLabel: '{{name}} :',
};
