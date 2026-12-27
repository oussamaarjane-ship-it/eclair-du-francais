"""Cahier d'activités CP : contenu et corrigé, page par page (la géométrie est relevée dans le PDF par construire.py).
Réponses : + ou * = juste ; ? = les deux réponses sont acceptées ; « tâche:01 » = une case par syllabe ; / = ligne suivante ; _ = espace dans un mot.
Les corrigés viennent du manuel CP quand la question porte sur le texte, sinon des images. """
def F(*s, **k): return dict(t='faces', s=s, **k)                       # phrase, 1 vrai / 0 faux / 2 les deux
def L(a, b): return dict(t='relie', a=a.split(), b=b.split())          # images en haut, mots en bas
def S(a, b, **k): return dict(t='cols', a=a, b=b, **k)                 # a : [(nom, [bons numéros de b])]
def C(son, comme, ticks, syl, see, vois, **k): return [dict(t='coche', son=son, comme=comme, w=ticks.split(), **k), dict(t='syl', son=son, comme=comme, w=syl.split(), **k), dict(t='mots', vois=vois, w=see)]
def V(*q, **k): return dict(t='ecrire', q=q, **k)
def M(titre, **k): return dict(t='projet', titre=titre, **k)
CONT = 'J’entoure les mots qui contiennent '
P = {}
P[6] = [M('les règles de ma classe en images')]
P[7] = [M('les règles de ma classe en images', lignes=1)]
P[8] = [F(('Mila est à l’école.', 1), ('Imam est à la pharmacie.', 0), inline=1),
        L('Mila lilas Imam', 'lilas Imam Mila'),
        S([('Imam', [2])], ['Imam a un ballon.', 'Imam a un cartable.'], img=1)]
P[9] = C('a', 'papa', 'cartable+ papillon+ école chocolat+ banc banane+', 'Imam:01 Mila:01 ananas:11? lavabo:110',
         'A* e d la* le Pe / Mardi* ananas* poule da* a*', 'a')
P[10] = [F(('Mila a un cartable rose.', 1), ('Imam a un cartable rose.', 0), ('Mila est à la pharmacie.', 0), ('Imam est à l’école.', 1), inline=1, colonnes=2),
         S([('Imam a une', [2]), ('Mila a un', [1])], ['crayon', 'gomme'], texte=1, img=1),
         S([('Mila', [1])], ['Mila a un cartable rose.', 'Mila a un cartable bleu.'], img=1)]
P[11] = C('m', 'mamie', 'Imam+ pomme+ tomate+ nœud brosse gomme+', 'Mila:10 lama:01 moto:10 dromadaire:010',
          'M* m* n N maman* / Mila* pomme* m* N M*', 'm')
P[12] = [F(('Mamy a une amie.', 1), ('Mamy a un ammi.', 0)), L('Imam ammi Mila lilas', 'Imam ammi lilas Mila'),
         S([('Mia et Mila', [1])], ['Mia est l’amie de Mila.', 'Mila a un ammi.'])]
P[13] = C('i', 'ammi', 'rideau+ domino+ épée hibou+ bureau stylo+', 'cerises:01 citron:10 cheminée:010 ordinateur:0100',
          'U I* i* la y h tu / ballon Ali* I* L Li*', 'i')
P[14] = [F(('Mila a un lilas.', 1), ('Mila a un ammi.', 0)), L('Mila lit lilas', 'lilas lit Mila'),
         S([('Imam et Mila', [2])], ['Voici Mila.', 'Voici Mila et Imam.'])]
P[15] = C('l', 'lilas', 'lunettes+ livre+ nid bananes ballons+ ordinateur', 'lunettes:10 ballons:01 parasol:001 calculatrice:1010',
          'lune* L* lili* balle* f / tu_li* l* L* Lit* I i baleine*', 'l')
P[16] = [dict(t='tableau', mode='colorie', l='a m i l', w=['cartable:1,0,0,1', 'lama:1,1,0,1', 'lit:0,0,1,1', 'tomate:1,1,0,0']),
         dict(t='tableau', mode='coche', l='a m i l', w=['ammi:10,01,01,00', 'lilas:01,00,10,11', 'matelas:101,100,000,001', 'lama:11,01,00,10']),
         dict(t='mots', c='J’entoure : a, m, i, l.', w='M* a* e m* n N l* N / N a* i* c I* L* A* M* d i* l* a* o m* n')]
P[17] = [dict(t='mots', c=CONT + 'a, l, i ou m.', w='rire* vélo* guêpe pile* / moto* dame* riche* pomme* / vitre* PUMA* papa* dune gomme*'),
         dict(t='lettres', w=['Imam:m0 i? a I o0 m', 'Mila:M o0 i l a e0', 'avec:a e v n0 u0 c', 'lit:i m0 l u0 v0 t', 'ammi:m a u0 n0 m i', 'voici:i v i o n0 c']),
         dict(t='grille', w='VOICI AMAL AMI MILA LILAS LIT AVEC IMAM', g='IMAMVAPM LILASRSF NAMILITK ANAVECLA MILAAMAL LVOICIAN')]
P[18] = [F(('Imam lit.', 1), ('Imam est sous le lit.', 0), ('Mila lit.', 0)), L('Mila Lulu', 'Lulu Mila'),
         S([('Mila et Lulu', [1])], ['C’est Lulu l’amie de Mila.', 'C’est Amal l’amie de Mila.'])]
P[19] = C('u', 'Lulu', 'bureau+ école souris voiture+ chemise pile', 'confiture:010 tulipe:10 tortue:01 parachute:001',
          'U* ma U* lune* plume* LUNE* V n N / banane table Mu* u* le ma nu*', 'u', api='Y')
P[20] = [F(('Mila plie le pull de papa.', 1), ('Le pull est sur le lit.', 1), ('Mila plie le pull de Lulu.', 0)),
         L('papa pull plume plat pile', 'plume papa pile pull plat'),
         S([('Mila', [2, 1])], ['Le pull est sur le lit.', 'Mila plie le pull.', 'Le plat est sur le lit.'])]
