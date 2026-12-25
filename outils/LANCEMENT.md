# Lancement sur l’adresse définitive (préparé, non activé)

État au 25 décembre 2026 :
- `leclairdufrancais.com` n’existe pas encore dans le DNS (réponse « NXDOMAIN ») : il faut confirmer son enregistrement avant tout.
- `leclairdufrancais.ma` pointe encore vers la page d’attente du bureau d’enregistrement (vérification du titulaire en cours).
- Le site en ligne est l’adresse GitHub Pages provisoire, avec code d’accès et `noindex`.

Rien dans ce document ne doit être lancé sans l’accord de REDA.

## 1. Avant de changer d’adresse
1. Choisir **une seule** adresse de référence en HTTPS, par exemple `https://leclairdufrancais.com/`. Les autres redirigent vers elle.
2. Prévenir les familles : dans « Espace Parents », **Sauvegarder les résultats**, puis **Reprendre une sauvegarde** sur la nouvelle adresse. Les résultats sont rangés par adresse : ils ne suivent pas tout seuls. Les unités téléchargées sont à reprendre aussi.
3. Vérifier que tous les tests passent (voir `LISEZ-MOI.md`).

## 2. Préparer les fichiers, sur une copie
```
python3 outils/preparer-lancement.py /chemin/copie https://leclairdufrancais.com/            # adresse changée, site encore fermé
python3 outils/preparer-lancement.py /chemin/copie https://leclairdufrancais.com/ --ouvrir   # lancement autorisé
```
Le script s’arrête si on lui donne ce dépôt sans `--ici`. Il change :

| Élément | Fichier |
|---|---|
| Adresse canonique, partage (Open Graph), données structurées de l’accueil | `index.html` |
| Les 676 pages de leçon et les 6 sommaires : canonique, partage, données structurées | `<niveau>/…/index.html` |
| Plan du site | `sitemap.xml` |
| Indexation, seulement avec `--ouvrir` | `robots.txt`, balise `robots`, code d’accès |
| Adresse des QR codes | `js/config.js` (`publicUrl`) |
| Liste hors connexion et version | `data/hors-ligne.json`, `sw.js` |

Tous les liens internes sont relatifs : le site marche à la racine (`https://exemple.org/`) et dans un sous-dossier (`https://exemple.org/eclair-du-francais/`). Le manifeste et le service worker utilisent `./` et restent limités à leur dossier.

## 3. Brancher le domaine (GitHub Pages)
1. Chez le bureau d’enregistrement : 4 enregistrements `A` pour le domaine nu, 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153, et un `CNAME` `www` vers `oussamaarjane-ship-it.github.io`. Comparer avec la [documentation GitHub](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) le jour même.
2. Dans GitHub, Settings > Pages : saisir le domaine, attendre la vérification, puis cocher **Enforce HTTPS**. Cela crée le fichier `CNAME`.
3. GitHub Pages accepte **un seul** domaine personnalisé par site. Avec les deux enregistrements ci-dessus, il renvoie `www` vers le domaine choisi.
4. **`.htaccess` ne sert à rien sur GitHub Pages** : les redirections se font ailleurs (voir 5).

## 4. Vérifier, puis ouvrir
1. Ouvrir une page, une activité, un chant et un QR d’essai sur la nouvelle adresse, depuis un vrai téléphone.
2. Mettre `confirmed: true` dans `js/config.js`, puis exporter les QR définitifs :
   `node outils/qr/exporter.js qr-definitifs`. Le script relit chaque code et s’arrête à la première erreur. Imprimer un seul QR et le scanner avant d’imprimer le reste.
3. Lancement autorisé : refaire l’étape 2 avec `--ouvrir`, publier, puis envoyer `sitemap.xml` dans Search Console.

## 5. Plus tard : renvoyer .ma vers .com
- Il faut une redirection **permanente (301)** faite par le bureau d’enregistrement ou par un service DNS, par exemple une [règle Cloudflare](https://developers.cloudflare.com/fundamentals/manage-domains/redirect-domain/), pour `leclairdufrancais.ma` **et** `www.leclairdufrancais.ma`, en HTTP et en HTTPS.
- Garder le chemin et les paramètres : `https://leclairdufrancais.ma/cp/?a=1` → `https://leclairdufrancais.com/cp/?a=1`. Une redirection qui renvoie tout vers l’accueil casse les QR.
- La partie après `#` n’est jamais envoyée au serveur : c’est le navigateur qui la recolle. La règle ne doit donc pas ajouter de `#`. **À tester dans un vrai navigateur** avec `https://leclairdufrancais.ma/?eleve=1#cp-p018`.
- Éviter les boucles : .com ne doit jamais renvoyer vers .ma. Contrôle : `curl -sIL https://leclairdufrancais.ma/cp/ | grep -i -E "^HTTP|^location"` doit montrer un seul 301, puis 200.
- Garder .ma enregistré tant que des QR imprimés l’utilisent.

## 6. Revenir en arrière
Annuler le commit de lancement (`git revert`), remettre l’ancien domaine dans Settings > Pages. Un navigateur qui a déjà reçu un 301 peut le garder longtemps : ne poser la redirection .ma → .com qu’une fois .com stable.
