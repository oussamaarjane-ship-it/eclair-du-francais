# L’Éclair du français

Site statique (PS, MS, GS, CP, CE1, CE2, CM1, CM2, CE6). Pas de build : le contenu de ce dépôt est servi tel quel par GitHub Pages.

- `index.html` : application (routes en `#`)
- `data/` : activités et sommaires (JSON)
- `js/offline.js` : copie des données pour l’ouverture en `file://` ; à régénérer après toute modification de `data/`
- `pages/` : pages des manuels, `media/` : audio et images
- `outils/` : contrôles, tests et préparation du lancement (voir `outils/LISEZ-MOI.md`)
- `sw.js`, `data/hors-ligne.json` : usage hors connexion ; à régénérer après toute modification (`outils/generer-hors-ligne.py`)