P[21] = C('p', 'papa', 'pomme+ pull+ ballon bébé pompier+ pile+', 'papa:11 épaules:01 pirate:10 papillon:110',
          'D d balle P* ba pilote* P* pile* t / p* pa* P* pi* PAPILLON* de', 'p')
P[22] = [dict(t='tableau', mode='colorie', l='u p a m', w=['plume:1,1,0,1', 'âne:0,0,1,0', 'pomme:0,1,0,1', 'ammi:0,0,1,1']),
         dict(t='tableau', mode='coche', l='u p a m', w=['parachute:001,100,110,000', 'pull:1?,1?,00,00', 'ammi:00,00,10,01', 'souris:00,00,00,00']),
         dict(t='mots', c='J’entoure : a, m, i, l, u, p.', w='M* a* P* e m* n N l* p* N N a* / i* u* c I* L* A* M* U* d i* l* a* o m* n')]
P[23] = [dict(t='mots', c=CONT + 'a, l, i, m, u ou p.', w='pomme* anneau* forêt ordinateur* / pull* verre plume* pot* PUMA* mule* / navet* lavabo* porte* crevette'),
         dict(t='lire'),
         dict(t='grille', w='VOILA PLUME SUR LIT SOUS MULE PUMA', g='ALSOVAPM LUUMULEE SURLSOUS AEAVOILA LPLUMELN LITIPUMA')]
P[24] = [M('l’arbre de ma petite famille')]
P[25] = [M('l’arbre de ma petite famille', lignes=1)]
P[26] = [F(('Mila est avec Paul.', 1), ('Paul a un pot.', 0), ('Mila a un polo.', 0), ('Mila a un pot.', 1)),
         L('polo pomme pot Paul', 'pot Paul pomme polo'),
         S([('le lilas', [2])], ['Le pot est sur le lit.', 'Le lilas est dans le pot.', 'Le lilas est sous le lit.'])]
P[27] = C('o', 'pomme', 'rideau+ bureau+ stylo+ bateau+ téléphone+ fenêtre', 'moto:11 tomate:10 chocolat:110 ordinateur:1000',
          'O* BALLE o* domino* porte* no* / malade peu p Eau do* moto*', 'o', api='ɔ')
P[28] = [F(('La lapine est dans le nid.', 0), ('La lapine est près du nid.', 1), ('Les plumes sont dans le nid.', 1), ('Les plumes sont dans le pot.', 0)),
         L('animaux lapine nid nappe', 'nappe nid animaux lapine'),
         S([('le nid', [3])], ['La plume est dans le plat.', 'La pomme est dans le nid.', 'La plume est dans le nid.', 'La mule est près du nid.'])]
P[29] = C('n', 'nid', 'cheminée+ domino+ plume moto mécanicien+ gomme', 'bonnet:01 domino:001 lunettes:01 cheminée:001',
          'M ou m n* Imam plume N* Mila / pomme animal* puma une* m N* M', 'n')
P[30] = [F(('Imam a mal au nez.', 1), ('Mila a mal au nez.', 0), ('Imam lit.', 0)), L('minet allée nez épée', 'allée minet épée nez'),
         S([('Paul', [1]), ('le mécanicien', [])], ['Paul a une épée.'])]
P[31] = C('é', 'épée', 'école+ bébé+ lilas domino mécanicien+ dé+', 'café:01 cinéma:010 épée:11 téléphone:110',
          'E père Lina mémé* légume* / è E péné* I ê éléphant* lé*', 'é', api='e')
P[32] = [F(('Nathalie a une omelette.', 1), ('Nathalie a des pâtes aux tomates.', 0), ('Tati a une omelette.', 0), ('Téo a des pâtes aux tomates.', 1)),
         L('patates télé tomates tapis', 'tomates patates tapis télé'),
         S([('Nathalie', [1])], ['Nathalie a une omelette.', 'Mila a une omelette.'])]
P[33] = C('t', 'tomate', 'moto+ téléphone+ télé+ tableau+ voiture+ matelas+', 'tapis:10 autobus:010 tomate:11 moto:01',
          'T* f tapis* t* F pilote* t* mouton* ti* f T* / d feu fe T* TABLE* TO* ballon t*', 't')
P[34] = [dict(t='tableau', mode='colorie', l='t o n é', w=['tomate:1,1,0,0', 'natte:1,0,1,0', 'épée:0,0,0,1', 'pelote:1,1,0,0']),
         dict(t='tableau', mode='coche', l='t o n é', w=['bateau:01,01,00,00', 'téléphone:100,001,001,110', 'tortue:11,10,00,00', 'cinéma:000,000,010,010']),
         dict(t='mots', c='J’entoure : o, n, é, t.', w='t* e E U tomate* P F télé* A U / u nez* n* b minet* y r a i l pelote*')]
P[35] = [dict(t='mots', c=CONT + 'o, n, t ou é.', w='tapis* épi* Mélanine* papa te* tomate* / tôt* domino* ni* mari sacoche* pelote*'),
         dict(t='lettres', w=['tomate:t e a t o m', 'nattes:t n s t a e', 'patate:a t p t a e', 'épée:é é p e v0 t0', 'cinéma:m c i n é a', 'moto:o m i0 o t c0']),
         dict(t='grille', w='avec Nathalie moto aux pelote Paul sont', g='Nathalie aPaulsot vsmotoTo eoAVECLl sontAuxe peloteAp')]
P[36] = [F(('Imam est au lit.', 1), ('Imam a mal au nez.', 1), ('Mila est au lit.', 0)), L('pelote pneu nœud matelas', 'matelas nœud pelote pneu'),
         S([('Nathalie', [1])], ['Nathalie a une pelote.', 'Nathalie a une plume.'])]
P[37] = C('e', 'pneu', 'chemise+ vache matelas+ pelote+ foulard biberon+', 'pelote:10 cerises:10 cheval:10 matelas:010',
          'E* Mila pelote* e* te* petit* a f / E* F fepa* Mo e* MATELAS* lé o', 'e', api='Ø')
