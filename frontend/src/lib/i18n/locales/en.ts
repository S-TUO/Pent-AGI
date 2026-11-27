export const en = {
    auth: {
        authFailed: 'Authentication failed',
        continueWithGithub: 'Continue with GitHub',
        continueWithGoogle: 'Continue with Google',
        enterEmail: 'Enter your email',
        enterPassword: 'Enter your password',
        invalidCredentials: 'Invalid login or password',
        invalidLogin: 'Invalid login',
        login: 'Login',
        loginRequired: 'Login is required',
        mustChangePassword: 'You need to change your password before continuing.',
        or: 'or',
        password: 'Password',
        passwordRequired: 'Password is required',
        signIn: 'Sign in',
        updatePassword: 'Update Password',
    },
    common: {
        language: 'Language',
        logOut: 'Log out',
        profile: 'Profile',
        settings: 'Settings',
        theme: 'Theme',
        uploadFile: 'Upload file',
    },
    report: {
        copied: 'Report copied to clipboard',
        copyFailed: 'Failed to copy report to clipboard',
        copyToClipboard: 'Copy to clipboard',
        downloadMd: 'Download MD',
        downloadPdf: 'Download PDF',
        downloadWord: 'Download Word report',
        findingsDropped_one: '{{count}} finding without a level or a score was left out of the Word report',
        findingsDropped_other: '{{count}} findings without a level or a score were left out of the Word report',
        findingsMissing:
            'No FINDINGS block in this flow: the Word report is built only from the findings the agents report (see report-generator/README.md)',
        openWebView: 'Open web view',
        title: 'Report',
        wordFailed: 'Failed to generate the Word report',
    },
};

export type Translation = typeof en;
