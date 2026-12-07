// Scénario du simulateur : tête de gondole « Spécial rentrée » — Kiabi Limoges Nord.
// L'enseigne et l'adresse sont réelles ; les personnes, l'opération et les chiffres sont imaginaires.

export const MAGASIN = "Kiabi Limoges Nord";
export const MEUBLE = { largeur: 120, hauteur: 200, profondeur: 40, socle: 10 }; // en cm

// Zones de présentation (hauteur de la tablette, en cm) — mêmes repères que le dossier 8.
export const ZONES = [
  { id: "chapeau", label: "Niveau du chapeau", min: 160, max: 200, color: "#cfd8dc" },
  { id: "yeux", label: "Niveau des yeux", min: 140, max: 160, color: "#2e8b57" },
  { id: "mains", label: "Niveau des mains", min: 120, max: 140, color: "#66bb6a" },
  { id: "bas", label: "Niveau du sol", min: 0, max: 120, color: "#b0bec5" },
];
export const zoneOf = (h) => (h >= 160 ? "chapeau" : h >= 140 ? "yeux" : h >= 120 ? "mains" : "bas");
export const zoneLabel = (id) => ZONES.find((z) => z.id === id)?.label ?? id;

// Fiche produits (dimensions en cm, prix en euros).
export const PRODUITS = [
  {
    id: "gourde", court: "Gourde", nom: "Gourde isotherme 50 cl", couleur: "#048785", h: 22, l: 8,
    pvTTC: 9.99, pvHT: 8.33, cout: 2.8, zone: "yeux",
    role: "Nouveauté du catalogue, forte marge",
    pourquoi: "C'est la nouveauté du catalogue et le produit qui rapporte le plus : il va au niveau des yeux, le plus vu.",
  },
  {
    id: "trousse", court: "Trousse", nom: "Trousse double", couleur: "#7b5ea7", h: 8, l: 22,
    pvTTC: 4.99, pvHT: 4.16, cout: 1.6, zone: "mains",
    role: "En promotion (-30 %), achat d'impulsion",
    pourquoi: "C'est un produit en promotion, acheté sur un coup de tête : il va au niveau des mains, facile à prendre.",
  },
  {
    id: "chaussettes", court: "Chaussettes", nom: "Lot de 5 paires de chaussettes", couleur: "#d9822b", h: 15, l: 18,
    pvTTC: 6.99, pvHT: 5.83, cout: 2.9, zone: "mains",
    role: "Produit d'appel à petit prix",
    pourquoi: "C'est un produit d'appel : il va au niveau des mains pour que le client le prenne sans effort.",
  },
  {
    id: "sac", court: "Sac à dos", nom: "Sac à dos Explorer", couleur: "#3b6ea5", h: 45, l: 28,
    pvTTC: 24.99, pvHT: 20.83, cout: 8.5, zone: "bas",
    role: "Produit lourd et volumineux",
    pourquoi: "C'est un produit lourd et encombrant : pour la sécurité, il va en bas, sous 1,20 m.",
  },
  {
    id: "cartable", court: "Cartable", nom: "Cartable premier prix", couleur: "#c0392b", h: 38, l: 30,
    pvTTC: 14.99, pvHT: 12.49, cout: 6.2, zone: "bas",
    role: "Premier prix, lourd",
    pourquoi: "C'est un premier prix lourd : le client qui le cherche se baisse. Il va en bas, sous 1,20 m.",
  },
];
export const prod = (id) => PRODUITS.find((p) => p.id === id);

// Étape 2 — mode d'implantation.
export const MODES = [
  { id: "horizontale", label: "Horizontale", desc: "Une famille par niveau, sur toute la longueur" },
  { id: "verticale", label: "Verticale", desc: "Une famille par colonne, du haut en bas" },
  { id: "paves", label: "Par pavés", desc: "Des blocs de produits complémentaires" },
];
export const JUSTIFS = [
  { id: "j1", texte: "Chaque niveau peut recevoir les produits adaptés à sa hauteur : les produits lourds en bas, la nouveauté au niveau des yeux.", ok: true },
  { id: "j2", texte: "Le meuble ne mesure que 1,20 m : le client voit tout un niveau d'un coup d'œil.", ok: true },
  { id: "j3", texte: "Les produits du super-niveau profitent d'un effet de masse.", ok: true },
  { id: "j4", texte: "Le client doit parcourir tout le linéaire pour comparer les produits.", ok: false, why: "C'est un inconvénient de l'implantation horizontale, pas une raison de la choisir." },
  { id: "j5", texte: "Chaque famille profite de tous les niveaux, du haut en bas.", ok: false, why: "C'est l'avantage de l'implantation verticale." },
];

// Étape 4 — PLV.
export const PLV_OPTIONS = [
  { id: "chapeau", label: "Kakémono « Spécial rentrée » en haut du meuble (chapeau)", ok: true },
  { id: "mains", label: "Kakémono posé devant les produits du niveau des mains", ok: false, why: "Il masquerait les produits les plus faciles à prendre." },
  { id: "sol", label: "Kakémono au sol, devant la tête de gondole", ok: false, why: "Il bloquerait l'accès aux produits du bas et gênerait le passage." },
];

// Étape 5 — anomalies après le passage des clients.
export const ANOMALIES = [
  { id: "aucune", label: "Aucune anomalie" },
  { id: "rupture", label: "Rupture : plus de produit en rayon" },
  { id: "dos", label: "Produits présentés de dos" },
  { id: "niveau", label: "Produit posé au mauvais niveau" },
  { id: "prix", label: "Prix incohérent entre l'étiquette et la caisse" },
];
export const ACTIONS = [
  { id: "rien", label: "Aucune action nécessaire" },
  { id: "reassort", label: "Réassortir depuis la réserve" },
  { id: "face", label: "Remettre les produits de face" },
  { id: "replacer", label: "Replacer le produit à son emplacement prévu" },
  { id: "prix", label: "Vérifier en caisse, prévenir le responsable, corriger l'étiquette" },
];
export const CONSTATS = {
  gourde: { anomalie: "prix", action: "prix", etiquette: 11.99, caisse: 9.99 },
  trousse: { anomalie: "dos", action: "face", dos: 2 },
  chaussettes: { anomalie: "rupture", action: "reassort" },
  sac: { anomalie: "niveau", action: "replacer" },
  cartable: { anomalie: "aucune", action: "rien" },
};

// Étape 6 — résultats de la tête de gondole sur deux semaines (implantation validée par le siège).
export const VENTES = [
  { id: "gourde", ld: 0.6, qte: 60 },
  { id: "trousse", ld: 0.6, qte: 70 },
  { id: "chaussettes", ld: 0.9, qte: 110 },
  { id: "sac", ld: 0.9, qte: 25 },
  { id: "cartable", ld: 0.6, qte: 18 },
].map((v) => {
  const p = prod(v.id);
  const ca = round(v.qte * p.pvHT, 2);
  const mb = round(v.qte * (p.pvHT - p.cout), 2);
  return { ...v, ca, mb };
});

export function round(x, n) {
  const f = 10 ** n;
  return Math.round((x + Number.EPSILON) * f) / f;
}

export const ETAPES = [
  { n: 1, titre: "Préparer le meuble" },
  { n: 2, titre: "Choisir le mode d'implantation" },
  { n: 3, titre: "Placer les produits" },
  { n: 4, titre: "Présenter et informer" },
  { n: 5, titre: "Contrôler le rayon" },
  { n: 6, titre: "Analyser les ventes et ajuster" },
  { n: 7, titre: "Mon bilan" },
];