P[38] = [F(('Imam est au lit.', 0), ('Imam n’est plus au lit.', 1), ('Imam n’a plus mal au nez.', 1)), L('rat terre rue râteau', 'rue râteau terre rat'),
         S([('l’école', [2])], ['Papa ira avec Imam à l’école.', 'Mila ira avec Imam à l’école.', 'Nathalie ira avec Imam à l’école.'], img=1)]
P[39] = C('r', 'terre', 'robinet+ domino appareil_photo+ râteau+ gâteau chèvre+', 'parabole:010 ordinateur:1001 cerises:01 perroquet:010',
          'T marteau* rame* re* Ve R* / rive* ta Ami a TARTE* B', 'r')
P[40] = [dict(t='tableau', mode='colorie', l='t e r n', w=['tarte:1,0,1,0', 'terre:1,0,1,0', 'matelas:1?,??,00,00', 'chaton:01,??,00,0?']),
         dict(t='tableau', mode='coche', l='u é t o', w=['tabouret:000,??,??,??', 'râteau:00,00,01,01', 'tortue:01,00,11,10', 'natte:0,0,1,0']),
         dict(t='mots', c='J’entoure : o, n, é, t, e, r.', w='M a robinet* P e* r* n* R* l p / N* N* a u c I L bateau* A E* F U / E* o* e* i honnête* l a o* m cable* t* d')]
P[41] = [dict(t='mots', c=CONT + 'o, n, e, é ou r.', w='pomme* natte* anneau* tapis ordinateur* tomate* / lunettes* pot* râteau* épée* mari* lavabo* porte*'), dict(t='lire')]
P[42] = [M('les animaux de compagnie')]
P[43] = [M('les animaux sauvages', lignes=1)]
P[44] = [F(('Imam aime les tartelettes.', 2), ('Mamy prépare une tarte.', 2), ('La mère prépare une tarte.', 1), ('Mila aime les tartelettes.', 1)),
         L('reine père lait ailes', 'père reine ailes lait'),
         S([('le père et la mère', [1]), ('Imam', [4])], ['Voici le père et la mère de Mila et Imam.', 'Ce sont le père et la mère de Nabil.', 'Imam a encore mal au nez.', 'Imam n’a plus mal au nez.'])]
P[45] = C('è', 'mère', 'baleine+ maison+ nid lait+ bébé tête+', 'mère:10 fenêtre:01 vêtements:100 dromadaire:001',
          'au reine* ê* tê* bébé MONNAIE* ei* laide* / E re rè* fraisier* tai* père* vêtement*', 'è, ai, ei, ê', api='ɛ')
P[46] = [F(('Imam et ses amis sont à table.', 1), ('Imam porte de beaux habits.', 1), ('Il a encore mal au nez.', 0)), L('baleine balai bateau balle', 'baleine bateau balle balai'),
         S([('la table', [1])], ['Sur la table, il y a un album.', 'Sur la table, il y a une balle.', 'Sous la table, il y a un album.', 'Sous la table, il y a un pot.'])]
P[47] = C('b', 'baleine', 'baleine+ bureau+ pot bébé+ bananes+ prunes', 'bonnet:10 robinet:010 robot:01 banane:10',
          'P bu* bonbon* s d g paille Po q d / ordinateur B* TABLEAU* ad ab* b* domino ba*', 'b')
P[48] = [F(('Mila a une toupie.', 0), ('Mouna a une boule.', 1), ('Amir a une roue.', 1)), L('poule roue loupe route', 'route loupe poule roue'),
         S([('la boule', [4]), ('la poule', [1, 2])], ['La poule est sur la route.', 'La poule est sur le mur.', 'La boule est sous la table.', 'La boule est sur la table.'])]
P[49] = C('ou', 'toupie', 'poupée+ hibou+ ballon poule+ loupe+ porte', 'poubelle:10 kangourou:011 bijoux:01 poussette:10',
          'oi on ou* bon bou* pon Pou* / boue* ron roue* ton tou*', 'ou', api='u')
P[50] = [F(('Imam met en place la table.', 1), ('Il met d’abord les sous tasses et les tasses.', 0), ('Il met les nappes bleues en premier.', 1), ('Il apporte aussi les bols pour la soupe.', 1)),
         L('souris tasse pouce soupe', 'soupe pouce tasse souris'),
         S([('Imam', [1, 2])], ['Imam est assis sur un matelas.', 'Imam est assis sur un tapis.'])]
P[51] = C('s', 'six', 'cheminée poussin+ poisson+ casquette+ maison maçon+', 'salade:10 balançoire:001 stylo:10 souris:10',
          'S* s* souris* ss* t SALADE* ci? porte / se* poisson* di sou* sa* six* façade?', 's')
P[52] = [dict(t='losange', w=['souris:È0 S OU B0', 'hibou:È0 S0 OU B', 'soupe:È0 S OU B0', 'poule:È0 S0 OU B0']),
         dict(t='tableau', mode='coche', l='è b ou s', w=['poubelle:01,01,10,00', 'balançoire:000,100,000,001', 'souris:00,00,10,10', 'balai:01,10,00,00']),
        ]
P[53] = [dict(t='mots', c='J’entoure : è, b, ou, s.', w='t è* E ou* P b* s* z tout* maire / U ou* on n ou* y soupe* a trou* trace / poupée* SORTIE* balle* mère* verre'),
         dict(t='mots', c=CONT + 'è, b, ou, s.', w='mère* papa boule* pilote poule* / soupe* poupée* lait hibou* terre'),
         dict(t='lettres', w=['soupe:s e p t0 ou m0', 'balai:ai a b l a? e0', 'loup:a0 l p u0 ou e0', 'mère:é0 è p0 e r m', 'tasse:t e s n0 s a', 'pouce:ou c i0 e s0 p'])]
P[54] = [F(('Mila attend son papa.', 1), ('Elle s’assied sur le banc.', 1), ('Mila embrasse le bébé.', 0)), L('chambre tambour banc tente plante', 'tambour banc chambre plante tente'),
         S([('papa', [4]), ('Mila', [2])], ['Mila est dans la tente.', 'Mila s’assied sur le banc.', 'Papa a mal au ventre.', 'Papa a mal au bras.'])]
