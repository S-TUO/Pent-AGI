import type { Translation } from './en';

export const fr: Translation = {
    auth: {
        authFailed: "Échec de l'authentification",
        continueWithGithub: 'Continuer avec GitHub',
        continueWithGoogle: 'Continuer avec Google',
        enterEmail: 'Saisissez votre e-mail',
        enterPassword: 'Saisissez votre mot de passe',
        invalidCredentials: 'Identifiant ou mot de passe invalide',
        invalidLogin: 'Identifiant invalide',
        login: 'Identifiant',
        loginRequired: "L'identifiant est obligatoire",
        mustChangePassword: 'Vous devez changer votre mot de passe avant de continuer.',
        or: 'ou',
        password: 'Mot de passe',
        passwordRequired: 'Le mot de passe est obligatoire',
        signIn: 'Se connecter',
        updatePassword: 'Mettre à jour le mot de passe',
    },
    common: {
        language: 'Langue',
        logOut: 'Se déconnecter',
        profile: 'Profil',
        settings: 'Paramètres',
        theme: 'Thème',
        uploadFile: 'Téléverser un fichier',
    },
    report: {
        copied: 'Rapport copié dans le presse-papiers',
        copyFailed: 'Impossible de copier le rapport dans le presse-papiers',
        copyToClipboard: 'Copier dans le presse-papiers',
        downloadMd: 'Télécharger en Markdown',
        downloadPdf: 'Télécharger en PDF',
        downloadWord: 'Télécharger le rapport Word',
        findingsDropped_one: '{{count}} constat sans niveau ni score a été écarté du rapport Word',
        findingsDropped_other: '{{count}} constats sans niveau ni score ont été écartés du rapport Word',
        findingsMissing:
            'Aucun bloc FINDINGS dans ce flow : le rapport Word n’est construit qu’à partir des constats rapportés par les agents (voir report-generator/README.md)',
        openWebView: 'Ouvrir la vue web',
        title: 'Rapport',
        wordFailed: 'Échec de la génération du rapport Word',
    },
};
