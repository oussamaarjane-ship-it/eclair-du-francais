/* L’Éclair du français — réglages du site, à un seul endroit.
   publicUrl : adresse publique définitive, avec le « / » final (ex. "https://exemple.org/").
   confirmed : true seulement quand cette adresse répond en HTTPS et a été testée. Tant que c’est false,
               les QR codes pointent vers l’adresse ouverte dans le navigateur et portent la mention « essai ». */
var ECLAIR_CONFIG = { publicUrl: "", confirmed: false,
  /* empreinte du code de l’Espace enseignants (jamais le code lui-même) ; vide = pas de code. Calcul : node outils/code-enseignants.js CODE */
  codeProfs: "12jn1on" };
/* Lien d’une ressource pour les élèves : « ?eleve=1 » masque les outils du professeur. */
var eclairLien = (target, base) => (ECLAIR_CONFIG.confirmed ? ECLAIR_CONFIG.publicUrl : base).replace(/[?#].*$/, "").replace(/index\.html$/, m => ECLAIR_CONFIG.confirmed ? "" : m) + "?eleve=1#" + target;
