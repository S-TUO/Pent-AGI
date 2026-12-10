import type { ui as source } from '../en/ui';

export const ui: typeof source = {
    autocomplete: {
        suggestions: 'Suggestions',
    },
    breadcrumb: {
        label: "Fil d'Ariane",
        more: 'Plus',
    },
    dataTable: {
        all: 'Tout',
        clearSearch: 'Effacer la recherche',
        columns: 'Colonnes',
        emptyEntity: 'Aucun élément pour le moment ({{entityName}})',
        filterPlaceholder: 'Filtrer...',
        firstPage: 'Première page',
        lastPage: 'Dernière page',
        nextPage: 'Page suivante',
        noEntity: 'Aucun élément ({{entityName}})',
        noMatches: 'Aucune correspondance',
        noMatchesDescription:
            'Aucun élément ({{entityName}}) ne correspond à <code>{{filterValue}}</code>. Essayez une autre recherche.',
        noResults: 'Aucun résultat',
        noResultsSentence: 'Aucun résultat.',
        pageOf: 'Page {{page}} sur {{pageCount}}',
        previousPage: 'Page précédente',
        rowsPerPage: 'Lignes par page',
        searchIn: 'Rechercher dans',
        showingRange: '{{start}}–{{end}} sur {{total}}',
    },
    dialog: {
        dismiss: 'Fermer la boîte de dialogue',
    },
    fileDropZone: {
        browse: 'Parcourir les fichiers',
        description: 'ou cliquez sur le bouton pour choisir des fichiers sur votre ordinateur',
        dropHere: 'Déposez les fichiers ici',
        title: 'Glissez-déposez vos fichiers',
    },
    inputPassword: {
        hide: 'Masquer le mot de passe',
        show: 'Afficher le mot de passe',
    },
    inputSearch: {
        clear: 'Effacer la recherche',
        placeholder: 'Rechercher...',
    },
    sheet: {
        dismiss: 'Fermer le panneau',
    },
    sidebar: {
        description: 'Affiche la barre latérale mobile.',
        title: 'Barre latérale',
        toggle: 'Afficher ou masquer la barre latérale',
    },
    spinner: {
        loading: 'Chargement...',
    },
};
