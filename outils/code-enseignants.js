/* Empreinte à mettre dans js/config.js (codeProfs). Ne jamais écrire le code dans le dépôt. Usage : node outils/code-enseignants.js CODE */
let x = 2166136261; for (const c of "eclair-profs|" + (process.argv[2] || "").trim().toUpperCase()) x = Math.imul(x ^ c.codePointAt(0), 16777619) >>> 0;
console.log(x.toString(36));
