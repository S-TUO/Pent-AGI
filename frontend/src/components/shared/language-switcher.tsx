import { useTranslation } from 'react-i18next';

import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { type Language, languages, setLanguage } from '@/lib/i18n';

interface LanguageSwitcherProps {
    className?: string;
}

export function LanguageSwitcher({ className }: LanguageSwitcherProps) {
    const { i18n, t } = useTranslation();
    const current = languages.find((language) => i18n.language.startsWith(language)) ?? 'en';

    return (
        <Tabs
            className={className}
            onValueChange={(value) => void setLanguage(value as Language)}
            value={current}
        >
            <TabsList
                aria-label={t('common.language')}
                className="dark:bg-background h-7 p-0.5"
            >
                {languages.map((language) => (
                    <TabsTrigger
                        className="dark:data-[state=active]:bg-card h-6 px-2 text-xs uppercase"
                        key={language}
                        value={language}
                    >
                        {language}
                    </TabsTrigger>
                ))}
            </TabsList>
        </Tabs>
    );
}