P[55] = C('an', 'tambour', 'pantalon+ panda+ bateau ampoule+ bonbons serpent+', 'kangourou:100 ampoule:10 serpent:01 tambour:10',
          'on tartine ROMAN* ou on an* Tent tante* an* / ampoule lon pou pau Eau ou on da tan*', 'an', api='ã')
P[56] = [F(('Le chat chasse une souris.', 1), ('Le chat est dans la cheminée.', 0), ('Le chat apporte une souris dans sa bouche.', 1)), L('cheminée bouche chameau mouche chapeau', 'chameau bouche cheminée chapeau mouche'),
         S([('Imam et Mila', [2]), ('le chat', [1])], ['Le chat apporte une souris dans sa bouche', 'Imam et Mila sont près de la cheminée.'])]
P[57] = C('ch', 'chat', 'souris cheminée+ chèvre+ chou+ chameau+ salade', 'parachute:001 cheminée:100 cheval:10 chocolat:100',
          'H ch* f fruit fou chou* CHOU* BONNET / autruche* ban chant* CHANT* sou can ach*', 'ch', api='ʃ')
P[58] = [dict(t='tableau', mode='colorie', l='ou è b ch', w=['chapeau:0,0,0,1', 'tambour:1,0,1,0', 'balance:0,0,1,0', 'baleine:0,1,1,0']),
         dict(t='tableau', mode='coche', l='ch è b ou', w=['parachute:001,000,000,000', 'chaîne:1,1,0,0', 'souris:00,00,00,10', 'pouce:0,0,0,1']),
         dict(t='mots', c='J’entoure : è, b, s, ou, an, ch.', w='pou* chan* balai* mère* père* choux* / DOUX* boue* bon* école bai* natte / BEI* sou* cou* salade* tarte')]
P[59] = [dict(t='mots', c=CONT + 'ou, s, è, b, an, ch.', w='pouce* pomme chant* poule* soupe* loupe* / boule* puma porte chaîne* tambour* tante*'), dict(t='lire'),
         S([('Mila', [3]), ('le chat', [4])], ['Chama plie son châle blanc.', 'Imam met d’abord les nappes bleues.', 'Mila attend son papa, elle s’assied sur le banc.', 'Le chat chasse une souris.', 'Maman prépare une soupe au poulet.'])]
P[60] = [M('un dossier sur l’hygiène et la santé')]
P[61] = [M('un dossier sur l’hygiène et la santé', lignes=1)]
P[62] = [F(('Mila a un bonbon.', 1), ('Imam est triste.', 1), ('Imam a un bonbon.', 0), ('Imam est sur le pont.', 1)),
         S([('bonbon', [3]), ('un mouton', [1]), ('un melon', [2]), ('un pont', [6]), ('des marrons', [4]), ('un ballon', [5])], ['mouton', 'melon', 'bonbons', 'marrons', 'ballon', 'pont'], texte=1, img=1, colonnes=2),
         S([('Imam', [3]), ('Nathalie, Lili et Mila', [1])], ['Nathalie, Lili et Mila rient.', 'Imam est sous le pont.', 'Imam est sur le pont.'])]
P[63] = C('on', 'bonbon', 'pantalon+ saxophone robe ballon+ garçon+ bonbons+', 'pantalon:001 bonbon:11 biberon:001 hérisson:001',
          'om bon* ROUTE ON* den pont* On* pom / en on* ou montre* On* tan no en mo', 'on', api='ɔ̃')
P[64] = [S([('Madame Dalida a', [3]), ('Minouche a pris', [2]), ('Minouche a mis', [1])], ['le dé dans la douche.', 'le dé de Madame Dalida.', 'perdu son dé.'], texte=1),
         dict(t='choix', mode='ring', c='J’entoure.', w=['dé:de dé* des', 'rideau:rideau* radeau rido', 'panda:pondu pondre panda*', 'douche:bouche douche* mouche']),
         dict(t='boites', c='Je colorie.', q=[('', ['Mila dort dans le salon.', 'Mila cherche le dé.*'])], pic=1)]
P[65] = C('d', 'dent', 'ballon domino+ rideau+ tente radis+ baleine', 'rideau:01 panda:01 cadeau:01 dromadaire:101 ordinateur:0100',
          'P qui DOU* MARDI* Di* b boule pa d* / p ba D* d* malade* radeau* D* q d*', 'd')
P[66] = [F(('Minouche est sur le tapis.', 1), ('Mila est triste.', 1), ('Mila appelle son papa.', 0), ('Minouche est mort.', 0)), L('poisson noix entonnoir perchoir armoire', 'noix entonnoir perchoir armoire poisson'),
         S([('Mila et Minouche', [1])], ['Mila donne à boire à Minouche.', 'Minouche est sur le tapis.', 'Mila lit une histoire.', 'Mila appelle sa maman.'])]
P[67] = C('oi', 'miroir', 'miroir+ voiture+ bateau baignoire+ parapluie armoire+', 'tiroir:01 arrosoir:001 entonnoir:001 balançoire:001',
          'Io Doi* Oi* lion pont Bai MOUCHOIR* poire* / pei quoi* oi* Uiei huile opération FOIRE*', 'oi', api='wa')
P[68] = [S([('Mila va chercher', [2]), ('Mila voit', [3]), ('Imam ouvre', [1])], ['les vitres.', 'son vélo.', 'une souris.'], texte=1),
         F(('Les parents de Mila vont voir mamie.', 1), ('Les parents de Mila vont en ville.', 1), ('Minouche attrape la souris.', 0), ('Mila va chercher sa moto.', 0)),
         S([('Imam', [2]), ('Mila', [1])], ['Mila a peur de la souris.', 'Imam ouvre les vitres.'])]
P[69] = C('v', 'voiture', 'valise+ foulard avion+ vélo+ cheval+ fenêtre', 'vélo:10 navire:01 avion:01 lavabo:010',
          'V* RUCHE rivière* v* Vvoi* V* ta vase* / U W w usine chen w v* n m', 'v')
