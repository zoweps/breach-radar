# BREACH // RADAR — Spécifications & Architecture du Projet

## 1. Vision & Concept du Jeu
**BREACH // RADAR** est un jeu incrémental (*idle game*) fusionné avec un RPG cybernétique minimaliste. 
Le joueur incarne un opérateur devant un terminal tactique qui sonde une architecture réseau corrompue représentée par une **grille hexagonale plongée dans le brouillard de guerre**.

### Boucle de jeu principale (Core Loop)
1. **Scan & Exploration (Incrémental) :** Des impulsions radar automatiques (et manuelles au clic) révèlent progressivement les hexagones adjacents. Chaque nœud découvert génère passivement de la **Télémétrie/sec**.
2. **Combat & Hacking (RPG) :** Certains hexagones contiennent des **Pare-feux (ICE)** ou des **Boss de secteur** qui bloquent l'expansion. Les impulsions infligent des dégâts aux Pare-feux.
3. **Loot & Équipement (RPG) :** Détruire un Pare-feu génère des **Modules** procéduraux (avec raretés et affixes aléatoires) à équiper sur le Terminal.
4. **Progression & Classes (RPG) :** Le Terminal gagne de l'XP et des niveaux pour débloquer des talents dans 3 spécialisations (**Brute-force**, **Furtif**, **Polymorphe**).
5. **Prestige (Reboot Système) :** Réinitialiser la grille à un palier de sécurité supérieur (New Game+) en échange de **Clés Root** permanentes.

---

## 2. Stack Technique & Dépendances
- **Framework :** Vite + React 18+ + TypeScript (mode strict)
- **Styling :** Tailwind CSS
- **Icônes :** `lucide-react`
- **Calculs incrémentaux :** `break_eternity.js` (obligatoire pour gérer les grands nombres sans dépassement de capacité JS)
- **Gestion d'état :** Zustand (ou store réactif léger découplé du moteur)

---

## 3. Architecture des Dossiers (Règle Stricte)
La logique de simulation doit être **100 % indépendante de React** pour garantir des performances fluides et faciliter l'ajout de contenu :

```text
src/
├── engine/               # Logique pure TypeScript (ZÉRO import React/DOM ici)
│   ├── GameEngine.ts     # Boucle principale (tick 50ms), gestion du delta time
│   ├── HexGrid.ts        # Coordonnées axiales (q, r), génération procédurale, voisins
│   ├── CombatAndScan.ts  # Calculs d'impulsions, ciblage, dégâts sur ICE
│   ├── LootGenerator.ts  # Génération procédurale des Modules et affixes
│   └── SaveSystem.ts     # Sauvegarde localStorage + calcul des gains hors-ligne
├── data/                 # Données statiques et équilibrage
│   ├── upgrades.ts       # Améliorations de base (Fréquence, Signal, Bande passante)
│   ├── nodes.ts          # Types de nœuds (Relais, Serveur de données, Pare-feu ICE, Boss)
│   ├── modules.ts        # Raretés, plages de stats et pool d'affixes RPG
│   └── talents.ts        # Arbre de compétences à 3 branches
├── store/                # Pont entre GameEngine et l'interface React
│   └── useGameStore.ts   # Synchronisation de l'état pour le rendu UI
└── components/           # Interface utilisateur pure
    ├── TopBar.tsx        # Ressources (Télémétrie, Télémétrie/s, Niveau, Alerte)
    ├── RadarCanvas.tsx   # Grille hexagonale SVG interactive + animations d'ondes
    ├── UpgradePanel.tsx  # Achat d'améliorations incrémentales
    ├── LoadoutPanel.tsx  # Inventaire et 3 slots d'équipement du Terminal
    └── TalentModal.tsx   # Arbre de compétences RPG et menu de Prestige

---

## 4. Feuille de route

### Phase 1 — Core Loop & Radar (à faire en premier)
- `HexGrid.ts` : coordonnées axiales (q, r), voisins, génération d'une grille avec brouillard (hexagones cachés / révélés)
- `GameEngine.ts` : tick de 50 ms avec delta time, production passive de Télémétrie/sec
- `CombatAndScan.ts` : impulsion radar (auto + clic) qui révèle les hexagones adjacents
- `nodes.ts` : types Relais et Serveur de données (le Pare-feu ICE vient en phase 2)
- `upgrades.ts` : 3 améliorations de base (Fréquence, Signal, Bande passante)
- `useGameStore.ts` : pont entre le moteur et React
- UI : `TopBar`, `RadarCanvas` (SVG), `UpgradePanel`
- Tous les nombres passent par `break_eternity.js`

### Phase 2 — Combat & Loot
Pare-feux ICE, Boss, `LootGenerator.ts`, `LoadoutPanel.tsx`

### Phase 3 — Progression
XP, niveaux, `talents.ts`, `TalentModal.tsx`

### Phase 4 — Prestige & sauvegarde
Reboot système, Clés Root, `SaveSystem.ts` avec gains hors-ligne