import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { en } from './locales/en';
import { fr } from './locales/fr';

export const languages = ['en', 'fr'] as const;

export type Language = (typeof languages)[number];

const storageKey = 'language';

const isLanguage = (value: unknown): value is Language =>
    typeof value === 'string' && (languages as readonly string[]).includes(value);

export function setLanguage(language: Language) {
    try {
        localStorage.setItem(storageKey, language);
    } catch {
        // the choice still applies to this session
    }

    return i18n.changeLanguage(language);
}

// Storage can throw (private mode, blocked site data); reading it must never break the first render.
// English stays the default: the browser language is deliberately not consulted.
function detectLanguage(): Language {
    try {
        const stored = localStorage.getItem(storageKey);

        if (isLanguage(stored)) {
            return stored;
        }
    } catch {
        // fall through to the default
    }

    return 'en';
}

i18n.use(initReactI18next).init({
    fallbackLng: 'en',
    initAsync: false,
    interpolation: { escapeValue: false },
    lng: detectLanguage(),
    resources: {
        en: { translation: en },
        fr: { translation: fr },
    },
});

i18n.on('languageChanged', (language) => {
    document.documentElement.lang = language;
});

document.documentElement.lang = i18n.language;

export default i18n;
