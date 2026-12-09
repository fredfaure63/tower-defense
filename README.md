# 🛡️ Tower Defense

Projet d'apprentissage : jeu de tower defense développé de manière itérative.
Chaque itération se termine par un **jeu jouable** et un **commit git poussé sur GitHub**.

## ▶️ Lancer le jeu

Ouvre simplement `index.html` dans ton navigateur, ou sers le dossier :

```bash
cd tower-defense
python3 -m http.server 8000
# puis va sur http://localhost:8000
```

## 🎮 Comment jouer

Thème **médiéval-fantastique** 🏰 : défends le royaume contre gobelins, chauves-souris et golems !

- **Choisis un niveau** dans le menu de départ :
  - 🌿 **Niveau 1** : le tracé classique, 5 vagues
  - 🗺️ **Niveau 2** : tracé en spirale, **7 vagues** + **tours améliorables** (cliquer sur une tour posée, 40💰, une seule fois, anneau doré)
  - ⚔️ **Niveau 3** : tracé en escalier, **7 vagues**, **20-40% du chemin bloqué aléatoirement** (construction interdite à côté), améliorations autorisées
- 🏆 **Top 10 des scores par niveau** (3 colonnes : niveaux 1, 2, 3), sauvegardé dans le navigateur (localStorage) avec ton nom, affiché dans le menu et à la fin de partie
- **Touche 1 ou 2** (ou les boutons) : choisir la tour, puis **cliquer sur l'herbe** pour la poser.
- 🏹 **Tour d'archers (30💰)** : tire des flèches sur le monstre le plus avancé à portée.
- 💜 **Cristal arcanique (60💰)** : zone d'effet infligeant des **dégâts dans le temps** à tous les monstres à l'intérieur.
- ⏩ **Bouton Vitesse** : accélère le jeu (x1 → x2 → x3), sur tous les niveaux.
- 🛡️ **Tour à soldats (70💰, niveau 3 uniquement)** : invoque un soldat toutes les 10s sur le chemin (1 soldat, 2 si améliorée) ; les soldats se postent à côté de la tour et tirent à courte portée. Les monstres attaquent la tour **ou** les soldats.
- ⚔️ **Les monstres attaquent les tours en passant** : les tours ont des PV (barre au-dessus) et sont **détruites** à 0 PV — il faut alors les reconstruire.
- 💀 **Mort-vivant** (niveau 3) : il faut le tuer **2 fois** (il ressuscite avec tous ses PV).
- Les monstres suivent le chemin de terre. S'ils atteignent la fin, tu perds 1 ❤️ (20 au départ).
- Tuer un monstre rapporte de l'or. Termine une vague pour recevoir un bonus d'or.
- **Limite : 6 tours maximum par type** par partie (compteur affiché sur chaque bouton).
- Monstres : 🟢 gobelin (normal), 🟠 chauve-souris (rapide), ⬜ golem (très robuste)... 🏆

## 📁 Structure

```
tower-defense/
├── index.html   # page du jeu + boutique de tours
├── style.css    # styles
├── game.js      # logique du jeu (canvas)
└── README.md    # ce fichier
```

## 🐧 Commandes Linux utiles

```bash
pwd                 # savoir où on est
ls -la              # lister les fichiers (détails + cachés)
cd dossier          # changer de dossier
mkdir nom           # créer un dossier
touch fichier       # créer un fichier vide
cat fichier         # afficher un fichier
```

## 🌿 Commandes Git essentielles

```bash
git status                    # voir l'état du dépôt
git add .                     # préparer tous les fichiers
git commit -m "message"       # enregistrer un commit
git push                      # envoyer sur GitHub
git pull                      # récupérer les changements distants
git log --oneline             # voir l'historique
git diff                      # voir les changements non commités
```

## 🔁 Feuille de route des itérations

- [x] **Itération 1** : jeu jouable, 1 vague, 1 type de tour
- [x] **Itération 2** : 5 vagues, 3 types d'ennemis, tour "zone" à dégâts dans le temps
- [x] **Itération 3** : 2 niveaux (cartes différentes), améliorations de tours au niveau 2 (1 fois max)
- [x] **Itération 4** : vitesse x1/x2/x3, tours destructibles (attaquées par les monstres), thème médiéval-fantastique
- [x] **Itération 5** : top 10 des scores en localStorage (nom du joueur), niveau 3 (chemin bloqué à 20-40%), tour à soldats, mort-vivant (ressuscite 1 fois)
- [ ] Itération 6 : vente des tours, sons, plus de monstres
