"""Pages statiques pour Google : une page par leçon / activité de chaque manuel
(/<niveau>/<titre>/), une page sommaire par niveau (/<niveau>/) et le sitemap.
Comme Micro Math : titre clair, texte réel de la page, exercices corrigés,
données structurées, et un bouton qui ouvre la page dans le manuel en ligne.

Usage : python3 -I pages_lecons.py /chemin/eclair-du-francais        (site pas encore lancé : code + noindex)
        LAUNCH=1 python3 -I pages_lecons.py /chemin/eclair-du-francais (lancement : pages indexables, sans code)
"""
import html, json, os, re, shutil, sys, unicodedata
from pathlib import Path

S = Path(sys.argv[1])
SITE = os.environ.get("SITE", "https://leclairdufrancais.ma").rstrip("/")   # adresse unique du site
LAUNCH = os.environ.get("LAUNCH") == "1"
esc = lambda t: html.escape(str(t), quote=True)
LVS = json.loads((S / "data/levels.json").read_text())
LVS = [l for l in LVS if l.get("enabled") is not False and not l.get("url")]
THEMES = json.loads((S / "data/voyage.json").read_text())
KINDNAME = {"chant": "Chant", "poeme": "Poésie", "projet": "Projet de classe", "oral": "Activité orale",
            "lecture": "Lecture", "langue": "Étude de la langue", "grammaire": "Grammaire", "conjugaison": "Conjugaison",
            "orthographe": "Orthographe", "vocabulaire": "Vocabulaire", "ecrit": "Production écrite",
            "comptine": "Comptine", "livre": "Livre", "consolidation": "Consolidation", "evaluation": "Évaluation et soutien", "recap": "Récapitulation"}

# écran à code : le même bloc que index.html, tant que le site n’est pas lancé
idx = (S / "index.html").read_text()
m = re.search(r"<!-- ACCES.*?<!-- /ACCES -->", idx, re.S)
GATE = "" if LAUNCH or os.environ.get("OPEN") == "1" or not m else m.group(0)   # OPEN=1 : sans code, mais toujours noindex
ROBOTS = "index, follow" if LAUNCH else "noindex, nofollow"


