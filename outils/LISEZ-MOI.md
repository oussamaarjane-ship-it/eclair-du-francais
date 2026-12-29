# Outils du site

Rien ici n’est nécessaire pour faire marcher le site.

| Fichier | Rôle |
|---|---|
| `controler-lecture.py` | contrôle les textes à lire ; écrit `lecture-a-valider.csv` |
| `lecture-corrections.json` | zones relues à l’œil sur l’image |
| `pages_lecons.py` | pages de leçon, plan du site, `robots.txt` |
| `generer-offline.py` | `js/offline.js`, copie des données pour l’ouverture en `file://` |
| `generer-hors-ligne.py` | `data/hors-ligne.json` et la version de `sw.js`, **toujours en dernier** |
| `qr/exporter.js` | QR en SVG et index CSV, relus automatiquement |
| `guides.py` | guides pédagogiques : PDF allégés, couvertures, sommaire par semaine et pages du manuel citées (`data/guides.json`) |
| `code-enseignants.js` | empreinte du code de l’Espace enseignants, à mettre dans `js/config.js` |
| `chanson.py` | ajoute une chanson de maternelle (son, paroles, page) |
| `professeur-dessin.py` | les trois images du Professeur Éclair |
| `cahier/construire.py`, `cahier/cp.py` | cahier d’activités interactif (`cahier/?n=cp`) : `cp.py` = contenu et corrigé, `construire.py cp cahier.pdf --pages` = `data/cahiers/cp.json` et images ; les unités du cahier sont déclarées dans `"cahier"` de `data/levels.json` |
| `cahier/texte.py`, `cahier/lire.py`, `cahier/<niveau>-<1 ou 2>.txt` | cahiers CE1, CE2, CM1, CM2, CE6 (un cahier par niveau, `cahier/?n=ce1`, fait de deux tomes réunis par `data/cahiers/ce1.json` ; 2e tome : `#2-8`) : le `.txt` = corrigé (syntaxe en tête de `texte.py`), `texte.py ce1-1 cahier.pdf --pages` = `data/cahiers/ce1-1.json` et images. Corriger une réponse = changer le `.txt`, relancer `texte.py`, publier. Les PDF du CE2 n’ont pas de marge : leur ajouter 21 pt de chaque côté avant de lancer `lire.py` ou `texte.py` (page de 637,276 x 807,354) |
| `cahier/voix.py` | voix de synthèse du cahier (`--liste` à la fin, puis relancer `construire.py`) ; `voix.py ce1-ce6` = consignes des 8 cahiers CE1 à CE6 et mots du CE1, dans `media/ui/cahier-voix` (puis relancer `texte.py`) |
| `preparer-lancement.py`, `LANCEMENT.md` | changement d’adresse, sur une copie |

Après une modification de `data/`, `css/`, `js/`, `media/` ou `pages/` :
```
python3 outils/generer-offline.py && python3 outils/generer-hors-ligne.py
```

## Tests (Playwright, voix simulée)
```
python3 -m http.server 8766 &
node outils/tests/livre.js         # lecteur du CP
node outils/tests/lecon.js         # unités du CP, leçon du son [a], bandeau des activités
node outils/tests/classe.js        # séance témoin CP, annotations, cadrages
node outils/tests/tactile.js       # tablette, téléphone, deux pages
node outils/tests/lecture.js       # lecture guidée, micro
JSQR=/chemin/jsQR.js node outils/tests/partage.js
node outils/tests/voix.js          # dialogues enregistrés, CP à CE6
node outils/tests/oral.js          # activité orale : chaque image et chaque question lues, CP à CE6
node outils/tests/professeur.js
node outils/tests/hors-ligne.js    # lance et coupe son propre serveur
node outils/tests/chansons.js   # chansons de la maternelle
node outils/tests/voyage.js     # voyage : une photo et son auteur pour chaque mot et chaque escale
node outils/tests/parents.js
node outils/tests/code-profs.js # code de l’Espace enseignants
node outils/tests/guides.js     # guides pédagogiques : code, étagère, lecture, recherche, liens vers le manuel
node outils/tests/espaces.js   # bilan, fiches et corrigés, espace enseignants, collection
CODE=… node outils/tests/acces.js  # le code n’est écrit nulle part dans le dépôt
NIVEAU=ce1 node outils/tests/niveaux.js   # cp, ce1, ce2, cm1, cm2, ce6
NIVEAU=ce1-1 FORMAT=mobile PART=0/4 node outils/tests/cahier.js  # tous les exercices du cahier (ordi ou mobile, 4 parts en parallèle)
NIVEAU=ps node outils/tests/petits.js     # ps, ms, gs
```

## À fournir ou à valider
- `lecture-a-valider.csv` liste les passages de CP, CE1 et CE2 dont la reconnaissance automatique est douteuse. La lecture guidée les montre sans les lire à voix haute.
- L’image de la gomme (`media/cp/cp-u01-p018-gomme.webp`) est petite : elle est floue en grand écran.

## Voix des dialogues
Du CP au CE6, chaque réplique de `data/<niveau>-activities.json` a son fichier (`audio`, dans `media/<niveau>/voix/`). Sans fichier, la voix de l’appareil lit la réplique.
- Voix de synthèse faites avec Supertonic 3 (modèle sous licence OpenRAIL-M : usage commercial permis, obligation d’indiquer que la voix est artificielle). La mention « Voix de synthèse » sous le dialogue doit donc rester.
- Si le texte d’une réplique change, son fichier doit être refait.

## Activité orale : quelle réplique montre quelle image

`data/<niveau>-oral.json` : une entrée par page. `l` donne, pour chaque réplique du dialogue, les numéros des images
montrées (liste vide = la scène entière), `i` les cadres des images, `s` le cadre de la scène, `q` les cadres de questions
imprimées. Les cadres sont `[x, y, largeur, hauteur]` en fraction de la page. Si l’on ajoute ou retire une réplique dans
`data/<niveau>-activities.json`, corriger `l` : il faut une entrée par réplique (`oral.js` le vérifie).
