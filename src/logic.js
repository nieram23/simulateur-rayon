import { MEUBLE, PRODUITS, prod, zoneOf, zoneLabel, JUSTIFS, PLV_OPTIONS, CONSTATS, VENTES, round } from "./data.js";

export const fr = (x, n = 2) => Number(x).toLocaleString("fr-FR", { minimumFractionDigits: n, maximumFractionDigits: n });
export const cm = (h) => `${fr(h / 100, 2)} m`;

// Lit un nombre saisi à la française ("1,20", "1.2", " 3 456,7 ").
export function num(s) {
  if (s === null || s === undefined) return NaN;
  const t = String(s).replace(/\s/g, "").replace("€", "").replace("%", "").replace(",", ".");
  if (t === "") return NaN;
  return Number(t);
}
const near = (a, b, tol) => Number.isFinite(a) && Math.abs(a - b) <= tol + 1e-9;

// Écart libre au-dessus d'une tablette (jusqu'à la tablette suivante ou au haut du meuble).
export function gaps(shelves) {
  const s = [...shelves].sort((a, b) => a.h - b.h);
  return s.map((sh, i) => ({ ...sh, gap: (i < s.length - 1 ? s[i + 1].h : MEUBLE.hauteur) - sh.h, zone: zoneOf(sh.h) }));
}

// ---------- Étape 1 ----------
export function checkStep1(st) {
  const errs = [];
  const g = gaps(st.shelves);
  if (g.length < 3) errs.push("Il faut au moins 3 tablettes pour présenter les 5 produits sur plusieurs niveaux.");
  if (g.length > 6) errs.push("Au-delà de 6 tablettes, les niveaux sont trop serrés pour les produits.");
  g.forEach((s, i) => {
    if (i < g.length - 1 && s.gap < 20) errs.push(`Les tablettes à ${cm(s.h)} et ${cm(g[i + 1].h)} sont trop proches (moins de 20 cm) : aucun produit ne tiendrait entre elles.`);
  });
  if (g.length && g[g.length - 1].h > 180) errs.push("La tablette la plus haute dépasse 1,80 m : elle serait hors de portée du client.");
  const has = (zone, minGap) => g.some((s) => s.zone === zone && s.gap >= minGap);
  if (!g.some((s) => s.zone === "yeux")) errs.push("Aucune tablette au niveau des yeux (entre 1,40 m et 1,60 m) : tu perds la zone la plus vue.");
  else if (!has("yeux", prod("gourde").h)) errs.push("La tablette du niveau des yeux n'a pas assez de hauteur libre pour la gourde (22 cm).");
  if (!g.some((s) => s.zone === "mains")) errs.push("Aucune tablette au niveau des mains (entre 1,20 m et 1,40 m) : il faut une place facile à atteindre pour les petits produits.");
  else if (!has("mains", prod("chaussettes").h)) errs.push("La tablette du niveau des mains n'a pas assez de hauteur libre pour les lots de chaussettes (15 cm).");
  if (!has("bas", prod("sac").h)) errs.push("Sous 1,20 m, aucune tablette n'a assez de hauteur libre pour le sac à dos (45 cm).");
  const n = g.length;
  const ls = num(st.s1.ls), ld = num(st.s1.ld);
  if (!near(ls, MEUBLE.largeur / 100, 0.001)) errs.push("Le linéaire au sol est faux : c'est la longueur du meuble, en mètres.");
  if (!near(ld, round((MEUBLE.largeur / 100) * n, 2), 0.001)) errs.push(`Le linéaire développé est faux : multiplie le linéaire au sol par le nombre de tablettes (${n}).`);
  return errs;
}

// ---------- Étape 2 ----------
export function checkStep2(st) {
  const errs = [];
  const { mode, just } = st.s2;
  if (!mode) return ["Choisis un mode d'implantation."];
  if (mode === "verticale") errs.push("En vertical, chaque produit occuperait une colonne du haut en bas : les sacs à dos et les cartables, lourds, se retrouveraient en hauteur. Ce n'est pas adapté ici.");
  if (mode === "paves") errs.push("Les pavés servent à présenter des looks ou des produits complémentaires sur un grand mur. Sur une tête de gondole de 1,20 m avec des produits de poids très différents, ce n'est pas le plus adapté.");
  const bad = just.map((id) => JUSTIFS.find((j) => j.id === id)).filter((j) => !j.ok);
  bad.forEach((j) => errs.push(`« ${j.texte} » : ${j.why}`));
  const good = just.filter((id) => JUSTIFS.find((j) => j.id === id)?.ok).length;
  if (good < 2) errs.push("Coche au moins deux justifications valables.");
  return errs;
}

// ---------- Étape 3 ----------
export function checkStep3(st) {
  const errs = [];
  const g = gaps(st.shelves);
  const byShelf = {};
  PRODUITS.forEach((p) => {
    const sid = st.placement[p.id];
    const sh = g.find((s) => s.id === sid);
    if (!sh) { errs.push(`Place le produit « ${p.nom} » sur une tablette.`); return; }
    if (sh.zone !== p.zone) errs.push(`${p.nom} : tu l'as mis au ${zoneLabel(sh.zone).toLowerCase()}. ${p.pourquoi}`);
    if (sh.gap < p.h) errs.push(`${p.nom} : il mesure ${p.h} cm de haut mais il n'y a que ${sh.gap} cm au-dessus de cette tablette.`);
    byShelf[sid] = (byShelf[sid] || 0) + p.l;
  });
  Object.entries(byShelf).forEach(([sid, w]) => {
    if (w > 120) errs.push(`La tablette à ${cm(g.find((s) => s.id === Number(sid)).h)} est trop chargée : les produits prennent ${w} cm pour 120 cm disponibles.`);
  });
  return errs;
}