def slugify(t):
    t = unicodedata.normalize("NFD", t.replace("’", " ").replace("'", " ")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")[:70].rstrip("-")


def clean(t):
    t = re.sub(r"\s+", " ", str(t)).strip()
    return t


CSS = """*{box-sizing:border-box}body{margin:0;font:400 17px/1.6 Andika,Verdana,system-ui,sans-serif;color:#16193a;background:#f4f6ff}
header{background:#07123a}header a{max-width:900px;margin:auto;padding:12px 18px;display:flex;align-items:center;gap:10px;font:800 22px/1 "Baloo 2","Trebuchet MS",system-ui,sans-serif;color:#fff;text-decoration:none}header em{font-style:normal;color:#ffc53d}
main{max-width:900px;margin:auto;padding:18px}
h1,h2{font-family:"Baloo 2","Trebuchet MS",system-ui,sans-serif;line-height:1.15;color:#122968}
h1{font-size:clamp(26px,4vw,38px);margin:10px 0}h2{font-size:22px;margin:0 0 10px}
.bc{font-size:14px;color:#525878}.bc a{color:#2457f0}
.chips{display:flex;flex-wrap:wrap;gap:8px;list-style:none;padding:0;margin:0 0 12px}.chips li{background:#fff;border:2px solid var(--c);color:var(--c);border-radius:99px;padding:2px 12px;font-weight:700;font-size:14px}
.card{background:#fff;border-radius:20px;padding:18px 20px;margin:16px 0;box-shadow:0 8px 24px -14px #14267766}
.cta{display:block;text-align:center;background:#ffc53d;color:#07123a;text-decoration:none;font:800 19px/1.2 "Baloo 2","Trebuchet MS",system-ui,sans-serif;padding:16px;border-radius:16px;box-shadow:0 5px 0 #e99a00;margin:18px 0}
.page{display:grid;grid-template-columns:220px 1fr;gap:18px;align-items:start}.page img{width:100%;height:auto;border-radius:10px;box-shadow:0 4px 14px -6px #0005}
.page p{margin:0 0 8px}.lyr p{margin:0}.lyr .gap{height:12px}
.dlg p{margin:0 0 6px}.dlg b{color:var(--c)}
details{margin-top:4px;color:#1f7a4a}summary{cursor:pointer;color:#2457f0;font-weight:700;font-size:15px}
ol{padding-left:22px}li{margin:6px 0}
.list a{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid #e8edf8;color:#16193a;text-decoration:none}.list a span{color:#525878;font-size:14px;white-space:nowrap}.list a[aria-current]{font-weight:700;color:var(--c)}
.nav{display:flex;justify-content:space-between;gap:12px;font-size:15px}.nav a{color:#2457f0}
footer{text-align:center;font-size:13px;color:#525878;padding:24px}footer a{color:#2457f0}
@media(max-width:640px){.page{grid-template-columns:1fr}.page img{max-width:260px}}"""


def shell(title, desc, url, rel, body, color, ld, image):
    return f"""<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<meta name="robots" content="{ROBOTS}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="article"><meta property="og:site_name" content="L’Éclair du français"><meta property="og:locale" content="fr_MA">
<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}"><meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/{image}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{rel}favicon.svg" type="image/svg+xml">
<style>{CSS}</style>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
</head>
<body style="--c:{color}">
{GATE}
<header><a href="{rel}">⚡ L’Éclair <em>du français</em></a></header>
<main>{body}</main>
<footer>L’Éclair du français · Manuels de français de la maternelle et du primaire (programme marocain) · {" · ".join(f'<a href="{rel}{l["id"]}/">{esc(l["name"])}</a>' for l in LVS)}</footer>
</body>
</html>
"""


def zones_text(read, page):
    zs = sorted(read.get(str(page), []), key=lambda z: (round(z["b"][1], 2), z["b"][0]))
    out = []
    for z in zs:
        t = clean(z["t"])
        if len(t) < 3 or re.fullmatch(r"(Unité|Semaine)\s*\d+", t):
            continue
        out.append(t)
    return out


urls = [SITE + "/"]
total = 0
for lv in LVS:
    lid, name = lv["id"], lv["name"]
    toc = json.loads((S / lv["toc"]).read_text())
    acts = json.loads((S / lv["activities"]).read_text())
    read = json.loads((S / lv["read"]).read_text()) if lv.get("read") and (S / lv["read"]).exists() else {}
    themes = {u["n"]: u["title"] for u in THEMES.get(lid, [])}
    color = lv.get("color", "#2457f0")
    out = S / lid
    if out.exists():
        shutil.rmtree(out)
    # leçons : une par entrée du sommaire ; une page « Étude de la langue » sans titre rejoint la leçon d’avant
    lessons = []
    # maternelle : un projet réunit plusieurs livres ; une page par livre et par projet, plus les sons, comptines et chansons de GS
    small = bool(lv.get("stage"))
    U, de_u = ("Projet", "projet") if small else ("Unité", "unité")
    book = lambda p: next((b for b in toc.get("books", []) if b["start"] <= p <= b["end"]), None)
    pr = lambda p: p - book(p)["start"] + 1 if small else p      # numéro imprimé sur la page
    imagier = json.loads((S / f"data/{lid}-imagier.json").read_text()) if small else {}
    groups = [{"n": n, "title": next(u["title"] for u in toc["units"] if u["project"] == n)} for n in (1, 2, 3)] if small else [{"n": u["n"], "title": themes.get(u["n"], "")} for u in toc["units"]]
    if small:
        for g in groups:
            for u in (u for u in toc["units"] if u["project"] == g["n"]):
                b = book(u["start"]); own = [x for x in toc["units"] if x["book"] == b["n"]]
                name_ = b["long"] if len(own) == 1 else f'{b["long"]}, projet {g["n"]} : {g["title"]}'
                lessons.append({"unit": g["n"], "start": u["start"], "end": u["end"], "kind": "livre", "label": "Livre", "title": clean(name_), "theme": g["title"]})
                if b["long"] != "Manuel" or lid != "gs":
                    continue
                for i, e in enumerate(u["entries"]):
                    if e["kind"] in ("lecture", "comptine", "chant") and e["title"]:
                        end = u["entries"][i + 1]["page"] - 1 if i + 1 < len(u["entries"]) else u["end"]
                        lessons.append({"unit": g["n"], "start": e["page"], "end": max(e["page"], end), "kind": e["kind"], "label": {"lecture": "Lecture", "comptine": "Comptine", "chant": "Chanson"}[e["kind"]], "title": clean(e["title"]), "theme": g["title"]})
    for u in [] if small else toc["units"]:
        ents = u["entries"]
        for i, e in enumerate(ents):
            end = (ents[i + 1]["page"] - 1) if i + 1 < len(ents) else u["end"]
            if not e.get("title") and e["kind"] == "langue" and lessons and lessons[-1]["unit"] == u["n"]:
                lessons[-1]["end"] = end
                continue
            label = KINDNAME.get(e["kind"], e.get("label") or "Leçon")
            theme = themes.get(u["n"], "")
            title = e.get("title") or (f"{label} : {theme}" if theme else label)
            lessons.append({"unit": u["n"], "start": e["page"], "end": max(e["page"], end), "kind": e["kind"],
                            "label": label, "title": clean(title), "theme": theme})
    seen = set()
    for L in lessons:
        base = slugify(L["title"] if L["title"] != f'{L["label"]} : {L["theme"]}' else f'{L["label"]} unite {L["unit"]} {L["theme"]}')
        s = base or f"page-{L['start']}"
        if s in seen:
            s = f"{base}-p{L['start']}"
        seen.add(s)
        L["slug"] = s

    for k, L in enumerate(lessons):
        url = f"{SITE}/{lid}/{L['slug']}/"
        rel = "../../"
        mine = [a for a in acts if L["start"] <= a["pdfPage"] <= L["end"]]
        parts = []
        for a in mine:
            if a["type"] in ("chant", "poesie"):
                lines = a.get("lyrics") or a.get("lines") or []
                if lines:
                    parts.append(f'<section class="card lyr"><h2>{"Paroles du chant" if a["type"] == "chant" else "Texte de la poésie"} : {esc(a["title"])}</h2>'
                                 + "".join('<div class="gap"></div>' if not l.strip() else f"<p>{esc(l)}</p>" for l in lines)
                                 + (f'<p style="margin-top:10px;color:#525878">— {esc(a["author"])}</p>' if a.get("author") else "")
                                 + f'<p style="margin-top:12px"><a href="{rel}#{a["id"]}">🎵 Écouter et lire en ligne</a></p></section>')
            elif a["type"] == "oral" and a.get("dialogue"):
                roles = a.get("roles", [])
                rows = "".join(f"<p><b>{esc(roles[d['role']] if 0 <= d['role'] < len(roles) else 'Le conteur')} :</b> {esc(d['text'])}</p>" for d in a["dialogue"])
                parts.append(f'<section class="card dlg"><h2>Dialogue : {esc(a["title"])}</h2>{rows}<p style="margin-top:12px"><a href="{rel}#{a["id"]}">🎧 Écouter le dialogue avec les voix des personnages</a></p></section>')
            elif a["type"] == "quiz" and a.get("questions"):
                qs = "".join(f"<li>{esc(q['text'])} <em>({esc(q['answer'])} ou {esc(q['other'])} ?)</em><details><summary>Voir la correction</summary>{esc(q['answer'])}</details></li>" for q in a["questions"])
                parts.append(f'<section class="card"><h2>Exercice corrigé : {esc(a["title"])}</h2><ol>{qs}</ol><p><a href="{rel}#{a["id"]}">✏️ Faire l’exercice en ligne</a></p></section>')
            elif a["type"] == "exercice" and a.get("items"):
                qs = "".join(f"<li>… {esc(it.get('noun', ''))}<details><summary>Voir la correction</summary>{esc(it.get('answer', ''))} {esc(it.get('noun', ''))}</details></li>" for it in a["items"])
                parts.append(f'<section class="card"><h2>Exercice corrigé : {esc(a["title"])}</h2><p>{esc(a.get("question", ""))}</p><ol>{qs}</ol><p><a href="{rel}#{a["id"]}">✏️ Faire l’exercice en ligne</a></p></section>')
        if L["kind"] == "livre":
            mots = [w["w"] for x in imagier.values() for w in x["words"] if L["start"] <= w["p"] <= L["end"]]
            if mots:
                parts.append(f'<section class="card"><h2>Les mots en images</h2><p>{esc(", ".join(mots))}.</p><p><a href="{rel}#{lid}-imagier-{L["unit"]}">🔊 Écouter les mots dans « Mon imagier »</a></p></section>')
        first_text = ""
        for p in range(L["start"], L["end"] + 1):
            tx = zones_text(read, p)
            if not tx:
                continue
            first_text = first_text or " ".join(tx)
            img = f"pages/{lid}/std/p{p:03d}.webp"
            parts.append(f'<section class="card page"><a href="{rel}#{lid}-p{p:03d}"><img src="{rel}{img}" width="1001" height="1415" loading="lazy" alt="{"Livre" if small else "Manuel"} {esc(name)}, page {pr(p)} : {esc(L["title"])}"></a>'
                         f'<div><h2>Page {pr(p)}</h2>{"".join(f"<p>{esc(t)}</p>" for t in tx)}</div></section>')
        sib = "".join(f'<a href="../{x["slug"]}/"' + (' aria-current="page"' if x is L else "") + f'>{esc(x["label"] + " · " + x["title"] if x["title"] != x["label"] + " : " + x["theme"] else x["title"])}<span>p. {pr(x["start"])}</span></a>'
                      for x in lessons if x["unit"] == L["unit"])
        prv, nxt = (lessons[k - 1] if k else None), (lessons[k + 1] if k + 1 < len(lessons) else None)
        nav = ('<nav class="nav" aria-label="Leçons">' + (f'<a href="../{prv["slug"]}/">← {esc(prv["title"])}</a>' if prv else "<span></span>")
               + (f'<a href="../{nxt["slug"]}/" style="text-align:right">{esc(nxt["title"])} →</a>' if nxt else "") + "</nav>")
        pages = f"p. {pr(L['start'])}" + (f" à {pr(L['end'])}" if L["end"] > L["start"] else "")
        title = f"{L['title']} – {L['label'] if L['label'] not in L['title'] else 'Français'} {name} | L’Éclair du français"
        desc = clean(f"{L['label']} « {L['title']} », {"livres de français" if small else "manuel de français"} {name} ({lv['grade']}, programme marocain), {de_u} {L['unit']}, {pages}. "
                     f"{'Pages du livre, images' if small else 'Texte, exercices corrigés'} et lecture à voix haute en ligne. {first_text}")
        if len(desc) > 300:
            desc = desc[:297].rsplit(" ", 1)[0] + "…"
        ld = [{"@context": "https://schema.org", "@type": "LearningResource", "name": L["title"], "description": desc, "url": url,
               "inLanguage": "fr", "isAccessibleForFree": True, "educationalLevel": f"{name} · {lv['grade']}",
               "learningResourceType": L["label"], "about": "Français", "image": f"{SITE}/pages/{lid}/std/p{L['start']:03d}.webp",
               "audience": {"@type": "EducationalAudience", "educationalRole": "student"}},
              {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
                  {"@type": "ListItem", "position": 1, "name": "L’Éclair du français", "item": SITE + "/"},
                  {"@type": "ListItem", "position": 2, "name": f"Manuel {name}", "item": f"{SITE}/{lid}/"},
                  {"@type": "ListItem", "position": 3, "name": L["title"], "item": url}]}]
        body = (f'<p class="bc"><a href="{rel}">Accueil</a> › <a href="../">Manuel {esc(name)}</a> › {U} {L["unit"]}</p>'
                f'<h1>{esc(L["title"])}</h1><ul class="chips"><li>{esc(name)}</li><li>{esc(L["label"])}</li><li>{U} {L["unit"]}{" · " + esc(L["theme"]) if L["theme"] else ""}</li><li>{pages}</li></ul>'
                f'<a class="cta" href="{rel}#{lid}-p{L["start"]:03d}">📖 Ouvrir la page {pr(L["start"])} dans le {"livre" if small else "manuel"} en ligne (lecture à voix haute)</a>'
                + "".join(parts)
                + f'<section class="card list"><h2>{U} {L["unit"]} : {"tous les livres et leçons" if small else "toutes les leçons"}</h2>{sib}</section>{nav}')
        d = out / L["slug"]
        d.mkdir(parents=True, exist_ok=True)
        (d / "index.html").write_text(shell(title, desc, url, rel, body, color, ld, f"pages/{lid}/std/p{L['start']:03d}.webp"))
        urls.append(url)
        total += 1

    # sommaire du niveau
    units = ""
    for u in groups:
        items = "".join(f'<a href="{x["slug"]}/">{esc(x["label"] + " · " + x["title"] if x["title"] != x["label"] + " : " + x["theme"] else x["title"])}<span>p. {pr(x["start"])}</span></a>' for x in lessons if x["unit"] == u["n"])
        units += f'<section class="card list"><h2>{U} {u["n"]}{" · " + esc(u["title"]) if u["title"] else ""}</h2>{items}</section>'
    title = f"{'Livres' if small else 'Manuel'} de français {name} ({lv['grade']}) : {'images, comptines, jeux' if small else 'leçons, poésies, dialogues'} | L’Éclair du français"
    desc = f"Toutes les leçons du manuel de français {name} L’Éclair du français ({lv['grade']}, programme marocain) : lecture, grammaire, conjugaison, poésies, chants, dialogues et exercices corrigés, avec lecture à voix haute."
    if small:
        desc = f"Tous les livres de maternelle {name} L’Éclair du français ({lv['grade']}) : {', '.join(b['long'] for b in toc['books'])}, avec images qui parlent, jeux d’écoute et lecture à voix haute."
    ld = {"@context": "https://schema.org", "@type": "Book", "name": f"L’Éclair du français {name}", "inLanguage": "fr",
          "educationalLevel": lv["grade"], "numberOfPages": lv.get("pages"), "url": f"{SITE}/{lid}/", "image": f"{SITE}/{lv['cover']}"}
    body = (f'<p class="bc"><a href="../">Accueil</a> › Manuel {esc(name)}</p><h1>{"Livres" if small else "Manuel"} de français {esc(name)}</h1>'
            f'<ul class="chips"><li>{esc(lv["grade"])}</li><li>{lv.get("pages", "")} pages</li><li>{str(len(toc["books"])) + " livres" if small else str(len(lessons)) + " leçons"}</li></ul>'
            f'<a class="cta" href="../#{lid}">📖 {"Lire les livres" if small else "Lire le manuel"} {esc(name)} en ligne</a>{units}')
    out.mkdir(exist_ok=True)
    (out / "index.html").write_text(shell(title, desc, f"{SITE}/{lid}/", "../", body, color, ld, lv["cover"]))
    urls.insert(1, f"{SITE}/{lid}/")

(S / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                               + "".join(f"  <url><loc>{u}</loc></url>\n" for u in urls) + "</urlset>\n")
(S / "robots.txt").write_text(f"User-agent: *\nAllow: /\nDisallow: /guides/\nSitemap: {SITE}/sitemap.xml\n" if LAUNCH else
                              "# Site pas encore lancé : relancer pages_lecons.py avec LAUNCH=1 au lancement\nUser-agent: *\nDisallow: /\n")
print("pages", total, "urls", len(urls), "launch" if LAUNCH else "fermé (code + noindex)")