P[70] = [dict(t='losange', w=['dindon:D OI0 ON V0', 'violon:ON OI0 D0 B0', 'voiture:V ON0 OI D0', 'ballon:ON D0 V0 OI0']),
         dict(t='tableau', mode='coche', l='oi d on v', w=['avion:00,00,01,01', 'rideau:00,01,00,00', 'pantalon:000,000,001,000', 'voiture:10,00,00,10']),
         dict(t='mots', c='J’entoure : d, on, oi, v.', w='voile* tout violon* lent don*')]
P[71] = [dict(t='mots', c=CONT + 'oi, v, on, d.', w='lait bonbon* voiture* chambre toit* tronc* tente / RONDE* pompe Douche* banc RIDEAU* tombe'),
         dict(t='choix', c='Je lis et je colorie.', w=['voiture:Voiture* toiture doiture froiture', 'dent:dans danse dent* dont', 'rideau:radeau rideau* rateau bateau'])]
P[72] = [F(('Imam aperçoit un lapin blanc.', 0), ('Le lapin est derrière le sapin.', 1), ('Imam attrape le lapin.', 0), ('Imam a un bâton à la main.', 1), ('Le lapin est malin.', 1), ('Le lapin emprunte toujours le même chemin.', 0), colonnes=2),
         S([('le lapin et le sapin', [1]), ('le lapin', [2])], ['Le lapin est derrière le sapin.', 'Le lapin est dans les plaines.']),
         dict(t='boites', mode='ring', c='J’entoure la bonne réponse.', q=[('Imam adore :', ['un bon plat de lapin avec du romarin.*', 'un bon plat de lapin avec des olives.', 'un bon plat de lapin avec des amandes.'])])]
P[73] = C('in', 'lapin', 'poussin+ dauphin+ pantalon moulin+ chien+ train+', 'médecin:001 dindon:10 lapin:01 romarin:001',
          'In* bui MAIN* main* Matin* un LAINE? / ni An nid IN* lui au Dinde* dindon*', 'in', api='ɛ̃')
P[74] = [F(('Imam et Farid partent à la pêche.', 0), ('Imam et Farid partent à la chasse.', 1), ('Imam et Farid traversent la route.', 0), ('Imam et Farid traversent la rivière.', 1)),
         S([('Le bûcheron fait', [3]), ('Le bûcheron sert à Imam et Farid', [1]), ('Imam et Farid arrivent', [2]), ('Imam et Farid partent', [4])], ['de la soupe et un faux filet.', 'à la forêt.', 'du charbon de bois.', 'à la chasse.'], texte=1),
         V('Imam et Farid partent à la chasse, mais ils n’ont pas de chance. Trouve dans le texte ce qui le montre.', c='Je réfléchis.', lignes=[(70, 632, 480)], haut=5)]
P[75] = C('f', 'fleur', 'fourmi+ facteur+ cravate girafe+ vélo pharmacie+', 'fenêtre:10 girafe:01 dauphin:01 photographe:101',
          'fin* f* FAIN* loi T t foi* / ATTIRE I E f* fermier* R ta L', 'f')
P[76] = [dict(t='losange', w=['voiture:OI V F0 V', 'frein:IN F OI0 V0', 'dindon:IN D F0 AN0', 'train:AIN F0 OI0 V0']),
         dict(t='mots-cases', c='Je lis et je coche.', w='devoir:01 rivière:01 affiche:01 lapin:01 / apercevoir:0001 voiture:10 fermer:10 chemin:01 / perchoir:01 lavabo:010 pharmacie:100 marin:01', l='OI V F IN')]
P[77] = [dict(t='mots', c='Je lis et j’entoure : un, in, im, um, f, ph, ein, oi, v, d, on, om.', w='recevoir* ferme* parfum* timbre* pharmacie* / venin* train* photo* PHARE* apercevoir* pain* / ceinture* refrain* farine* main* câlin* fleur*'),
         dict(t='choix', c='Je lis et je colorie.', w=['perchoir:perchu perchoir* percheur percevoir', 'boîte:voite voiche boîte* soite', 'romarin:romarin* romain marin malin'])]
P[78] = [M('un dossier sur la protection de l’environnement')]
P[79] = [M('un dossier sur la protection de l’environnement', lignes=1)]
P[80] = [dict(t='boites', c='Je colorie la bonne réponse.', q=[('Le professeur Issam va parler', ['de l’environnement.*', 'des volcans.']), ('Ils vont faire', ['une randonnée.*', 'du jardinage.']), ('Ils vont', ['à pied.*', 'en voiture.']), ('Imam prend un bâton pour', ['se battre.', 'marcher.*'])]),
         dict(t='boites', c='Je colorie vrai ou faux.', q=[('Les enfants partent en randonnée le soir.', ['Vrai', 'Faux*']), ('Mila porte le plus petit sac.', ['Vrai*', 'Faux']), ('Les enfants mettent les ordures partout.', ['Vrai', 'Faux*']), ('Imam prend soin de sa tante.', ['Vrai*', 'Faux'])]),
         S([('Imam et sa tante', [1]), ('Imam', [2])], ['Imam prend soin de sa tante.', 'Imam marche avec un bâton pointu.'])]
P[81] = C('oin', 'poing', 'coin+ shampoing+ peintre foin+ lion rond-point+', 'shampoing:01 rond-point:01 pointure:10 babouin:0??',
          'Oim bion BOITE OIN* den point* / moins* Oin* tain nioein mo lion', 'oin', api='wɛ̃')
P[82] = [F(('Mila porte le sac le plus lourd.', 0), ('Le professeur porte un casque.', 0), ('Il y a une branche qui barre le chemin.', 1), ('Le professeur casse la branche.', 0)),
         V('Où vont les quatre amis ?|Ils', 'Qui est-ce qui marche plus vite ?|C’est', 'Que vont faire les enfants au lac ?|Ils'),
         S([('les enfants', [1]), ('la carte', [2])], ['Les enfants portent des cannes à pêche.', 'Les enfants consultent la carte.'])]
