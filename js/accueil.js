/* =========================================================
   MAÉ NIORD — portfolio
   NIORD → au scroll on plonge dans le O, on traverse les nuages, on descend sur l'île
   (les autres sections reviennent une par une ; l'ancienne version est dans _sauvegarde-sections/)
   ========================================================= */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* =========================================================
     1 · ACCUEIL : NIORD → zoom dans le O → la carte
     ========================================================= */
  const accueil = $("#accueil"), scene0 = $("#scene0"), nom = $("#nom"), lettreO = $("#lettreO"), base = $("#base"),
        carte = $("#carte"), plateau = $("#plateau"), monde = $("#monde"), voile = $("#voile"), nuagesEl = $("#nuages");
  let trou = null, sMax = 40, e = 0;
  // la souris (sx, sy) et sa version amortie (vx, vy), de -1 à 1
  let sx = 0, sy = 0, vx = 0, vy = 0;
  // les lettres sont étirées en hauteur, comme sur la maquette (un peu plus sur téléphone)
  let etire = 1.3;

  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add("pret")));
  // une fois l'entrée jouée, le décor suit le scroll sans retard
  setTimeout(() => document.body.classList.add("bouge"), 3200);

  function ajusterTaille() {
    nom.style.transform = "none";
    nom.style.top = "";
    nom.style.fontSize = "100px";
    const larg = nom.getBoundingClientRect().width;
    etire = scene0.clientWidth < 700 ? 1.9 : 1.04;
    nom.style.fontSize = Math.min((scene0.clientWidth * 0.91) / larg * 100, scene0.clientHeight * 0.95 / etire) + "px";
  }

  // on dessine un O dans un canvas et on cherche son trou, pixel par pixel
  function mesurerTrou() {
    const cs = getComputedStyle(nom), fs = parseFloat(cs.fontSize);
    const c = document.createElement("canvas");
    const W = Math.ceil(fs * 1.2), H = Math.ceil(fs * 1.4), by = Math.round(fs * 1.1);
    c.width = W; c.height = H;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
    x.fillText("O", 0, by);
    const m = x.measureText("O"), d = x.getImageData(0, 0, W, H).data;
    const encre = (px, py) => d[(py * W + px) * 4 + 3] > 128;
    const mx = Math.round((-m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / 2);
    const my = Math.round(by + (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2);
    let l = mx, r = mx, t = my, b = my;
    while (l > 0 && !encre(l - 1, my)) l--;
    while (r < W - 1 && !encre(r + 1, my)) r++;
    while (t > 0 && !encre(mx, t - 1)) t--;
    while (b < H - 1 && !encre(mx, b + 1)) b++;
    if (r - l < 2 || b - t < 2) { l = mx - fs * 0.06; r = mx + fs * 0.06; t = my - fs * 0.22; b = my + fs * 0.22; }

    // tout est mesuré dans le repère de la scène collante
    const ra = scene0.getBoundingClientRect(), ro = lettreO.getBoundingClientRect(), rn = nom.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(lettreO).paddingLeft) || 0;
    const ligne = base.getBoundingClientRect().top;
    trou = { cx: ro.left - ra.left + pad + (l + r + 1) / 2, cy: ligne - ra.top + ((t + b + 1) / 2 - by), w: r - l + 1, h: b - t + 1,
             base: ligne - ra.top, haut: ligne - ra.top - m.actualBoundingBoxAscent };
    nom.style.transformOrigin = `${trou.cx + ra.left - rn.left}px ${trou.cy + ra.top - rn.top}px`;
    sMax = (2 * Math.hypot(scene0.clientWidth / 2, scene0.clientHeight / 2)) / trou.w * 1.08;
  }

  /* pour que le zoom reste fluide, on n'écrit un style que s'il a vraiment changé,
     et chaque variable va sur l'élément qui s'en sert (pas sur toute la scène) */
  const deja = new WeakMap();
  function poser(el, prop, val) {
    let m = deja.get(el);
    if (!m) deja.set(el, (m = {}));
    if (m[prop] === val) return;
    m[prop] = val;
    if (prop.startsWith("--")) el.style.setProperty(prop, val); else el.style[prop] = val;
  }
  const decor = $$(".accroche, .herbe, .signature, .scrolle");
  let aCarte = -1;
  const lisse = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  /* ---------- les nuages : un seul rendu (img/nuages.png), varié à chaque copie ----------
     retourné ou non, un peu penché, plus ou moins clair : on ne voit pas que c'est le même */
  // [x %, y %, largeur en vw, numéro qui fait varier la copie] — loin du centre, ils filent sur les côtés en grossissant
  const COUCHES = [
    [[20, 30, 30, 3], [80, 64, 34, 7], [62, 18, 22, 11], [30, 74, 24, 5]],
    [[10, 58, 40, 13], [88, 34, 38, 17], [42, 82, 32, 19], [58, 14, 30, 23]],
    [[28, 46, 70, 29], [74, 54, 72, 31], [50, 88, 60, 37], [50, 10, 56, 41]],
  ];
  const couches = COUCHES.map((liste) => {
    const c = document.createElement("div");
    c.className = "couche";
    c.innerHTML = liste.map(([x, y, w, s]) => {
      const sens = s % 2 ? -1 : 1, penche = ((s * 37) % 11) - 5, clair = 0.96 + ((s * 13) % 9) / 100;
      return `<img class="nuage" src="img/nuages.png" alt="" draggable="false" style="left:${x}%;top:${y}%;width:calc(${w}vw * var(--k-nuage, 1));transform:scaleX(${sens}) rotate(${penche}deg);filter:brightness(${clair})">`;
    }).join("");
    nuagesEl.appendChild(c);
    return c;
  });

  /* ---------- la chronologie du scroll (p de 0 à 1 sur toute la section) ----------
     0 → .36   on plonge dans le O (le décor fonce vers nous, les lettres se floutent en passant)
     .22 → .66 on traverse trois couches de nuages, avec un voile blanc bref vers .47
     .46 → .82 l'île apparaît vue de haut et la caméra descend jusqu'à elle
     .82 → 1   on reste sur la carte */
  function voyage(p) {
    if (!trou) return;
    const zt = clamp(p / 0.36);
    // le début du zoom est lent (on voit le décor partir), la traversée du marron est rapide
    const vz = Math.pow(zt, 1.35);
    dessiner(vz);

    // le ciel remplace le blanc pendant qu'on plonge
    const ciel = lisse(0.12, 0.55, vz);
    poser(carte, "visibility", ciel > 0 ? "visible" : "hidden");
    poser(carte, "opacity", ciel.toFixed(3));
    // la barre devient transparente seulement une fois les lettres passées
    const auCiel = vz >= 0.97;
    if (document.body.classList.contains("au-ciel") !== auCiel) document.body.classList.toggle("au-ciel", auCiel);

    // les nuages
    let reste = false;
    couches.forEach((c, i) => {
      const z = clamp((p - (0.22 + i * 0.07)) / 0.3);
      const op = z <= 0 || z >= 1 ? 0 : Math.min(z / 0.18, 1, (1 - z) / 0.3);
      if (op > 0) reste = true;
      poser(c, "opacity", op.toFixed(3));
      poser(c, "transform", `scale(${(0.22 * Math.pow(30, z)).toFixed(4)})`);
    });
    poser(nuagesEl, "visibility", reste ? "visible" : "hidden");
    // un voile blanc bref, au plus épais des nuages : il cache l'arrivée de l'île
    const bv = Math.max(0, 1 - Math.abs(p - 0.47) / 0.075);
    poser(voile, "opacity", (bv * bv * (3 - 2 * bv) * 0.8).toFixed(3));

    // la descente vers l'île : de très haut et très inclinée, jusqu'à sa place (on la voit se redresser)
    const d = lisse(0.46, 0.82, p);
    const a = Math.round(clamp((p - 0.45) / 0.06) * 1000) / 1000;
    if (a !== aCarte || d < 1) {
      aCarte = a;
      poser(monde, "visibility", a > 0 ? "visible" : "hidden");
      poser(monde, "opacity", String(a));
      poser(monde, "transform", `translate3d(0, ${((1 - d) * 9).toFixed(2)}vh, 0) rotateX(${((1 - d) * 52).toFixed(2)}deg) scale(${lerp(0.3, 1, d).toFixed(4)})`);
    }
    const posee = d > 0.96;
    if (carte.classList.contains("ouverte") !== posee) { carte.classList.toggle("ouverte", posee); carte.inert = !posee; }
  }

  function dessiner(v) {
    if (!trou) return;
    const W = scene0.clientWidth, H = scene0.clientHeight;
    const S = Math.pow(sMax, v);
    const dx = (W / 2 - trou.cx) * v, dy = (H / 2 - trou.cy) * v;
    /* l'accueil bouge à moitié avec la souris, chaque plan à sa profondeur ;
       l'effet s'éteint dès qu'on commence à plonger dans le O */
    const k = calme ? 0 : Math.pow(1 - clamp(v / 0.12), 2);
    const mx = Math.round(vx * k * 1000) / 1000, my = Math.round(vy * k * 1000) / 1000;
    const ox = -mx * 16, oy = -my * 9;
    poser(nom, "transform", k > 0
      ? `perspective(1600px) translate3d(${(dx + ox).toFixed(1)}px, ${(dy + oy).toFixed(1)}px, 0) rotateY(${mx * 6}deg) rotateX(${-my * 4}deg) scale(${S.toFixed(4)}) scale(1, ${etire})`
      : `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${S.toFixed(4)}) scale(1, ${etire})`);
    const sortie = clamp(v / 0.3);
    decor.forEach((el) => { poser(el, "--mx", String(mx)); poser(el, "--my", String(my)); poser(el, "--sortie", sortie.toFixed(3)); });
    // le décor parti, on le retire carrément (son flou et ses ombres ne coûtent plus rien)
    if (scene0.classList.contains("plonge") !== (sortie >= 1)) scene0.classList.toggle("plonge", sortie >= 1);

    poser(nom, "visibility", v >= 0.999 ? "hidden" : "visible");
    // les lettres se floutent en passant tout près, comme trop près de l'objectif
    // (le flou est appliqué avant l'agrandissement : on le divise par S pour qu'il reste mesuré à l'écran)
    const flou = calme ? 0 : 9 * lisse(0.45, 0.92, v);
    poser(nom, "filter", flou > 0.05 ? `blur(${(flou / S).toFixed(3)}px)` : "none");
  }

  /* on assemble l'accueil autour des lettres : la phrase juste au-dessus,
     la crête de l'herbe aux deux tiers des lettres, la signature posée sur la crête */
  const herbe = $(".herbe");
  function assembler() {
    const W = scene0.clientWidth, H = scene0.clientHeight, petit = W < 700;
    const etirer = (y) => trou.cy + (y - trou.cy) * etire;   // les lettres sont étirées autour du trou du O
    const cible = petit ? H * 0.3 : Math.max(H * 0.27, 215);
    nom.style.top = parseFloat(getComputedStyle(nom).top) + (cible - etirer(trou.haut)) + "px";
    mesurerTrou();
    const haut = etirer(trou.haut), bas = etirer(trou.base);
    const crete = haut + (bas - haut) * (petit ? 0.82 : 0.66);
    // l'image d'herbe : sa crête est à 22 % de sa hauteur, et elle doit toucher le bas de l'écran
    const ratio = 502 / 1441, CRETE = 0.22;
    let larg = Math.max(W * 1.08, 800);   // un peu de marge sur les côtés : l'herbe glisse avec la souris
    larg = Math.max(larg, (H - crete) / (1 - CRETE) / ratio + 4);
    scene0.style.setProperty("--lettres-haut", haut + "px");
    scene0.style.setProperty("--crete", crete + "px");
    scene0.style.setProperty("--herbe-larg", larg + "px");
    scene0.style.setProperty("--herbe-haut", crete - larg * ratio * CRETE + "px");
  }
  function preparer() { ajusterTaille(); mesurerTrou(); assembler(); voyage(e); }

  // e : où on en est dans la section (0 en haut, 1 en bas), suivi avec un léger amorti
  function progression() {
    const r = accueil.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - innerHeight));
  }
  function majZoom() {
    const cible = progression();
    e = calme ? cible : lerp(e, cible, 0.14);
    if (Math.abs(e - cible) < 0.0003) e = cible;
    voyage(e);
  }

  // les liens du menu et de la carte descendent à la section
  $$("[data-aller]").forEach((a) => a.addEventListener("click", (ev) => {
    ev.preventDefault();
    fermerZone(true);
    const cible = $(a.getAttribute("href"));   // les sections arrivent petit à petit
    if (cible) cible.scrollIntoView({ behavior: calme ? "auto" : "smooth" });
  }));
  // le logo ramène tout en haut, sur NIORD
  $("#logo").addEventListener("click", (ev) => { ev.preventDefault(); fermerZone(true); scrollTo({ top: 0, behavior: calme ? "auto" : "smooth" }); });

  /* =========================================================
     LES ZONES : un dessin de la carte ouvre sa page, en cercle depuis le dessin
     ========================================================= */
  let zoneOuverte = null, declencheur = null, minuteZone = 0;
  function ouvrirZone(id, depuis) {
    const z = $("#zone-" + id);
    if (!z) return;
    if (zoneOuverte && zoneOuverte !== z) fermerZone(true);
    clearTimeout(minuteZone);
    const r = depuis ? depuis.getBoundingClientRect() : null;
    z.style.setProperty("--ox", r ? `${r.left + r.width / 2}px` : "50%");
    z.style.setProperty("--oy", r ? `${r.top + r.height / 2}px` : "50%");
    z.hidden = false; z.scrollTop = 0;
    document.documentElement.classList.add("verrou");
    zoneOuverte = z; declencheur = depuis;
    if (id === "competences") preparerCompet();
    if (id === "experiences") preparerBiblio();
    if (id === "projets") preparerGalerie();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      z.classList.add("ouvert");
      if (id === "competences") tracerFils(true);
      if (id === "experiences") { clearTimeout(minuteLivre); minuteLivre = setTimeout(() => ouvrirLivre(livreOuvert < 0 ? 0 : livreOuvert), calme ? 0 : 1100); }
    }));
    // si les polices des blocs n'étaient pas encore là, on remesure une fois chargées
    if (id === "competences" && document.fonts) document.fonts.ready.then(() => {
      if (zoneOuverte === z) { preparerCompet(); tracerFils(z.classList.contains("ouvert")); }
    });
    setTimeout(() => $("h2", z).focus({ preventScroll: true }), 500);
  }
  function fermerZone(net = false) {
    if (!zoneOuverte) return;
    const z = zoneOuverte;
    zoneOuverte = null;
    z.classList.remove("ouvert");
    if (z.id === "zone-experiences") { clearTimeout(minuteLivre); fermerLivres(); livreOuvert = -1; }
    if (z.id === "zone-projets") sortirProjet(true);
    $$(".vu", z).forEach((g) => g.classList.remove("vu"));
    document.documentElement.classList.remove("verrou");
    const cacher = () => { if (zoneOuverte !== z) z.hidden = true; };
    if (net || calme) cacher(); else minuteZone = setTimeout(cacher, 950);
    if (!net && declencheur) declencheur.focus({ preventScroll: true });
  }
  $$("[data-zone]").forEach((a) => a.addEventListener("click", (ev) => { ev.preventDefault(); ouvrirZone(a.dataset.zone, a); }));
  $$("[data-fermer]").forEach((b) => b.addEventListener("click", () => fermerZone()));
  addEventListener("keydown", (ev) => { if (ev.key === "Escape") fermerZone(); });

  /* ---------- Projets : la galerie du château ---------- */
  // Pour chaque projet : complète les textes et ajoute tes visuels dans imgs (src = chemin de l'image)
  const PROJETS = [
    {
      titre: "A'l West Fest", sous: "Identité d'un festival multimédia", type: "Identité visuelle", annee: "",
      texte: ["Création de l'identité visuelle d'un festival multimédia."],
      infos: [["Type", "Identité visuelle"]],
      imgs: [], fond: "#3f63a8", rond: "#f08a2c",
    },
    {
      titre: "Le voyage d'une œuvre", sous: "Magazine d'exposition", type: "Édition & print", annee: "",
      texte: ["Conception d'un magazine d'exposition."],
      infos: [["Type", "Édition & print"]],
      imgs: [], fond: "#f08a2c", rond: "#6b2a0c",
    },
    {
      titre: "Site de location", sous: "Conception d'un site de réservation", type: "Web / UI-UX", annee: "",
      texte: ["Conception d'un site de réservation."],
      infos: [["Type", "Web / UI-UX"]],
      imgs: [], fond: "#55701f", rond: "#7ea83a",
    },
    {
      titre: "La Diff'", sous: "Documentaire de 3 minutes", type: "Audiovisuel", annee: "",
      texte: ["Un documentaire de 3 minutes : repérage, tournage et interview, puis montage."],
      infos: [["Type", "Audiovisuel"], ["Format", "Documentaire de 3 minutes"]],
      imgs: [
        { src: "img/projets/la_diff.jpg", alt: "Le tournage de La Diff' dans l'atelier vélo" },
        { src: "img/web/IMG_1692.jpg", alt: "Installation de la caméra dans l'atelier" },
        { src: "img/web/IMG_1695.jpg", alt: "Tournage pendant la réparation d'un vélo" },
        { src: "img/web/tournage_2.jpg", alt: "L'interview" },
      ],
      fond: "#6b2a4c",
    },
    {
      titre: "Votre projet ?", sous: "Le prochain tableau", type: "À imaginer ensemble", annee: "", futur: true,
      texte: [
        "Ce cadre attend encore son tableau.",
        "Je cherche un stage en <strong>communication et gestion de projet événementiel</strong>, du 5 avril au 18 juin.",
        `<a href="mailto:contact@ton-domaine.fr">Accrochons-le ensemble →</a>`,
      ],
      infos: [["Quand", "Du 5 avril au 18 juin"]],
      imgs: [],
    },
  ];
  const galerie = $("#galerie"), piste = $("#galeriePiste"), projet = $("#projet"), projetVisuel = $("#projetVisuel"), projetTexte = $("#projetTexte");
  const zoneProjets = $("#zone-projets");
  // des tailles et des hauteurs un peu différentes, comme un vrai accrochage
  const ACCROCHE = [{ h: 1, corde: 9 }, { h: .82, corde: 5 }, { h: .94, corde: 12 }, { h: .86, corde: 6 }, { h: .78, corde: 10 }];
  const toileHTML = (p, grande = false) => {
    if (p.imgs.length) {
      if (!grande) return `<img src="${p.imgs[0].src}" alt="" loading="lazy" draggable="false" style="--pos:${p.imgs[0].pos || "50% 50%"}">`;
      return `<span class="carrousel" data-n="${p.imgs.length}">${p.imgs.map((m, k) => `<img class="${k ? "" : "vue"}" src="${m.src}" alt="${m.alt}" style="--pos:${m.pos || "50% 50%"}" draggable="false">`).join("")}
        ${p.imgs.length > 1 ? `<span class="carrousel__nav"><button type="button" class="carrousel__fleche" data-sens="-1" aria-label="Image précédente">←</button><span class="carrousel__points">${p.imgs.map((_, k) => `<i class="${k ? "" : "vue"}"></i>`).join("")}</span><button type="button" class="carrousel__fleche" data-sens="1" aria-label="Image suivante">→</button></span>` : ""}</span>`;
    }
    if (p.futur) return `<span class="toile--texte"><strong>${p.titre}</strong></span>`;
    return `<span class="toile--texte"><small>${p.type}</small><strong>${p.titre}</strong><small>${p.sous}</small></span>`;
  };
  piste.innerHTML = PROJETS.map((p, i) => {
    const a = ACCROCHE[i % ACCROCHE.length];
    return `<button type="button" class="tableau" role="listitem" data-p="${i}" aria-label="${p.titre}, ${p.type}. Entrer dans le projet"
        style="--i:${i};--th:calc(var(--th0) * ${a.h});--corde:calc(var(--th0) * ${a.corde / 100 * 3});--souple:${(0.8 + (i % 3) * .2).toFixed(2)}">
      <svg class="tableau__corde" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 100 L50 0 L100 100"/></svg>
      <i class="tableau__clou" aria-hidden="true"></i>
      <span class="tableau__cadre"><span class="tableau__toile${p.futur ? " toile--vide" : ""}" style="--fond:${p.fond || "#f4f1ec"};--rond:${p.rond || "rgba(255,255,255,.16)"}">${toileHTML(p)}</span><img class="tableau__dore" src="img/cadre_photo.png" alt="" draggable="false"></span>
      <span class="tableau__cartel"><strong>${p.titre}</strong><small>${p.type}</small></span>
    </button>`;
  }).join("");
  const tableaux = $$(".tableau", piste);

  // le défilement de côté : la molette, le glisser, les flèches ; les tableaux se balancent un peu
  let gx = 0, gCible = 0, gMax = 0, gAnim = 0, balance = 0, dansProjet = -1;
  function preparerGalerie() {
    const rail = parseFloat(getComputedStyle($(".cimaise", galerie)).top);
    const bas = innerHeight - rail - (innerWidth <= 900 ? 120 : 150);   // la place sous la cimaise
    const th0 = Math.max(170, Math.min(innerWidth <= 900 ? innerWidth * .62 : 440, bas / 1.32));
    galerie.style.setProperty("--th0", th0 + "px");
    gMax = Math.max(0, piste.scrollWidth - innerWidth);
    gCible = Math.min(gCible, gMax);
    animerGalerie();
  }
  function animerGalerie() { if (!gAnim) gAnim = requestAnimationFrame(pasGalerie); }
  function pasGalerie() {
    gAnim = 0;
    const avant = gx;
    gx = calme ? gCible : lerp(gx, gCible, .1);
    if (Math.abs(gx - gCible) < .3) gx = gCible;
    const v = gx - avant;
    balance = lerp(balance, Math.max(-7, Math.min(7, -v * .35)), .12);
    if (Math.abs(balance) < .01 && gx === gCible) balance = 0;
    piste.style.transform = `translate3d(${-gx}px,0,0)`;
    piste.style.setProperty("--balance", balance.toFixed(3));
    const pr = gMax ? gx / gMax : 0;
    $("#galerieBarre").style.width = `${20 + pr * 80}%`;
    const milieu = gx + innerWidth / 2;
    let proche = 0, d = Infinity;
    tableaux.forEach((t, i) => { const c = t.offsetLeft + t.offsetWidth / 2 + piste.offsetLeft, e = Math.abs(c - milieu); if (e < d) { d = e; proche = i; } });
    $("#galerieCompteur").textContent = `${String(proche + 1).padStart(2, "0")} / ${String(tableaux.length).padStart(2, "0")}`;
    if (gx !== gCible || balance !== 0) animerGalerie();
  }
  zoneProjets.addEventListener("wheel", (ev) => {
    if (dansProjet >= 0) return;          // dans un projet, la page défile normalement
    ev.preventDefault();
    gCible = Math.max(0, Math.min(gMax, gCible + (Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : ev.deltaY)));
    animerGalerie();
  }, { passive: false });
  // glisser avec la souris ou le doigt
  let glisse = null;
  galerie.addEventListener("pointerdown", (ev) => { if (dansProjet < 0) glisse = { x: ev.clientX, c: gCible, bouge: false }; });
  addEventListener("pointermove", (ev) => {
    if (!glisse) return;
    const dx = ev.clientX - glisse.x;
    if (Math.abs(dx) > 6) glisse.bouge = true;
    if (glisse.bouge) { gCible = Math.max(0, Math.min(gMax, glisse.c - dx * 1.3)); animerGalerie(); }
  });
  addEventListener("pointerup", () => { setTimeout(() => (glisse = null), 0); });
  // un tableau qui reçoit le focus au clavier vient au centre
  tableaux.forEach((t) => t.addEventListener("focus", () => {
    if (dansProjet >= 0) return;
    gCible = Math.max(0, Math.min(gMax, t.offsetLeft + piste.offsetLeft + t.offsetWidth / 2 - innerWidth / 2)); animerGalerie();
  }));

  // entrer dans un tableau : la galerie zoome jusqu'à ce que la toile remplisse l'écran, puis la page du projet se pose
  function remplirProjet(i) {
    const p = PROJETS[i];
    projet.style.setProperty("--fond", p.fond || "#f4f1ec");
    projetVisuel.className = "projet__visuel" + (p.futur ? " toile--vide" : "");
    projetVisuel.style.setProperty("--rond", p.rond || "rgba(255,255,255,.16)");
    projetVisuel.style.setProperty("--th", "60vh");
    projetVisuel.innerHTML = toileHTML(p, true);
    const prec = (i - 1 + PROJETS.length) % PROJETS.length, suiv = (i + 1) % PROJETS.length;
    projetTexte.innerHTML = `
      <button type="button" class="projet__retour" data-galerie><span aria-hidden="true">←</span> Retour à la galerie</button>
      <p class="projet__type">${p.type}${p.annee ? " · " + p.annee : ""}</p>
      <h3 class="projet__titre" id="projetTitre" tabindex="-1">${p.titre}</h3>
      <p class="projet__sous">${p.sous}</p>
      <div class="projet__desc">${p.texte.map((t) => `<p>${t}</p>`).join("")}</div>
      ${p.infos.length ? `<dl class="projet__infos">${p.infos.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>` : ""}
      <nav class="projet__suite" aria-label="Autres projets">
        <button type="button" data-aller-projet="${prec}">← ${PROJETS[prec].titre}</button>
        <button type="button" data-aller-projet="${suiv}">${PROJETS[suiv].titre} →</button>
      </nav>`;
    $("[data-galerie]", projetTexte).addEventListener("click", () => sortirProjet());
    $$("[data-aller-projet]", projetTexte).forEach((b) => b.addEventListener("click", () => changerProjet(+b.dataset.allerProjet)));
    const car = $(".carrousel", projetVisuel);
    if (car) {
      $$(".carrousel__fleche", car).forEach((b) => b.addEventListener("click", (ev) => { ev.stopPropagation(); tourner(car, +b.dataset.sens); }));
      $$(".carrousel__points i", car).forEach((pt, j) => pt.addEventListener("click", (ev) => { ev.stopPropagation(); tourner(car, 0, j); }));
      car.addEventListener("click", (ev) => { if (car.dataset.n > 1 && !ev.target.closest(".carrousel__nav")) tourner(car, 1); });
    }
  }
  function entrerProjet(i) {
    if (dansProjet >= 0) return;
    dansProjet = i;
    const t = tableaux[i], r = $(".tableau__toile", t).getBoundingClientRect(), g = galerie.getBoundingClientRect();
    const s = Math.max(innerWidth / r.width, innerHeight / r.height) * 1.04;
    const cx = r.left + r.width / 2 - g.left, cy = r.top + r.height / 2 - g.top;
    galerie.style.transformOrigin = `${cx}px ${cy}px`;
    galerie.classList.add("zoom");
    galerie.style.transform = `translate(${innerWidth / 2 - (r.left + r.width / 2)}px, ${innerHeight / 2 - (r.top + r.height / 2)}px) scale(${s})`;
    zoneProjets.classList.add("dedans");
    remplirProjet(i);
    setTimeout(() => {
      if (dansProjet !== i) return;
      projet.hidden = false; projet.scrollTop = 0;
      requestAnimationFrame(() => requestAnimationFrame(() => projet.classList.add("pose")));
      setTimeout(() => $("#projetTitre")?.focus({ preventScroll: true }), 700);
    }, calme ? 0 : 1000);
  }
  function sortirProjet(net = false) {
    if (dansProjet < 0) return;
    const i = dansProjet;
    dansProjet = -1;
    projet.classList.remove("pose");
    const fini = () => {
      projet.hidden = true;
      galerie.style.transform = "";
      zoneProjets.classList.remove("dedans");
      if (!net) setTimeout(() => tableaux[i].focus({ preventScroll: true }), 900);
    };
    if (net || calme) { galerie.classList.remove("zoom"); fini(); return; }
    setTimeout(fini, 380);
  }
  function changerProjet(i) {
    projet.classList.remove("pose");
    setTimeout(() => {
      remplirProjet(i); dansProjet = i; projet.scrollTop = 0;
      // la galerie, derrière, se recentre sur le nouveau tableau (on la verra en sortant)
      galerie.classList.remove("zoom"); galerie.style.transform = "";
      const t = tableaux[i];
      gCible = gx = Math.max(0, Math.min(gMax, t.offsetLeft + piste.offsetLeft + t.offsetWidth / 2 - innerWidth / 2));
      piste.style.transform = `translate3d(${-gx}px,0,0)`;
      const r = $(".tableau__toile", t).getBoundingClientRect(), g = galerie.getBoundingClientRect();
      const s = Math.max(innerWidth / r.width, innerHeight / r.height) * 1.04;
      galerie.style.transformOrigin = `${r.left + r.width / 2 - g.left}px ${r.top + r.height / 2 - g.top}px`;
      galerie.style.transform = `translate(${innerWidth / 2 - (r.left + r.width / 2)}px, ${innerHeight / 2 - (r.top + r.height / 2)}px) scale(${s})`;
      requestAnimationFrame(() => { galerie.classList.add("zoom"); projet.classList.add("pose"); });
    }, calme ? 0 : 420);
  }
  tableaux.forEach((t, i) => t.addEventListener("click", () => { if (glisse && glisse.bouge) return; entrerProjet(i); }));
  // Échap dans un projet : on revient à la galerie (et pas à la carte)
  addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && dansProjet >= 0 && zoneOuverte === zoneProjets) { ev.stopImmediatePropagation(); sortirProjet(); }
    if (zoneOuverte === zoneProjets && dansProjet < 0 && (ev.key === "ArrowRight" || ev.key === "ArrowLeft")) {
      ev.preventDefault(); gCible = Math.max(0, Math.min(gMax, gCible + (ev.key === "ArrowRight" ? 1 : -1) * innerWidth * .45)); animerGalerie();
    }
  }, true);
  addEventListener("resize", () => { if (zoneOuverte === zoneProjets) preparerGalerie(); });

  /* ---------- Expériences : l'étagère ---------- */
  const EXPERIENCES = [
    {
      titre: "Le CCAS", sous: "Mairie du Relecq-Kerhuon", dos: "CCAS", an: "2024",
      texte: [
        "Mon histoire commence au Centre Communal d'Action Sociale de la mairie du Relecq-Kerhuon.",
        "J'y ai mis en page la plaquette qui présente les dispositifs de la commune autour du handicap : une communication claire, pensée pour être accessible à tous.",
        "<strong>Ce que j'en retiens :</strong> un document accessible se pense dès le départ.",
      ],
      infos: [["Quand", "Juillet 2024"], ["Rôle", "Employée saisonnière"], ["Où", "Le Relecq-Kerhuon"], ["Compétences", "Mise en page, accessibilité"], ["Outil", "InDesign"]],
      // les photos du carrousel : ajoute-en autant que tu veux (pos = quelle partie de l'image on garde)
      couv: { imgs: [
        { src: "img/web/brochure1.jpg", pos: "100% 50%", alt: "La plaquette « Handicap, inclusion et accessibilité », recto" },
        { src: "img/web/brochure2.jpg", pos: "0% 50%", alt: "La plaquette, verso" },
      ] },
      c: "#f9dccd", t: "#6b2a0c",
    },
    {
      titre: "Le service communication", sous: "Mairie du Relecq-Kerhuon", dos: "Service com", an: "2025",
      texte: [
        "Retour à la mairie, cette fois côté communication.",
        "J'ai créé des affiches, des flyers, des logos et le livret des associations de la ville.",
        "J'ai aussi mis à jour et géré les contenus du site web de la ville.",
        "<strong>Ce que j'en retiens :</strong> une communication publique doit parler à tout le monde.",
      ],
      infos: [["Quand", "Février 2025"], ["Rôle", "Stagiaire"], ["Où", "Le Relecq-Kerhuon"], ["Compétences", "Création graphique, contenus web"], ["Outils", "Suite Adobe"]],
      couv: { imgs: [
        { src: "img/web/livret1.jpg", alt: "La couverture du livret des associations kerhorres" },
        { src: "img/web/livret2.jpg", alt: "Une page intérieure du livret" },
        { src: "img/web/service-com.jpg", pos: "42% 50%", alt: "Mon poste au service communication" },
      ] },
      c: "#f08a2c", t: "#fff",
    },
    {
      titre: "Crédit Mutuel Arkéa", sous: "Échanges flux interbancaires", dos: "Arkéa", an: "2026",
      texte: [
        "Un univers bien différent : la banque.",
        "J'ai participé au fonctionnement quotidien des échanges interbancaires du service.",
        "J'ai aussi conçu une première version d'un Google Site interne pour présenter le service.",
        "<strong>Ce que j'en retiens :</strong> comprendre vite un service pour savoir le présenter.",
      ],
      infos: [["Quand", "Juillet – août 2026"], ["Rôle", "Employée saisonnière"], ["Service", "Échanges flux interbancaires"], ["Qualités", "Rigueur, adaptabilité, esprit d'équipe"]],
      couv: { texte: "Crédit<br>Mutuel<br>Arkéa", petit: "Été 2026" },
      c: "#6b2a0c", t: "#f9dccd",
    },
    {
      titre: "Votre structure ?", sous: "Le prochain chapitre", dos: "À écrire", an: "?",
      texte: [
        "La suite de l'histoire n'est pas encore écrite.",
        "Je cherche un stage en <strong>communication et gestion de projet événementiel</strong>, du 5 avril au 18 juin.",
        "Un festival, une salle, une agence, une collectivité : si votre prochain événement a besoin d'une paire de mains organisée, écrivons le prochain chapitre.",
        `<a href="mailto:contact@ton-domaine.fr">Écrire la suite avec moi →</a>`,
      ],
      infos: [["Quand", "Du 5 avril au 18 juin"], ["Rôle", "Stagiaire en communication"], ["Où", "Festival, salle, agence, collectivité…"]],
      couv: { vide: "À écrire ensemble…" },
      c: "#fff", t: "#6b2a0c", futur: true,
    },
  ];
  const etagere = $("#etagere"), biblio = $("#biblio"), biblioFiche = $("#biblioFiche");
  let livreOuvert = -1, minuteLivre = 0;
  // les autres livres de l'étagère : des dos typographiés avec ce que je fais et ce que j'utilise
  const MOTS = ["Communication", "Événementiel", "Création graphique", "Vidéo", "Gestion de projet", "BUT MMI", "IUT de Lannion", "Mise en page",
    "Illustrator", "Photoshop", "InDesign", "Canva", "Figma", "Premiere Pro", "DaVinci Resolve", "Notion", "WordPress", "Réseaux sociaux",
    "Brest", "Lannion", "English C1", "Print & digital", "Affiches", "Montage", "Interview", "Charte graphique", "Deutsch A2", "Flyers"];
  const TEINTES = [["#ffffff", "#2a1d15"], ["#f6f3ee", "#2a1d15"], ["#fdf5ee", "#6b2a0c"], ["#ebe7e1", "#2a1d15"], ["#ffffff", "#f08a2c"],
    ["#2a1d15", "#ffffff"], ["#f08a2c", "#ffffff"], ["#6b2a0c", "#f9dccd"], ["#55701f", "#f6f3ee"], ["#f9dccd", "#6b2a0c"],
    ["#7ea83a", "#ffffff"], ["#ffffff", "#55701f"], ["#c6aea2", "#ffffff"], ["#f6f3ee", "#c0532a"], ["#fbe4d7", "#2a1d15"]];
  const FAMILLES = ["a", "b", "c", "d", "e", "f"];
  let graine = 11;
  const hasard = () => ((graine = (graine * 16807) % 2147483647) - 1) / 2147483646;
  let mot = 0;
  const livresDecor = (n) => Array.from({ length: n }, () => {
    const [c, t] = TEINTES[Math.floor(hasard() * TEINTES.length)];
    const fam = FAMILLES[Math.floor(hasard() * FAMILLES.length)];
    const w = Math.round(22 + hasard() * 22);
    const grand = fam === "a" || fam === "f";
    return { decor: true, c, t, w, fam, k: 0.72 + hasard() * 0.26, prio: hasard(), mot: MOTS[mot++ % MOTS.length],
      fs: Math.round(w * (grand ? 0.66 : fam === "b" ? 0.3 : 0.42)), al: hasard() < .55 ? "center" : "flex-start",
      ht: 4 + hasard() * 6, marque: hasard() < .6 };
  });
  // l'ordre de l'étagère, de 2023 à aujourd'hui : quelques livres, une expérience, etc.
  const RANGEE = [...livresDecor(6), 0, ...livresDecor(6), 1, ...livresDecor(7), 2, ...livresDecor(6), 3, ...livresDecor(5)];
  const ficheHTML = (x) => `<div class="fiche">
      <h3 class="fiche__titre">${x.titre}<em>${x.sous}</em></h3>
      <div class="fiche__texte">${x.texte.map((t) => `<p>${t}</p>`).join("")}</div>
      <dl class="fiche__infos">${x.infos.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
    </div>`;
  etagere.innerHTML = RANGEE.map((r, i) => {
    if (typeof r !== "number") {
      return `<span class="livre livre--decor" aria-hidden="true" data-prio="${r.prio.toFixed(3)}" style="--i:${i};--w:${r.w}px;--k:${r.k.toFixed(3)};--c:${r.c};--t:${r.t}">
        <span class="livre__dos"><span class="livre__txt dos-${r.fam}" style="--fs:${r.fs}px;--al:${r.al};--ht:${r.ht.toFixed(1)}%">${r.mot}</span>${r.marque ? '<i class="livre__marque"></i>' : ""}</span></span>`;
    }
    const x = EXPERIENCES[r];
    const imgs = x.couv.imgs || [];
    const couv = imgs.length ? `<span class="carrousel" data-n="${imgs.length}">
          ${imgs.map((m, k) => `<img class="${k ? "" : "vue"}" src="${m.src}" alt="${m.alt}" style="--pos:${m.pos || "50% 50%"}" loading="lazy" draggable="false">`).join("")}
          ${imgs.length > 1 ? `<span class="carrousel__nav">
            <button type="button" class="carrousel__fleche" data-sens="-1" aria-label="Photo précédente">←</button>
            <span class="carrousel__points">${imgs.map((_, k) => `<i class="${k ? "" : "vue"}"></i>`).join("")}</span>
            <button type="button" class="carrousel__fleche" data-sens="1" aria-label="Photo suivante">→</button>
          </span>` : ""}
        </span>`
      : x.couv.texte ? `<span class="couv--texte"><strong>${x.couv.texte}</strong><small>${x.couv.petit}</small></span>`
      : `<span class="couv--texte"><strong>${x.couv.vide}</strong></span>`;
    return `<div class="livre livre--exp" role="listitem" data-exp="${r}"
        style="--i:${i};--w:${x.futur ? 48 : 56}px;--k:${x.futur ? .88 : [.98, .94, 1][r]};--c:${x.c};--t:${x.t}">
        <button type="button" class="livre__dos" aria-label="${x.titre}" aria-expanded="false" ${x.futur ? 'style="outline:1.5px dashed var(--rose-3);outline-offset:-5px"' : ""}><span class="livre__txt dos-a" style="--fs:24px;--ht:9%;--hb:13%">${x.dos}</span><span class="livre__an">${x.an}</span></button>
        <span class="livre__face"><span class="livre__couv${x.couv.vide ? " couv--vide" : ""}">${couv}</span><span class="livre__fiche">${ficheHTML(x)}<span class="fiche__barre" aria-hidden="true"><i></i></span></span></span>
      </div>`;
  }).join("");
  const livres = $$(".livre--exp", etagere), decors = $$(".livre--decor", etagere);

  // la fine barre noire à droite du texte : elle suit la lecture
  function majBarre(l) {
    const f = $(".fiche", l), b = $(".fiche__barre", l);
    if (!f || !b) return;
    const utile = f.scrollHeight > f.clientHeight + 4;
    b.classList.toggle("utile", utile);
    if (!utile) return;
    const h = f.clientHeight / f.scrollHeight, p = f.scrollTop / (f.scrollHeight - f.clientHeight);
    const i = $("i", b); i.style.height = h * 100 + "%"; i.style.top = p * (1 - h) * 100 + "%";
  }
  livres.forEach((l) => $(".fiche", l).addEventListener("scroll", () => majBarre(l), { passive: true }));

  // les tailles : la hauteur des livres suit l'écran ; on retire des livres tant que l'étagère déborde
  function preparerBiblio() {
    const tel = innerWidth <= 900;
    const hm = tel ? Math.min(230, innerHeight * .34) : Math.max(220, Math.min(340, innerHeight * .4, (innerHeight - 330) * .95));
    const ch = hm * .86, cw = ch * .72, fw = tel ? 0 : Math.max(230, Math.min(310, innerWidth * .2));
    biblio.style.setProperty("--hm", hm + "px"); biblio.style.setProperty("--ch", ch + "px");
    biblio.style.setProperty("--cw", cw + "px"); biblio.style.setProperty("--fw", fw + "px");
    const cs = getComputedStyle(etagere), place = etagere.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const gap = parseFloat(cs.columnGap) || 2;
    const larg = (el) => parseFloat(el.style.getPropertyValue("--w"));
    let visibles = [...livres, ...decors];
    decors.forEach((d) => (d.hidden = false));
    const besoin = () => visibles.reduce((s, el) => s + larg(el) + gap, 0) + cw + fw - 56;
    const parPrio = [...decors].sort((a, b) => a.dataset.prio - b.dataset.prio);
    while (besoin() > place && parPrio.length) { const d = parPrio.shift(); d.hidden = true; visibles = visibles.filter((v) => v !== d); }
    if (livreOuvert >= 0) majBarre(livres[livreOuvert]);
  }
  function ouvrirLivre(n) {
    n = Math.max(0, Math.min(livres.length - 1, n));
    if (n === livreOuvert && livres[n].classList.contains("ouvert")) return;
    livres.forEach((l, i) => { l.classList.toggle("ouvert", i === n); $(".livre__dos", l).setAttribute("aria-expanded", i === n); });
    livreOuvert = n;
    const f = $(".fiche", livres[n]); f.scrollTop = 0;
    setTimeout(() => majBarre(livres[n]), 800);
    biblioFiche.innerHTML = ficheHTML(EXPERIENCES[+livres[n].dataset.exp]);
    if (innerWidth <= 900) { const l = livres[n]; etagere.scrollTo({ left: l.offsetLeft - etagere.clientWidth / 2 + l.offsetWidth / 2, behavior: calme ? "auto" : "smooth" }); }
  }
  function fermerLivres() { livres.forEach((l) => { l.classList.remove("ouvert"); $(".livre__dos", l).setAttribute("aria-expanded", "false"); }); }
  // survoler un dos l'ouvre (après un court instant, pour ne pas tout ouvrir en passant) ; cliquer l'ouvre tout de suite
  let survol = 0;
  livres.forEach((l, i) => {
    l.addEventListener("click", (ev) => { if (ev.target.closest(".carrousel__nav")) return; clearTimeout(minuteLivre); clearTimeout(survol); ouvrirLivre(i); });
    l.addEventListener("pointerenter", (ev) => {
      if (ev.pointerType !== "mouse" || !zoneOuverte) return;
      clearTimeout(survol); survol = setTimeout(() => { clearTimeout(minuteLivre); ouvrirLivre(i); }, 160);
    });
    l.addEventListener("pointerleave", () => clearTimeout(survol));
  });
  // le carrousel de la couverture : les flèches, les points, ou un clic sur la photo
  function tourner(car, sens, vers) {
    const imgs = $$("img", car), pts = $$(".carrousel__points i", car);
    const k = imgs.findIndex((m) => m.classList.contains("vue"));
    const n = vers ?? (k + sens + imgs.length) % imgs.length;
    if (n === k) return;
    car.style.setProperty("--sens", n > k ? 1 : -1);
    imgs.forEach((m, j) => { m.classList.toggle("vue", j === n); m.classList.toggle("part", j === k); });
    pts.forEach((p, j) => p.classList.toggle("vue", j === n));
  }
  $$(".carrousel").forEach((car) => {
    $$(".carrousel__fleche", car).forEach((b) => b.addEventListener("click", (ev) => { ev.stopPropagation(); tourner(car, +b.dataset.sens); }));
    $$(".carrousel__points i", car).forEach((p, j) => p.addEventListener("click", (ev) => { ev.stopPropagation(); tourner(car, 0, j); }));
    car.addEventListener("click", (ev) => { if (car.closest(".ouvert") && car.dataset.n > 1 && !ev.target.closest(".carrousel__nav")) tourner(car, 1); });
  });

  // scroller : on lit d'abord le texte du livre ouvert ; arrivé au bout, on passe au livre suivant
  let accu = 0, attente = 0;
  $("#zone-experiences").addEventListener("wheel", (ev) => {
    if (innerWidth <= 900) return;
    ev.preventDefault();
    const d = Math.abs(ev.deltaY) >= Math.abs(ev.deltaX) ? ev.deltaY : ev.deltaX;
    const now = performance.now();
    const f = livreOuvert >= 0 && livres[livreOuvert].classList.contains("ouvert") ? $(".fiche", livres[livreOuvert]) : null;
    const reste = f ? (d > 0 ? f.scrollHeight - f.clientHeight - f.scrollTop : f.scrollTop) : 0;
    if (f && reste > 1) { f.scrollTop += d; accu = 0; attente = now + 380; return; }
    if (now < attente) return;
    accu += d;
    if (Math.abs(accu) > 50) {
      clearTimeout(minuteLivre);
      const avant = livreOuvert;
      ouvrirLivre(livreOuvert + Math.sign(accu));
      if (d < 0 && livreOuvert !== avant) { const g = $(".fiche", livres[livreOuvert]); requestAnimationFrame(() => (g.scrollTop = 0)); }
      accu = 0; attente = now + 700;
    }
  }, { passive: false });
  addEventListener("keydown", (ev) => {
    if (!zoneOuverte || zoneOuverte.id !== "zone-experiences") return;
    if (ev.key === "ArrowRight") { ev.preventDefault(); ouvrirLivre(livreOuvert + 1); $(".livre__dos", livres[livreOuvert]).focus({ preventScroll: true }); }
    if (ev.key === "ArrowLeft") { ev.preventDefault(); ouvrirLivre(livreOuvert - 1); $(".livre__dos", livres[livreOuvert]).focus({ preventScroll: true }); }
  });
  // sur téléphone : glisser le doigt vers la gauche / la droite
  let tx0 = null;
  etagere.addEventListener("touchstart", (ev) => { tx0 = ev.touches[0].clientX; }, { passive: true });
  etagere.addEventListener("touchend", (ev) => {
    if (tx0 === null) return;
    const dx = ev.changedTouches[0].clientX - tx0; tx0 = null;
    if (Math.abs(dx) > 40) ouvrirLivre(livreOuvert + (dx < 0 ? 1 : -1));
  });
  addEventListener("resize", () => { if (zoneOuverte && zoneOuverte.id === "zone-experiences") preparerBiblio(); });

  /* ---------- Compétences ---------- */
  // les pastilles des logiciels : une fleur à festons, comme sur la maquette
  const feston = (() => {
    let d = "";
    for (let k = 0; k <= 120; k++) {
      const a = (k / 120) * Math.PI * 2, r = 44 + 3.6 * Math.cos(a * 11);
      d += (k ? "L" : "M") + (50 + r * Math.cos(a)).toFixed(2) + " " + (50 + r * Math.sin(a)).toFixed(2);
    }
    return d + "Z";
  })();
  const FONCE = "#55701f", CLAIR = "#7ea83a", ORANGE = "#f08a2c";
  const txt = (t, taille = 34) => `<text x="50" y="51" text-anchor="middle" dominant-baseline="central" font-family="Archivo, sans-serif" font-weight="800" font-size="${taille}" fill="#fff">${t}</text>`;
  const OUTILS = {
    // tes logos (le nom est déjà dessiné dessous)
    ai: { n: "Illustrator", img: "illustrator" },
    ps: { n: "Photoshop", img: "photoshop" },
    id: { n: "InDesign", img: "indesign" },
    canva: { n: "Canva", img: "canva" },
    figma: { n: "Figma", img: "figma" },
    notion: { n: "Notion", img: "notion" },
    wordpress: { n: "WordPress", img: "wordpress" },
    davinci: { n: "DaVinci Resolve", img: "davinci" },
    pr: { c: ORANGE, n: "Premiere Pro", g: txt("Pr") },
    fr: { c: ORANGE, n: "maternelle", g: txt("FR", 30) },
    en: { c: CLAIR, n: "C1", g: txt("EN", 30) },
    de: { c: FONCE, n: "A2", g: txt("DE", 30) },
  };
  $$(".outils").forEach((o) => {
    o.innerHTML = o.dataset.outils.split(" ").map((k) => {
      const t = OUTILS[k];
      if (t.img) return `<span class="outil outil--logo" title="${t.n}"><img src="img/logos_competences/${t.img}.png" alt="${t.n}" width="44" height="50" loading="lazy"></span>`;
      return `<span class="outil" title="${t.n}"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${feston}" fill="${t.c}"/>${t.g}</svg><small>${t.n}</small></span>`;
    }).join("");
  });

  const compet = $("#compet"), competPerso = $("#competPerso"), competFils = $("#competFils"), savoirs = $$(".savoir");
  const large = () => innerWidth > 900;
  /* chaque bloc se place à hauteur de son objet ; ils ne se chevauchent jamais */
  // on mesure l'illustration à sa place finale, même si elle est en train de monter
  function aSaPlace(fn) {
    const z = $("#zone-competences");
    z.classList.add("mesure");
    try { return fn(); } finally { z.classList.remove("mesure"); }
  }
  function preparerCompet() { aSaPlace(placerSavoirs); }
  function placerSavoirs() {
    if (!large()) { savoirs.forEach((s) => { s.style.left = s.style.top = ""; }); const r = $(".zone__retour", compet.closest(".zone")); if (r) r.style.left = ""; return; }
    const z = compet.getBoundingClientRect(), im = $("img", competPerso).getBoundingClientRect();
    const ecart = Math.max(80, innerWidth * 0.075);
    // une grille calme : deux rangées alignées de part et d'autre du dessin, centrées sur lui
    const col = (cote) => savoirs.filter((s) => s.classList.contains("savoir--" + cote))
      .sort((a, b) => parseFloat(getComputedStyle(a).getPropertyValue("--cy")) - parseFloat(getComputedStyle(b).getPropertyValue("--cy")));
    const g = col("g"), d = col("d"), pas = Math.max(48, innerHeight * 0.07);
    const h1 = Math.max(g[0].offsetHeight, d[0].offsetHeight), h2 = Math.max(g[1].offsetHeight, d[1].offsetHeight);
    const total = h1 + pas + h2, milieu = im.top - z.top + im.height * 0.5;
    const haut = Math.max(150, Math.min(milieu - total / 2, z.height - 24 - total));
    [[g[0], d[0], haut], [g[1], d[1], haut + h1 + pas]].forEach(([sg, sd, y]) => {
      sg.style.top = sd.style.top = y + "px";
      sg.style.left = `${im.left - z.left - ecart - sg.offsetWidth}px`;
      sd.style.left = `${im.right - z.left + ecart}px`;
    });
    // le « Retour à la carte » s'aligne sur la colonne de gauche (le titre Communication)
    const retour = $(".zone__retour", compet.closest(".zone")), zr = compet.closest(".zone").getBoundingClientRect();
    if (retour) retour.style.left = `${z.left - zr.left + parseFloat(g[0].style.left)}px`;
  }
  /* les fils : du titre du bloc, à l'horizontale, puis en biais jusqu'au point sur l'objet */
  function tracerFils(animer) {
    if (!large()) { competFils.innerHTML = ""; return; }
    const { z, im } = aSaPlace(() => ({ z: compet.getBoundingClientRect(), im: $("img", competPerso).getBoundingClientRect() }));
    competFils.setAttribute("viewBox", `0 0 ${z.width} ${z.height}`);
    // tous les fils ont la même longueur : un palier horizontal puis un biais à 45°,
    // et le point s'arrête un peu avant l'objet pour laisser respirer le dessin
    const ECART_OBJET = 22, BORD = 20, PALIER_MIN = 40;
    const fils = savoirs.map((s) => {
      const cs = getComputedStyle(s), t = $(".savoir__titre", s).getBoundingClientRect();
      const gauche = s.classList.contains("savoir--g"), sens = gauche ? 1 : -1;
      const ex = im.left - z.left + im.width * parseFloat(cs.getPropertyValue("--cx")) / 100 - sens * ECART_OBJET;
      const ey = im.top - z.top + im.height * parseFloat(cs.getPropertyValue("--cy")) / 100;
      const y0 = t.top - z.top + t.height * 0.55, dy = Math.abs(ey - y0);
      const bord = gauche ? t.right - z.left + BORD : t.left - z.left - BORD;
      return { sens, ex, ey, y0, dy, bord, dispo: Math.abs(ex - bord) - dy };   // place pour le palier
    });
    const palierMax = Math.min(...fils.map((f) => f.dispo + f.dy * Math.SQRT2));
    const L = Math.max(palierMax, ...fils.map((f) => f.dy * Math.SQRT2 + PALIER_MIN));
    competFils.innerHTML = fils.map(({ sens, ex, ey, y0, dy, dispo, bord }, i) => {
      // pas la place pour un biais à 45° : le fil part du bord du titre, un peu plus pentu
      const serre = dispo < 0;
      const xc = serre ? bord : ex - sens * dy;
      const palier = serre ? 0 : Math.min(dispo, Math.max(PALIER_MIN, L - dy * Math.SQRT2)), x0 = xc - sens * palier;
      const d = `M${x0.toFixed(1)} ${y0.toFixed(1)} H${xc.toFixed(1)} L${ex.toFixed(1)} ${ey.toFixed(1)}`;
      const long = palier + Math.hypot(ex - xc, dy) + 2;
      return `<g data-i="${i}"><path d="${d}" style="stroke-dasharray:${long};stroke-dashoffset:${long};transition-delay:${1.15 + i * 0.12}s"/><circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" style="transition-delay:${1.9 + i * 0.12}s"/></g>`;
    }).join("");
    const groupes = $$("g", competFils);
    if (animer) requestAnimationFrame(() => requestAnimationFrame(() => groupes.forEach((g) => g.classList.add("vu"))));
    else groupes.forEach((g) => { g.classList.add("vu"); $("path", g).style.transitionDelay = "0s"; $("circle", g).style.transitionDelay = "0s"; });
  }
  // survoler un bloc allume son fil
  savoirs.forEach((s, i) => {
    s.addEventListener("pointerenter", () => { const g = $(`g[data-i="${i}"]`, competFils); if (g) g.classList.add("allume"); });
    s.addEventListener("pointerleave", () => { const g = $(`g[data-i="${i}"]`, competFils); if (g) g.classList.remove("allume"); });
  });
  addEventListener("resize", () => { if (zoneOuverte && zoneOuverte.id === "zone-competences") { preparerCompet(); tracerFils(false); } });
  // « Scrolle pour voir plus » : on fait tout le voyage jusqu'à l'île
  const allerCarte = (ev) => {
    ev.preventDefault();
    scrollTo({ top: accueil.offsetTop + (accueil.offsetHeight - innerHeight) * 0.86, behavior: calme ? "auto" : "smooth" });
  };
  $("#scrolle").addEventListener("click", allerCarte);

  // la carte et l'accueil suivent la souris
  addEventListener("pointermove", (ev) => { sx = (ev.clientX / innerWidth) * 2 - 1; sy = (ev.clientY / innerHeight) * 2 - 1; });

  /* =========================================================
     EN-TÊTE : prend la couleur de la section sous lui
     ========================================================= */
  const tete = $("#tete"), sections = $$("main > section"), liensNav = $$(".nav a");
  function majTete() {
    const y = tete.offsetHeight * 0.6;
    const ici = sections.find((s) => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom > y; }) || sections[0];
    document.body.classList.toggle("defile", scrollY > 10);
    tete.style.setProperty("--fond-tete", scrollY > 10 ? ici.dataset.bg : "transparent");
    liensNav.forEach((a) => a.classList.toggle("actif", a.getAttribute("href") === "#" + ici.id));
  }

  /* =========================================================
     LA BOUCLE
     ========================================================= */
  function boucle() {
    if (trou) majZoom();
    if (!calme && accueil.getBoundingClientRect().bottom > 0) {
      vx = lerp(vx, sx, 0.06); vy = lerp(vy, sy, 0.06);
      // la carte ne s'incline que lorsqu'elle est là
      if (aCarte > 0) {
        poser(plateau, "--ry", `${(vx * 9).toFixed(2)}deg`);
        poser(plateau, "--rx", `${(-vy * 6).toFixed(2)}deg`);
      }
    }
    requestAnimationFrame(boucle);
  }

  let tic = false;
  addEventListener("scroll", () => {
    if (tic) return; tic = true;
    requestAnimationFrame(() => {
      tic = false;
      majTete();
    });
  }, { passive: true });

  /* ---------- départ ---------- */
  // on charge tout de suite les polices de la page compétences (cachée), pour que les mesures soient justes
  if (document.fonts) ["700 36px 'Amatic SC'", "400 15px 'Libre Caslon Text'", "500 9px Archivo"].forEach((f) => document.fonts.load(f));
  const polices = document.fonts ? Promise.all(["400 100px Anton", "700 30px Caveat"].map((f) => document.fonts.load(f))) : Promise.resolve();
  Promise.race([polices, new Promise((r) => setTimeout(r, 2500))]).then(() => {
    preparer(); majTete();
    requestAnimationFrame(boucle);
  });
  addEventListener("resize", () => { if (trou) preparer(); });
})();