// ---------- Étape 4 ----------
export function shelfWidths(st) {
  const w = {};
  PRODUITS.forEach((p) => {
    const sid = st.placement[p.id];
    w[sid] = (w[sid] || 0) + p.l * (st.facings[p.id] || 0);
  });
  return w;
}
export function checkStep4(st) {
  const errs = [];
  const g = gaps(st.shelves);
  const w = shelfWidths(st);
  Object.entries(w).forEach(([sid, tot]) => {
    if (tot > 120) errs.push(`La tablette à ${cm(g.find((s) => s.id === Number(sid)).h)} déborde : ${tot} cm de produits pour 120 cm.`);
  });
  PRODUITS.forEach((p) => {
    if ((st.facings[p.id] || 0) < 2) errs.push(`${p.nom} : avec un seul facing, le produit paraît en rupture. Mets-en au moins 2.`);
  });
  const fg = st.facings.gourde || 0;
  if (fg < 4) errs.push("La gourde est le produit vedette du catalogue : donne-lui au moins 4 facings.");
  const maxOther = Math.max(...PRODUITS.filter((p) => p.id !== "gourde").map((p) => st.facings[p.id] || 0));
  if (fg <= maxOther) errs.push("La gourde, produit vedette, doit avoir plus de facings que tous les autres produits.");
  const plv = PLV_OPTIONS.find((o) => o.id === st.plv);
  if (!plv) errs.push("Choisis où placer la PLV.");
  else if (!plv.ok) errs.push(`PLV : ${plv.why}`);
  PRODUITS.forEach((p) => { if (!st.ilv[p.id]) errs.push(`${p.nom} : il manque l'étiquette prix (ILV).`); });
  return errs;
}

// ---------- Étape 5 ----------
export function checkStep5(st) {
  const errs = [];
  PRODUITS.forEach((p) => {
    const c = CONSTATS[p.id];
    const r = st.s5[p.id] || {};
    if (r.anomalie !== c.anomalie) errs.push(`${p.nom} : l'anomalie relevée n'est pas la bonne. Regarde de nouveau ce produit.`);
    else if (r.action !== c.action) errs.push(`${p.nom} : la bonne anomalie est repérée, mais l'action ne la corrige pas.`);
  });
  return errs;
}

// ---------- Étape 6 ----------
export function step6Expected() {
  const T = VENTES.reduce((a, v) => ({ ld: a.ld + v.ld, ca: a.ca + v.ca, mb: a.mb + v.mb }), { ld: 0, ca: 0, mb: 0 });
  const rows = {};
  VENTES.forEach((v) => {
    const ldp = (v.ld / T.ld) * 100, cap = (v.ca / T.ca) * 100, mbp = (v.mb / T.mb) * 100;
    const isca = cap / ldp, ismb = mbp / ldp, im = (isca + ismb) / 2, lo = v.ld * im;
    rows[v.id] = { ldp, cap, mbp, isca, ismb, im, lo, dec: im > 1 ? "augmenter" : im < 1 ? "diminuer" : "garder" };
  });
  return { T: { ld: round(T.ld, 2), ca: round(T.ca, 2), mb: round(T.mb, 2) }, rows };
}
export const COLS6 = [
  { k: "ldp", label: "LD %", dec: 2, tol: 0.011 },
  { k: "cap", label: "CA %", dec: 2, tol: 0.011 },
  { k: "mbp", label: "MB %", dec: 2, tol: 0.011 },
  { k: "isca", label: "IS CA", dec: 4, tol: 0.0011 },
  { k: "ismb", label: "IS MB", dec: 4, tol: 0.0011 },
  { k: "im", label: "IM", dec: 4, tol: 0.0011 },
  { k: "lo", label: "LO (mld)", dec: 2, tol: 0.011 },
];
export function checkStep6(st) {
  const errs = [];
  const E = step6Expected();
  const T = st.s6.totaux || {};
  if (!near(num(T.ca), E.T.ca, 0.011)) errs.push("Le total du chiffre d'affaires est faux : additionne le CA HT des 5 produits.");
  if (!near(num(T.mb), E.T.mb, 0.011)) errs.push("Le total de la marge est faux : additionne la marge des 5 produits.");
  VENTES.forEach((v) => {
    const r = st.s6.rows[v.id] || {};
    const e = E.rows[v.id];
    const wrong = COLS6.filter((c) => !near(num(r[c.k]), e[c.k], c.tol)).map((c) => c.label);
    if (wrong.length) errs.push(`${prod(v.id).nom} : vérifie ${wrong.join(", ")}.`);
    else if (r.dec !== e.dec) errs.push(`${prod(v.id).nom} : tes indices sont justes, mais la décision ne correspond pas à l'indice moyen.`);
  });
  return errs;
}

// ---------- Étape 7 ----------
export function checkStep7(st) {
  return (st.s7 || "").trim().length < 40 ? ["Rédige ton bilan en quelques phrases (au moins deux lignes) : quelle étape t'a demandé le plus de corrections, et ce que tu as compris."] : [];
}

export const CHECKS = { 1: checkStep1, 2: checkStep2, 3: checkStep3, 4: checkStep4, 5: checkStep5, 6: checkStep6, 7: checkStep7 };
