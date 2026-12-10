import { format, isThisYear, isToday, type Locale } from 'date-fns';
import { enUS, fr } from 'date-fns/locale';

import i18n from '@/lib/i18n';

const PROVIDER_LABELS: Record<string, string> = {
    github: 'GitHub',
    google: 'Google',
};

export const getDateLocale = (): Locale => (i18n.language?.startsWith('fr') ? fr : enUS);

export const formatAccountProvider = (provider?: string): null | string =>
    provider ? (PROVIDER_LABELS[provider] ?? provider) : null;

export const formatName = (name?: string): string =>
    (name || '')
        .split('_')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');

export const formatDate = (date: Date) => {
    if (isToday(date)) {
        return format(date, 'HH:mm:ss');
    }

    if (isThisYear(date)) {
        return format(date, 'HH:mm, d MMM', { locale: getDateLocale() });
    }

    return format(date, 'HH:mm, d MMM yyyy', { locale: getDateLocale() });
};

export const formatTableDate = (date: Date) =>
    isThisYear(date) ? formatDate(date) : format(date, 'd MMM yyyy', { locale: getDateLocale() });

export const formatNumber = (value: number): string => new Intl.NumberFormat('en-US').format(value);

export const formatTokenCount = (count: number): string => {
    if (count >= 1_000_000_000) {
        return `${(count / 1_000_000_000).toFixed(1)}B`;
    }

    if (count >= 1_000_000) {
        return `${(count / 1_000_000).toFixed(1)}M`;
    }

    if (count >= 1_000) {
        return `${(count / 1_000).toFixed(1)}K`;
    }

    return count.toString();
};

export const formatCost = (cost: number): string => {
    if (!cost) {
        return '$0';
    }

    if (cost >= 1) {
        return `$${cost.toFixed(2)}`;
    }

    if (cost >= 0.01) {
        return `$${cost.toFixed(3)}`;
    }

    return `$${cost.toFixed(4)}`;
};

export const formatDuration = (seconds: number): string => {
    if (seconds >= 3600) {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);

        return i18n.t('shared.duration.hoursMinutes', { hours, minutes });
    }

    if (seconds >= 60) {
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = Math.floor(seconds % 60);

        return i18n.t('shared.duration.minutesSeconds', { minutes, seconds: remainingSeconds });
    }

    if (seconds >= 1) {
        return i18n.t('shared.duration.seconds', { seconds: seconds.toFixed(1) });
    }

    return i18n.t('shared.duration.milliseconds', { milliseconds: (seconds * 1000).toFixed(0) });
};