P[83] = C('k', 'casquette', 'camion+ garage casque+ gants chocolat+ casquette+', 'cravate:10 kangourou:100 facteur:10 chocolat:010',
          'pui qui? k* OU camarade? Duiboucoule? pua / doipoiqua? COQk* PAQUET? kilo* D qu? d', 'k')
P[84] = [F(('L’eau des canaux parvient dans les carrés cultivés.', 1), ('C’est bien de laisser couler l’eau du robinet pour rien.', 0), ('Il est difficile d’ouvrir un canal.', 0), ('Les enfants écoutent attentivement le professeur.', 1)),
         V('Où les enfants écoutent-ils le professeur ?|Ils', 'Comment peut-on faire des économies d’eau ?|On peut', 'Comment les propriétaires répartissent-ils les quantités d’eau ?|Ils'),
         S([('les tomates', [2]), ('le robinet', [1])], ['L’eau coule pour rien.', 'Voici des tomates bien mûres.'])]
P[85] = C('ien', 'chien', 'médecin magicien+ capitaine frein train mécanicien+', 'musicien:001 parisien:001 magicien:001 mécanicien:0001',
          'lien* Doinpien* rien* point Bain FREIN / poire peifoinoi Uieisien* PAIN mien*', 'ien', api='iɛ̃')
P[86] = [S([('On peut couper les roses,', [2]), ('Le ciel est de couleur azur,', [3]), ('A midi, il fait très chaud,', [1])], ['il faut éviter d’arroser les plantes.', 'pour les mettre dans un vase.', 'il est bleu.'], texte=1),
         V('De quelle saison s’agit-il ?', 'Justifie ta réponse :', 'A quoi servent les pétales ?', 'Que faut-il faire pour préserver l’eau ?', 'Une source d’eau est mentionnée dans le texte, laquelle ?', 'En connais-tu d’autres ?'),
         S([('Mila, Imam et le professeur', [1]), ('les roses', [2])], ['Mila et Imam écoutent attentivement le professeur.', 'Voici de l’eau de rose.'])]
P[87] = C('z', 'vase', 'zoo+ maison+ maçon rose+ barrage vase+', 'lézard:01 arrosoir:010 valise:01 oiseau:0??',
          'dans sac GARAGE SS zébu* gazon* vase* / x W fraise* Usine* os w v zoo*', 'z, s = z')
P[88] = [dict(t='losange', w=['coin:Z0 IEN0 OIN K', 'oiseau:Z IEN0 OIN0 K0', 'foin:Z0 IEN0 OIN K0', 'mécanicien:Z0 IEN OIN0 K']),
         dict(t='mots-cases', c='Je lis et je coche.', w='malien:01 besoin:01 gazelle:01 képi:10 / mécanicien:0001 shampoing:01 oiseau:01 canard:10 / Italien:001 rond-point:01 valise:01 casquette:11', l='IEN OIN Z K')]
P[89] = [dict(t='mots', c=CONT + 'oin, c, k, ien, s, z.', w='coin* réservoir* loin* Éteindre garage / guirlande qui? Pain chien* quand? masque* / ZOHRA* lion Képi* bien* que? kaki*'),
         dict(t='choix', c='Je lis et je colorie.', w=['chien:niche chenille chemin chien*', 'foin:coin point foin* poing', 'zèbre:zébu zèbre* lézard gazelle'])]
P[90] = [F(('Les enfants s’amusent à chasser.', 0), ('Les enfants s’amusent à sauter.', 0), ('Les enfants s’amusent à pêcher.', 1), ('Les enfants s’amusent à courir.', 0), colonnes=2, inverse=1),
         V('Qu’est-ce qui couvre la surface du lac ?', 'Qu’est-ce que les enfants ont beaucoup aimé ?', 'Où monsieur Issam met-il les poissons pêchés ?', 'Pourquoi les filles fouillent-elles dans les sacs ?'),
         S([('le professeur', [1, 2]), ('le professeur pêche', [3])], ['Le professeur ferme la bouteille.', 'Le professeur jette la bouteille.', 'Le professeur surveille le bouchon.', 'Le professeur réveille les poissons.'])]
P[91] = C('ill', 'abeille', 'livre bouteille+ grenouille+ écureuil+ lentilles+ piano?', 'papillon:001 médaille:01 grenouille:01 abeille:01',
          'Ill* il BOL stylo espadrilles* SOLEIL* elle / ili ille* euill* Ecureuil* bille* abeille* livre', 'ill, ille, eil, euil, euille', api='j')
P[92] = [S([('Zohra a mis', [3]), ('On pourrait se croire', [1]), ('Je bois', [2])], ['dans un jardin japonais.', 'un jus d’orange pour désaltérer ma soif.', 'un pantalon rouge.'], texte=1),
         V('Pourquoi Zohra met-elle un pantalon ?', 'Pourquoi Imam met-il des cailloux au bord de l’eau ?', 'Que fait Mila ?', 'Pourquoi Zohra dit-elle que le jus d’orange sera pour plus tard ?'),
         S([('Zohra', [1]), ('le chemin', [3])], ['Zohra porte un pantalon rouge.', 'Zohra porte une chemise rouge.', 'Le chemin ressemble à un jardin japonais.', 'Le chemin ressemble à un potager.'], images=[(70, 600, 154, 735), (474, 605, 556, 729)])]
P[93] = C('j', 'jardin', 'zoo soleil nuage+ chien garage+ cage+', 'girafe:10 journal:10 barrage:01 jardinier:100',
          'jardin* da PAGE* orage* pile JUPE* / ge* figue balle Y j* p i ja* gare queue', 'j = j, g = j', api='ʒ')
P[94] = [dict(t='losange', w=['fraise:Z ILL0 IEN0 J0', 'vase:Z ILL0 OIN0 J0', 'feuille:Z0 ILL OIN0 J0', 'foin:Z0 ILL0 OIN J0']),
         dict(t='mots-cases', c='Je lis et je coche.', w='jardin:10 besoin:01 gardien:01 shampoing:01 / médaille:01 joli:10 page:01 médaillon:001', l='J OIN IEN OIN / ill j j ill')]
