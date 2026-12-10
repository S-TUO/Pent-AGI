import type { shared as source } from '../en/shared';

export const shared: typeof source = {
    api: {
        confirmInput: 'Veuillez vérifier votre saisie.',
        unexpectedResponse: 'Réponse inattendue du serveur',
    },
    clipboard: {
        copied: 'Copié dans le presse-papiers',
        copyFailed: 'Impossible de copier dans le presse-papiers',
    },
    confirmationDialog: {
        defaultItemName: 'cet élément',
        defaultTitle: "Confirmer l'action",
        description: 'Voulez-vous vraiment {{verb}} <strong>{{itemName}}</strong> ({{itemType}}) ?',
        descriptionWithoutType: 'Voulez-vous vraiment {{verb}} <strong>{{itemName}}</strong> ?',
        performThisActionOn: 'effectuer cette action sur',
        title: '{{verb}} : {{itemType}}',
        titleWithoutType: '{{verb}}',
    },
    connectionStatus: {
        reconnecting: 'Mises à jour interrompues — reconnexion en cours',
    },
    detailNavigation: {
        clearSearch: 'Effacer la recherche',
        next: 'Suivant',
        noItemsMatchFilter: 'Aucun élément ne correspond au filtre actuel.',
        noItemsMatchQuery: 'Aucun élément ne correspond à « {{query}} ».',
        openList: 'Ouvrir la liste des {{title}} ({{position}})',
        previous: 'Précédent',
        searchPlaceholder: 'Rechercher…',
        showAllMatching: 'Afficher les {{title}} correspondant au filtre',
    },
    duration: {
        hoursMinutes: '{{hours}} h {{minutes}} min',
        milliseconds: '{{milliseconds}} ms',
        minutesSeconds: '{{minutes}} min {{seconds}} s',
        seconds: '{{seconds}} s',
    },
    errorState: {
        tryAgain: 'Réessayer',
    },
    fileManager: {
        bulkDeleteDescription: 'Cette action supprimera {{countLabel}}. Elle est irréversible.',
        bulkDeleteTitle: 'Supprimer {{countLabel}}',
        collapseAll: 'Tout replier',
        columnModified: 'Modifié',
        columnSize: 'Taille',
        copyPath: 'Copier le chemin',
        copyPaths: 'Copier les chemins',
        copyTo: 'Copier vers…',
        expandAll: 'Tout déplier',
        fileTree: 'Arborescence des fichiers',
        items_one: '{{count}} élément',
        items_other: '{{count}} éléments',
        modified: {
            daysAgo: 'il y a {{value}} j',
            hoursAgo: 'il y a {{value}} h',
            justNow: "à l'instant",
            minutesAgo: 'il y a {{value}} min',
            monthsAgo: 'il y a {{value}} mois',
            weeksAgo: 'il y a {{value}} sem.',
            yearsAgo_one: 'il y a {{count}} an',
            yearsAgo_other: 'il y a {{count}} ans',
        },
        moreActions: "Plus d'actions",
        moveTo: 'Déplacer vers…',
        rowActions: 'Actions de la ligne',
        saveAsResources: 'Enregistrer comme ressources',
        selectAll: 'Tout sélectionner',
        selected_one: '{{count}} sélectionné',
        selected_other: '{{count}} sélectionnés',
        selectRow: 'Sélectionner {{name}}',
        sort: {
            ascending: 'Trier par {{column}} (croissant)',
            clear: 'Annuler le tri sur {{column}}',
            columns: {
                modified: 'date de modification',
                name: 'nom',
                size: 'taille',
            },
            descending: 'Trier par {{column}} (décroissant)',
        },
    },
    flowReport: {
        noTasks: 'Aucune tâche disponible pour ce flow.',
    },
    markdown: {
        table: 'Tableau',
    },
    markdownEditor: {
        heading: {
            level: 'Titre {{level}}',
            text: 'Texte',
            textStyle: 'Style de texte',
            textStyleValue: 'Style de texte : {{style}}',
        },
        image: {
            altPlaceholder: "Décrivez l'image",
            altText: 'Texte alternatif (facultatif)',
            apply: "Appliquer l'image",
            insert: 'Insérer une image',
            invalid: 'Seules les URL http(s) ou les images matricielles en base64 sont autorisées.',
            remove: "Supprimer l'image",
            url: "URL de l'image",
        },
        link: {
            apply: 'Appliquer le lien',
            invalid: 'Seuls les liens http, https, mailto et tel sont autorisés.',
            link: 'Lien',
            openInNewTab: 'Ouvrir le lien dans un nouvel onglet',
            remove: 'Supprimer le lien',
            url: 'URL du lien',
        },
        list: {
            bullet: 'Liste à puces',
            lists: 'Listes',
            listValue: 'Liste : {{type}}',
            none: 'Aucune',
            ordered: 'Liste numérotée',
            task: 'Liste de tâches',
        },
        placeholder: 'Écrivez quelque chose…',
        table: {
            align: {
                center: 'Centre',
                left: 'Gauche',
                right: 'Droite',
            },
            alignColumn: 'Aligner la colonne',
            clearContents: 'Effacer le contenu',
            columnActions: 'Actions de la colonne',
            deleteColumn: 'Supprimer la colonne',
            deleteRow: 'Supprimer la ligne',
            deleteTable: 'Supprimer le tableau',
            headerRow: "Ligne d'en-tête",
            insertAbove: 'Insérer au-dessus',
            insertBelow: 'Insérer en dessous',
            insertColumnLeft: 'Insérer une colonne à gauche',
            insertColumnRight: 'Insérer une colonne à droite',
            insertLeft: 'Insérer à gauche',
            insertRight: 'Insérer à droite',
            insertRowAbove: 'Insérer une ligne au-dessus',
            insertRowBelow: 'Insérer une ligne en dessous',
            insertTable: 'Insérer un tableau',
            rowActions: 'Actions de la ligne',
            table: 'Tableau',
        },
        toolbar: {
            blockquote: 'Citation',
            bold: 'Gras',
            clearFormatting: 'Effacer la mise en forme',
            codeBlock: 'Bloc de code',
            formatting: 'Mise en forme',
            horizontalRule: 'Ligne horizontale',
            inlineCode: 'Code en ligne',
            italic: 'Italique',
            redo: 'Rétablir',
            strikethrough: 'Barré',
            undo: 'Annuler',
        },
        viewMode: {
            raw: 'Source brute',
            rich: 'Éditeur enrichi',
        },
    },
    overwrite: {
        descriptionMany: '{{total}} éléments existent déjà à la destination. Voulez-vous tous les remplacer ?',
        descriptionSingle:
            'Un élément nommé « {{name}} » existe déjà dans /{{destination}}. Voulez-vous le remplacer ?',
        replace: 'Remplacer',
        replaceAll: 'Tout remplacer',
        title: "Remplacer l'élément existant ?",
    },
    pageLoader: {
        loading: 'Chargement...',
    },
    routeErrorBoundary: {
        displayGlitch:
            "La page a rencontré un problème d'affichage. Un rechargement suffit généralement à le corriger.",
        newVersion:
            "Une nouvelle version vient probablement d'être déployée. Le rechargement chargera la plus récente.",
        offline:
            "Vous êtes hors ligne, cette page n'a donc pas pu se charger. Elle se rechargera dès le retour de la connexion.",
        reload: 'Recharger',
        title: 'Une erreur est survenue',
        unexpected: 'La page a rencontré une erreur inattendue. Un rechargement suffit généralement à la corriger.',
    },
    terminal: {
        clickToOpen: '{{modifier}}+clic pour ouvrir',
    },
    unsavedChanges: {
        description:
            'Cette page contient des modifications non enregistrées. Voulez-vous les enregistrer avant de la quitter ?',
        discard: 'Abandonner',
        title: 'Modifications non enregistrées',
    },
    upload: {
        fileTooLarge: 'Le fichier « {{name}} » dépasse {{max}} Mo',
        tooManyFiles: 'Trop de fichiers : {{max}} au maximum par téléversement',
        totalTooLarge: 'La taille totale du téléversement dépasse la limite de {{max}} Mo',
    },
    versionPanel: {
        allReleases: 'Toutes les versions',
        available: 'Disponible',
        build: 'build {{build}}',
        channelHint:
            "Les mises à jour sont proposées depuis le canal {{channel}}, et l'installateur récupère ses images depuis ce même canal. UPDATE_STRATEGY sur l'hôte définit ce canal.",
        checked: 'Vérifié',
        installed: 'Installée',
        lastCheckFailed: 'Échec de la dernière vérification',
        releaseNotes: 'Notes de version de {{version}}',
        states: {
            disabled: {
                detail: 'Les vérifications automatiques des mises à jour sont désactivées dans la configuration du serveur.',
                headline: 'Vérifications des mises à jour désactivées',
                tooltip: 'Les vérifications des mises à jour sont désactivées dans la configuration du serveur.',
            },
            pending: {
                detail: "La première vérification des mises à jour n'est pas encore terminée. Elle s'exécute peu après le démarrage du serveur.",
                headline: 'Recherche de mises à jour',
                tooltip: 'Recherche de mises à jour…',
            },
            unknown: {
                detail: "Le service de mise à jour n'a pas pu déterminer s'il existe une version plus récente pour ce build.",
                detailWithNewest:
                    "Le service de mise à jour n'a pas pu déterminer s'il existe une version plus récente pour ce build. La dernière version publiée est {{version}}.",
                headline: 'État des mises à jour inconnu',
                tooltip:
                    "État des mises à jour inconnu : le service de mise à jour n'a pas pu déterminer s'il existe une version plus récente.",
            },
            unreachable: {
                detail: 'Le service de mise à jour est injoignable : impossible de savoir si une version plus récente existe.',
                headline: 'État des mises à jour inconnu',
                tooltip: 'État des mises à jour inconnu : le service de mise à jour est injoignable.',
            },
            updateAvailable: {
                detail: 'Mettez à jour pour bénéficier des derniers correctifs et des nouvelles fonctionnalités.',
                headline: 'La nouvelle version {{version}} est disponible',
                tooltip:
                    "La nouvelle version {{version}} est disponible. Lancez l'outil d'installation pour mettre à jour.",
            },
            upToDate: {
                detail: '{{label}} est la version la plus récente du canal {{channel}}.',
                headline: 'PentAGI est à jour',
                tooltip: 'PentAGI {{label}} est à jour.',
            },
        },
        updateChannel: 'Canal de mise à jour : {{channel}}',
        updateInstruction:
            "Lancez l'outil d'installation sur l'hôte où PentAGI est déployé et choisissez Maintenance → Update PentAGI.",
    },
};
