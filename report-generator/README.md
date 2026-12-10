# Générateur de rapport Aptitude Services

Produit un rapport de test d'intrusion au format Word (`.docx`) conforme au modèle Aptitude Services, à partir des constats d'un flow PentAGI.

L'outil **remplit votre modèle Word** : il conserve la page de garde, le logo, les styles, les en-têtes et pieds de page, et injecte le contenu réel. Il ne dépend pas du moteur PDF de PentAGI.

## Prérequis

```powershell
python -m pip install python-docx
```

## Utilisation

```powershell
python generate_report.py template_aptitude.docx examples/content_flow3.json sortie.docx
```

- `template_aptitude.docx` — le modèle Word (fourni ici).
- `content.json` — le contenu du rapport (voir `examples/content_flow3.json`).
- `sortie.docx` — le fichier produit.

Ouvrez `sortie.docx` dans Word. Mettez à jour le sommaire (clic droit → « Mettre à jour les champs ») et complétez les champs laissés `[à compléter]`.

## Ce que l'outil remplit automatiquement

- Page de garde et bloc « Contrôle du document » (client, référence, dates, version, statut).
- Résumé exécutif : niveau de risque global (surligné), chiffres clés, conclusion principale, constats, points forts, décisions attendues.
- Cadre de la mission : contexte, objectifs, périmètre inclus, hors périmètre.
- Environnement : inventaire des actifs testés.
- Synthèse des résultats : registre des vulnérabilités.
- Section 06 : une **fiche détaillée par vulnérabilité** (clonée depuis la fiche modèle).
- Section 07 : matrice de criticité, scénario, impacts métier, risques résiduels.
- Section 08 : recommandations groupées par priorité.
- Section 09 : tableau de suivi des actions.
- Section 10 : bilan.

## Ce qui reste à compléter manuellement dans Word

Le flow PentAGI ne fournit pas ces éléments ; ils restent en `[à compléter]` :

- Historique des versions, liste de diffusion, contacts, noms des responsables.
- Schéma d'architecture (image), comptes utilisés pendant les tests.
- Dates d'échéance réelles et validation du rapport.
- Annexes A (journal d'activité), B (nettoyage), horodatages.

## Format du fichier de contenu (`content.json`)

Voir `examples/content_flow3.json` pour un exemple complet. Structure :

- `meta` — métadonnées de la mission (client, référence, dates, version, type).
- `resume` — niveau de risque, chiffres, conclusion, constats, points forts, décisions.
- `cadre` — contexte, objectifs, périmètre inclus/hors périmètre.
- `environnement.actifs` — inventaire des actifs `[nom, rôle, technologie, exposition]`.
- `vulnerabilites[]` — un objet par constat : `id, titre, score, niveau, actif, cwe, vecteur, statut, description, preuves[], impact, recommandation`.
- `risques` — matrice, scénario, impacts métier, risques résiduels.
- `remediation_p1`, `remediation_p2` — recommandations par priorité.
- `suivi` — lignes du tableau de suivi.
- `conclusion` — bilan final.

**Niveaux** : `CRITIQUE`, `ÉLEVÉE`, `MOYENNE`, `FAIBLE`. Les chiffres de `resume.figures` doivent correspondre au nombre de `vulnerabilites`.

## Produire le `content.json` pour un futur flow

Le texte brut du rapport généré par l'agent `reporter` est stocké en base. Pour un flow d'identifiant `N` :

```powershell
docker exec pgvector psql -U postgres -d pentagidb -At -c "select result from msglogs where flow_id=N and type='report' order by length(result) desc limit 1;"
```

Il faut ensuite structurer ce texte dans le format JSON ci-dessus (étape à automatiser dans un second temps, par exemple via un appel LLM qui convertit le markdown en JSON).
