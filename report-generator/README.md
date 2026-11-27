# Générateur de rapport Aptitude Services

Produit un rapport de test d'intrusion au format Word (`.docx`) conforme au modèle Aptitude Services, à partir des constats d'un flow Pentest-APT.

L'outil **remplit votre modèle Word** : il conserve la page de garde, le logo, les styles, les en-têtes et pieds de page, et remplace les textes et les exemples fictifs du modèle par le contenu réel. Ce que le test ne fournit pas garde son repère du modèle (par exemple `[JJ/MM/AAAA]`) ou devient `[à compléter]` : rien n'est inventé.

Il existe sous deux formes qui produisent le même document :

- dans l'interface, le menu **Report → Télécharger le rapport Word** d'un flow ;
- en ligne de commande, `generate_report.py`, à partir d'un fichier `content.json`.

## Depuis l'interface

Le bouton ne lit **que** le bloc FINDINGS que les agents écrivent à la fin de leur rapport. Sans ce bloc, il refuse de produire le document et l'indique : un rapport client n'est jamais rempli à partir de suppositions.

Pour que les agents écrivent ce bloc, ajoutez le texte ci-dessous à la fin de la demande du flow. Le plus simple est d'en faire un modèle de flow une fois pour toutes (menu **Templates** de Pentest-APT), puis de le choisir à chaque mission.

````text
À la fin de ton rapport final, ajoute un bloc de code ```findings contenant uniquement un objet JSON valide, sans commentaire, avec ces clés :
- "perimetre_titre" : le périmètre testé, en quelques mots ;
- "type_test" : "Externe" ou "Interne" ; "approche" : "Boîte noire", "Boîte grise" ou "Boîte blanche" ;
- "contexte" : un paragraphe ; "objectifs", "hors_perimetre", "constats", "points_forts" : listes de phrases ;
- "perimetre" : lignes [cible, type, adresse ou URL, environnement] ; "actifs" : lignes [nom, rôle, technologie, exposition] ;
- "vulnerabilites" : une entrée par vulnérabilité confirmée, avec "id" (V-01, V-02…), "titre", "score" (CVSS), "niveau" (CRITIQUE, ÉLEVÉE, MOYENNE ou FAIBLE), "actif", "cwe", "vecteur", "statut", "description", "preuves" (liste), "impact", "recommandation" ;
- "scenario", "attention_direction", "risque_residuel", "conclusion", "bilan" : un paragraphe chacun ; "impacts_metier" : lignes [domaine, impact, vulnérabilités liées].
N'invente rien : omets toute clé pour laquelle tu n'as pas d'information vérifiée. Rédige les textes en français.
````

Le bouton calcule lui-même, à partir des vulnérabilités du bloc :

- les chiffres clés, les tableaux de répartition, la matrice de criticité et le niveau de risque global (celui de la vulnérabilité la plus grave) ;
- le tri du registre et des fiches par score décroissant, et les identifiants manquants ;
- les décisions attendues, les recommandations par priorité et le tableau de suivi, avec les délais de la grille du modèle (critique sous 7 jours, élevée sous 30, moyenne sous 90, faible au prochain cycle de maintenance) ;
- la période de test, à partir des dates du flow, et la date du rapport.

Une vulnérabilité sans niveau reconnu ni score CVSS est écartée, et le bouton dit combien. Le document sort en version `0.1`, au statut `BROUILLON` : il doit être relu avant d'être remis au client.

## En ligne de commande

```powershell
python -m pip install python-docx
```

```powershell
python generate_report.py template_aptitude.docx examples/content_flow3.json sortie.docx
```

- `template_aptitude.docx` — le modèle Word (fourni ici).
- `content.json` — le contenu du rapport (voir `examples/content_flow3.json`).
- `sortie.docx` — le fichier produit.

Ouvrez le `.docx` dans Word, mettez à jour le sommaire (clic droit → « Mettre à jour les champs ») et complétez les champs laissés `[à compléter]`.

### Format du fichier de contenu (`content.json`)

Voir `examples/content_flow3.json` pour un exemple complet. Structure :

- `meta` — client, référence, titre du périmètre, période, date du rapport, version, type de test, statut, approche. Une valeur absente laisse le repère du modèle.
- `resume` — niveau de risque global, chiffres (`figures`), phrase de total (`total_phrase`, sinon « N constats au total. »), conclusion, constats, points forts, décisions `[priorité, action, échéance]`.
- `cadre` — contexte, objectifs, périmètre inclus, hors périmètre.
- `environnement.actifs` — inventaire des actifs `[nom, rôle, technologie, exposition]`.
- `vulnerabilites[]` — un objet par constat : `id, titre, score, niveau, actif, cwe, vecteur, statut, description, preuves[], impact, recommandation`.
- `risques` — lecture de la matrice, scénario, impacts métier, risques résiduels, point d'attention.
- `remediation_p1`, `remediation_p2`, `remediation_p3` (facultative) — recommandations par priorité. Chaque priorité prend le niveau, dans l'ordre de gravité, des vulnérabilités présentes ; son délai est l'échéance que les décisions donnent à ce niveau, sinon celui de la grille.
- `suivi` — lignes du tableau de suivi.
- `conclusion` — bilan final.

**Niveaux** : `CRITIQUE`, `ÉLEVÉE`, `MOYENNE`, `FAIBLE`. Les chiffres de `resume.figures` doivent correspondre au nombre de `vulnerabilites`.

### Retrouver le rapport brut d'un flow

Le texte du rapport de l'agent `reporter` est stocké en base. Pour un flow d'identifiant `N` :

```powershell
docker exec pgvector psql -U postgres -d pentagidb -At -c "select result from msglogs where flow_id=N and type='report' order by length(result) desc limit 1;"
```

## Ce qui reste à compléter dans Word

Le flow ne connaît pas ces éléments ; ils gardent leur repère ou valent `[à compléter]` :

- historique des versions, liste de diffusion, contacts et responsables ;
- date de la convention d'audit, date de contre-vérification, validation du rapport ;
- schéma d'architecture, comptes utilisés pendant les tests ;
- échéances réelles et effort du tableau de suivi ;
- annexes A (journal d'activité) et B (nettoyage), horodatages.

## Garder les deux générateurs identiques

`frontend/src/lib/report/aptitude/docx.ts` est la traduction en TypeScript de `generate_report.py`, et le modèle y est copié sous `template-aptitude.docx`. Le test `docx.test.ts` vérifie que les deux modèles sont identiques et que le TypeScript produit exactement le document du Python sur deux exemples. Après une modification du script Python ou du modèle, régénérez les références puis portez le changement jusqu'à ce que le test repasse :

```powershell
python generate_report.py template_aptitude.docx examples/content_flow3.json $env:TEMP\flow3.docx
```

```powershell
python dump_docx.py $env:TEMP\flow3.docx ..\frontend\src\lib\report\aptitude\fixtures\content-flow3.golden.txt
```

```powershell
python generate_report.py template_aptitude.docx ..\frontend\src\lib\report\aptitude\fixtures\content-all-levels.json $env:TEMP\all-levels.docx
```

```powershell
python dump_docx.py $env:TEMP\all-levels.docx ..\frontend\src\lib\report\aptitude\fixtures\content-all-levels.golden.txt
```