P[95] = [L('girafe shampoing citrouille pharmacienne', 'citrouille pharmacienne girafe shampoing'),
         dict(t='choix', c='Je lis et je colorie.', w=['chien:choi chien* chat cheveux', 'jardin:joue joie fardin jardin*', 'abeille:abille beille abeille* bille'])]
P[96] = [M('un carnet de voyages')]
P[97] = [M('un carnet de voyages', lignes=1)]
P[98] = [F(('Les oiseaux restent dans le même endroit.', 0), ('Les oiseaux voyagent d’un continent à l’autre.', 1), ('Le mâle et la femelle restent ensemble pour toujours.', 1), ('Les oiseaux ne mangent que des têtards.', 0), ('Les oisillons peuvent voler dès le premier jour.', 0)),
         V('Que remplace « les » dans « on peut les voir au Maroc ? »|« les » remplace', 'Que remplace « ils » dans « ils voyagent d’un continent à l’autre ? »|« Ils » remplace'),
         V('Le mot « oisillon » veut dire le petit d’un oiseau. Cherche dans le texte deux mots qui disent la même chose :', c='Je cherche.'),
         S([('La nourriture des oiseaux est variée, cela veut dire :', [2])], ['rare', 'diversifiée', 'difficile à trouver'], texte=1, c='J’entoure la bonne réponse.')]
P[99] = C('g', 'gant', 'cartable langue+ gomme+ coq figues+ casquette', 'kangourou:010 garage:10 escargot:001 gâteau:10',
          'gomme* da GRAND* queue G* g* p / gris* pris que g* p j q y gain*', 'g')
P[100] = [F(('Randonner en montagne ou randonner à la campagne, c’est pareil.', 0), ('En montagne, on a besoin d’un grand sac à dos.', 0), ('En montagne, une boussole est nécessaire.', 1), ('En montagne, on a besoin d’un peigne.', 0)),
          V('Pourquoi faut-il écouter les bulletins météorologiques ?', 'Pourquoi faut-il signaler à des personnes proches que l’on part en randonnée ?', 'Pourquoi faut-il avoir de bonnes chaussures de marche ?'),
          S([('le randonneur', [2]), ('la forêt', [1])], ['Les châtaignes et les champignons poussent sous les arbres.', 'Le randonneur a un sac à dos.', 'Le randonneur a un vélo.', 'Les châtaignes et les champignons poussent dans la rue.'])]
P[101] = C('gn', 'montagne', 'bille écureuil peigne+ araignée+ montagne+ cigogne+', 'agneau:01 araignée:001 montagne:01 rossignol:001',
           'Gn* NG GN* gris singe Campagne* guide / ge engrais gign* Montagne* châtaigne* PANIER Y', 'gn', api='ɲ')
P[102] = [F(('Mila fête l’anniversaire de son frère.', 0), ('Amal se déguise en hérisson.', 0), ('Réda porte une hache de bûcheron.', 1), ('Mila et ses amis sont à l’école.', 0)),
          V('Un instrument de musique est cité dans le texte, lequel ?', 'En connais-tu d’autres ?', 'Un poisson est cité dans le texte. Lequel ?', 'En connais-tu d’autres ?'),
          V('Pourquoi Mila est-elle étonnée ?', 'Pourquoi Mila sort-elle sa harpe ?', 'Où Mila accueille-t-elle ses amis ?', c='Je réponds aux questions.')]
P[103] = [dict(t='classe', cols='th ph ch h', tab=([63, 191, 319, 446, 574], (264, 290, 415)), w='menthe:th graphisme:ph alphabet:ph méthode:th ruche:ch hibou:h phrase:ph rythme:th chien:ch écharpe:ch harpe:h chapeau:ch orthographe:th|ph hiver:h cheminée:ch hérisson:h'),
          dict(t='mots', c='Je barre l’intrus.', mode='cross', un=1, tirets=1, w='hérisson hippopotame chat* habit hibou / chien cheval cherche thé* chuchote / pharmacie phare éléphant paragraphe échelle*'),
          dict(t='mots', vois='h', w='chien* ah* y HIPPOPOTAME* H* CH* / h* HARPON* chaque* Hercule*')]
P[104] = [F(('Mila et Imam sont en classe.', 0), ('Mila et Imam sont chez leur mamie.', 1), ('Mila et Imam sont en vacances.', 1), ('Mila et Imam sont contents.', 0)),
          V('Un ustensile de cuisine est cité dans le texte, lequel ?', 'En connais-tu d’autres ?', 'Un repas est cité dans le texte, lequel ?', 'En connais-tu d’autres ?'),
          V('Pourquoi les enfants s’ennuient-ils ?', 'Pourquoi les enfants doivent-ils suivre attentivement les ruses de Jeha ?', 'Pourquoi le papa ne peut pas aller pêcher la truite dans la rivière ?', c='Je réponds aux questions.')]
P[105] = C('ui', 'pluie', 'truite+ huile+ pluie+ feuille fruits+ écureuil', 'cuillère:10 cuisine:10 ruisseau:10 parapluie:001',
           'fuite* cuite* ou / OU iu IN CUILLERE* / PLUIE* plein uiliue*', 'ui', api='wi')
P[106] = [dict(t='losange', w=['montagne:h0 g0 gn ui0', 'fruits:h0 g0 gn0 ui', 'gants:Z0 g gn0 ui0', 'huit:Z0 g0 gn0 ui']),
          dict(t='mots-cases', c='Je lis et je coche.', w='gâteau:10 campagne:01 biscuit:01 / garagiste:100 champignon:001 étui:01 / guidon:10 châtaigne:01 buisson:10', l='g gn ui')]
