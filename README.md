# Simulateur Rayon — Implanter une tête de gondole

Simulateur pédagogique pour le **Bac Pro MCV option A**, associé au Dossier 8 « Implanter les produits ».
L'élève est en PFMP chez Kiabi Limoges Nord. Son tuteur **Henry** lui confie une tête de gondole « Spécial rentrée » vide.
Henry n'examine le travail que lorsque l'élève clique sur **Valider**, et explique ce qui ne va pas tant que ce n'est pas juste.

> L'enseigne et l'adresse du magasin sont réelles. Henry, l'opération « Spécial rentrée » et tous les chiffres sont imaginaires.

## Les 7 étapes

| Étape | Ce que fait l'élève | Ce qu'Henry vérifie |
|---|---|---|
| 1. Préparer le meuble | Ajoute et règle les tablettes (pas de 5 cm), calcule le linéaire au sol et le linéaire développé | Une tablette au niveau des yeux et des mains, assez de hauteur pour chaque produit, linéaires justes |
| 2. Choisir le mode d'implantation | Choisit horizontale, verticale ou pavés et coche ses justifications | Horizontale + au moins deux justifications valables, aucune fausse |
| 3. Placer les produits | Place les 5 produits sur les tablettes | Nouveauté aux yeux, promotion et produit d'appel aux mains, produits lourds sous 1,20 m, hauteur et largeur suffisantes |
| 4. Présenter et informer | Règle les facings, place la PLV, pose les étiquettes prix | Au moins 2 facings par produit, produit vedette en tête, aucune tablette au-delà de 120 cm, PLV en haut, une étiquette par produit |
| 5. Contrôler le rayon | Inspecte chaque produit (et peut scanner en caisse), relève l'anomalie et choisit l'action | Rupture, produits de dos, produit au mauvais niveau, prix incohérent, produit sans anomalie |
| 6. Analyser les ventes | Calcule les totaux, les parts, les indices de sensibilité, l'indice moyen, le linéaire optimum et décide | Résultats au centième / dix-millième (tolérance d'un chiffre sur le dernier rang) et décision cohérente |
| 7. Mon bilan | Rédige son bilan, imprime sa fiche | Verdict de chaque étape : validé du premier coup ou après corrections |

La progression est enregistrée dans le navigateur (localStorage) : l'élève peut fermer la page et reprendre.

## Ce qui rend le simulateur vivant (v2)

- Décor de magasin (sol, meubles voisins, bandeau « Rayon rentrée ») et Henry en 3D à côté du meuble : il parle, lève le bras quand c'est validé, se gratte la tête quand c'est faux.
- Étape 1 : les tablettes se règlent en les faisant glisser directement dans le meuble (pas de 5 cm), ou avec + et −.
- Étape 3 : on clique un produit dans la liste, puis la tablette dans le meuble.
- Étape 5 : animation « la journée passe » (horloge 9 h → 19 h, clients qui passent), puis on clique les produits dans le meuble pour les inspecter.
- Vues caméra : vue d'ensemble, regard d'un adulte (1,65 m), regard d'un enfant (1,10 m), de côté.
- Étoiles par étape (3 du premier coup, 2 au deuxième essai, 1 ensuite), score sur 21, sons (coupables) et confettis.

## Mode professeur

Ajouter `?prof=1` à l'adresse : un encadré **Corrigé** s'affiche à chaque étape, avec un bouton « Remplir la bonne réponse » pour faire une démonstration au tableau.

## Lancer en local

```bash
npm install
npm run dev      # http://localhost:888
npm run build    # version de production dans dist/
```

Le projet est une application Vite + React ; la vue 3D utilise Three.js (react-three-fiber). Il se déploie tel quel sur Vercel ou Netlify (commande `npm run build`, dossier `dist`).

## Où modifier le scénario

- `src/data.js` : meuble, zones, produits, justifications, anomalies, ventes de l'étape 6.
- `src/logic.js` : règles de validation d'Henry et calculs attendus.
- `src/App.jsx` : textes d'Henry et écrans des étapes.
- `src/Scene3D.jsx` : vue 3D du meuble.
