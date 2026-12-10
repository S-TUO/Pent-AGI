import type { ComponentType } from 'react';

import {
    FlowDocument,
    FlowTemplateDocument,
    KnowledgeDocumentDocument,
    SettingsProvidersDocument,
} from '@/graphql/types';
import i18n from '@/lib/i18n';

import { apolloTitle } from './apollo-title';
import { formatPromptId } from './format-prompt-id';
import { type RouteParams } from './render-title';

export interface RouteTitleHandle {
    title: TitleResolver;
}

/**
 * A `handle.title` value can be one of three forms:
 *   - `string` — fully static, known at build time.
 *   - `(params) => string` — resolved at render from URL params and the
 *     current language, so a translated title follows a language switch.
 *   - `ComponentType<{ params }>` — reactive (e.g. subscribes to Apollo
 *     cache for resource-driven titles). Must be produced by `apolloTitle()`
 *     so the marker it attaches lets `DocumentTitle` distinguish a component
 *     from a `(params) => string` resolver at runtime. A hand-rolled component
 *     function will be misdetected as a resolver and called with raw params —
 *     always route reactive titles through `apolloTitle()`.
 */
export type TitleResolver = ((params: RouteParams) => string) | ComponentType<{ params: RouteParams }> | string;

/**
 * Single source of truth for every route's document `<title>`. `app.tsx`
 * imports nothing from Apollo for title purposes — it only spreads handles
 * from this registry onto the matching <Route>.
 */
export const routeTitles = {
    account: { title: () => i18n.t('layout.routeTitles.account') },
    apiTokens: { title: () => i18n.t('layout.routeTitles.apiTokens') },
    dashboard: { title: () => i18n.t('layout.routeTitles.dashboard') },
    flow: {
        title: apolloTitle({
            document: FlowDocument,
            select: (data, { flowId }) =>
                data?.flow?.title && flowId
                    ? i18n.t('layout.routeTitles.flowNumbered', { id: flowId, title: data.flow.title })
                    : i18n.t('layout.routeTitles.flow'),
            variables: ({ flowId }) => (flowId ? { id: flowId } : null),
        }),
    },
    flowReport: { title: () => i18n.t('layout.routeTitles.flowReport') },
    flows: { title: () => i18n.t('layout.routeTitles.flows') },
    knowledge: {
        title: apolloTitle({
            document: KnowledgeDocumentDocument,
            select: (data, { knowledgeId }) =>
                knowledgeId === 'new'
                    ? i18n.t('layout.routeTitles.newKnowledge')
                    : data?.knowledgeDocument?.question || i18n.t('layout.routeTitles.knowledge'),
            variables: ({ knowledgeId }) => (!knowledgeId || knowledgeId === 'new' ? null : { id: knowledgeId }),
        }),
    },
    knowledges: { title: () => i18n.t('layout.routeTitles.knowledges') },
    login: { title: () => i18n.t('layout.routeTitles.login') },
    newFlow: { title: () => i18n.t('layout.routeTitles.newFlow') },
    oauth: { title: 'OAuth' },
    prompt: {
        title: (params: RouteParams) =>
            params.promptId ? formatPromptId(params.promptId) : i18n.t('layout.routeTitles.prompt'),
    },
    prompts: { title: () => i18n.t('layout.routeTitles.prompts') },

    provider: {
        title: apolloTitle({
            document: SettingsProvidersDocument,
            select: (data, { providerId }) => {
                if (providerId === 'new') {
                    return i18n.t('layout.routeTitles.newProvider');
                }

                const provider = data?.settingsProviders.userDefined?.find(
                    (candidate) => String(candidate.id) === providerId,
                );

                return provider?.name || i18n.t('layout.routeTitles.provider');
            },
            variables: ({ providerId }) => (providerId === 'new' ? null : {}),
        }),
    },

    providers: { title: () => i18n.t('layout.routeTitles.providers') },

    resources: { title: () => i18n.t('layout.routeTitles.resources') },

    template: {
        title: apolloTitle({
            document: FlowTemplateDocument,
            select: (data, { templateId }) =>
                templateId === 'new'
                    ? i18n.t('layout.routeTitles.newTemplate')
                    : data?.flowTemplate?.title || i18n.t('layout.routeTitles.template'),
            variables: ({ templateId }) => (!templateId || templateId === 'new' ? null : { templateId }),
        }),
    },

    templates: { title: () => i18n.t('layout.routeTitles.templates') },
} as const satisfies Record<string, RouteTitleHandle>;