P[107] = [dict(t='mots', c=CONT + 'h, g, gn, ui.', w='match* gomme* peigne* harpon* réussir fruit* / phare* partir gare* montagne*'),
          dict(t='choix', c='Je lis et je colorie.', w=['truite:huitre troute fruits truite*', 'peigne:ponge pinge peigne* poing', 'cuisse:cuisine cuize cuice cuisse*'])]
P[108] = [F(('Imam construit des châteaux.', 1), ('Mila ramasse des coquillages.', 0), ('Mila et Imam sont au bord de la mer.', 1), ('Mila et Imam sont au sommet de la montagne.', 0), ('Le dauphin Alex est le taxi de la mer.', 1)),
          dict(t='boites', mode='cross', c='J’écris la réponse.', q=[('La marée est haute :', ['L’eau monte vers la plage.*', 'L’eau s’éloigne de la plage.'])]),
          V('A quoi joue Imam ?', 'Et Mila ?', 'Cite d’autres jeux que tu aimes pratiquer au bord de la mer.', 'En quel moment de la journée convient-il d’éviter de se rendre à la plage ? Pourquoi ?', c='Je réponds aux questions.')]
P[109] = [dict(t='classe', cols='ks gz z s muet', tab=([62, 159, 256, 352, 448, 575], (255, 295, 420)), w='dixième:z six:s exercice:gz exposition:ks voix:muet excuse:ks fixer:ks animaux:muet soixante:s exemple:gz exaspère:gz expression:ks deuxième:z paix:muet exprès:ks existe:gz'),
          dict(t='mots', c='Je barre l’intrus.', mode='cross', un=1, tirets=1, w='exemple exercice existe exil explication* / exposition saxophone texture exactitude* / boxe taxi six* vexé fixé galaxie / six dix soixante extraordinaire*'),
          dict(t='mots', vois='x', w='X* x* sc w espadrilles ESCARPINS / examen* escargot SC x* deux* doux*')]
P[110] = [F(('Taher passe ses vacances dans les montagnes.', 0), ('Taher passe ses vacances au bord de la mer.', 1), ('Taher passe ses vacances seul dans des îles.', 0), ('Taher passe ses vacances avec ses parents.', 1)),
          V('De quoi faut-il se méfier dans certaines îles ?'),
          dict(t='boites', mode='cross', c='Je coche la bonne réponse.', q=[('Plage immense veut dire :', ['Petite plage.', 'Grande plage.*'])]),
          V('Beaucoup de personnes aiment nager. Comment appelle-t-on ce sport ?', 'Connais-tu des sports de l’eau ?', c='Je réponds.')]
P[111] = C('g ou j', 'garage', 'coquillage? camion nageoire+ kangourou+ gorille+ cage+', 'girafe:10 nageoire:01 barrage:01 kangourou:010',
           'jardin JO PAGE* orage* JUPE PILE ge* / figue* gorille* G* j p quaija gare* genou*', 'g', api='g] ou [ʒ')
P[112] = [dict(t='losange', w=['garage:x0 g ge gu0', 'xylophone:h0 g0 gn0 x']),
          dict(t='mots-cases', c='Je lis et je coche.', w='gorille:10 baignade:01 expression:100 cuisson:10 / kangourou:010 campagnard:001 saxophone:??0 circuit:01', l='g gn x=ks ui'),
          L('forgeron pingouin cailloux cuillère', 'pingouin cuillère forgeron cailloux'),
          dict(t='choix', c='Je lis et je colorie.', w=['puits:puis puits*', 'harpon:harpon* horpon', 'garage:garage* geraga'])]
UNITES = [(1, 'Vive la rentrée !', 6, 23), (2, 'Ma famille, mon soutien', 24, 41), (3, 'Nos amis, les animaux', 42, 59), (4, 'Ma santé, mon trésor', 60, 77), (5, 'Mon environnement, mon avenir', 78, 95), (6, 'Vive les vacances !', 96, 112)]
NOM = 'CP'
DIT = {'CUILLERE': 'cuillère', 'BOITE': 'boîte', 'Ecureuil': 'écureuil', 'Uiei': 'ui, ei', 'x': 'Ixe.'}   # prononciations à imposer
# mots trop courts pour être clairs tout seuls : dits avec leur article
for _w in """une pomme|une guêpe|la paille|la paix|une gomme|une tasse|une tente|le ban|une dinde|le feu|des gants|la joie|une reine|un âne|un coin|le cou|une cuisse|la fuite|la main|la monnaie|une nappe|une natte|des nattes|un puits|une tarte|la terre|le thé|un lapin|un agneau|de l’huile|un épi|une épée|le pain|le nid|le lit|un banc|une poule|une moto|le son|une harpe|un étui|la pluie|huit cuillères""".split('|'):
    if _w != 'huit cuillères': DIT[_w.replace('l’', '').split(' ')[-1]] = _w + '.'
DIT.update({'puis': 'et puis.', 'six': 'le six.', 'moins': 'un de moins.', 'doux': 'il est doux.', 'elle': 'c’est elle.', 'rare': 'c’est rare.', 'peu': 'un peu.', 'MAIN': 'la main.', 'PAIN': 'le pain.', 'Pain': 'le pain.', 'MONNAIE': 'la monnaie.', 'TARTE': 'une tarte.', 'DOUX': 'il est doux.', 'Dinde': 'une dinde.', 'feu': 'le feu.', 'PLUIE': 'la pluie.', 'Lit': 'le lit.'})
# dessins à coller sur les pages « Projet », un choix par unité (pris dans les pages « Étude du code »)
_I, _M = ('Imam', 9, [104, 583, 80, 102]), ('Mila', 9, [243, 585, 110, 100])
AUTOCOLLANTS = [[_I, _M, 'école', 'cartable', 'livre', 'stylo'], [_I, _M, 'papa', 'mère', 'bébé', 'maison'], ['poussin', 'poule', 'cheval', 'lion', 'girafe', 'panda'],
                ['baignoire', 'miroir', 'lavabo', 'shampoing', 'pomme', 'salade'], ['feuille', 'soleil', 'nuage', 'poubelle', 'rose', 'oiseau'], ['valise', 'avion', 'navire', 'montagne', 'voiture', 'vélo']]
