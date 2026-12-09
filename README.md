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

- **Choisis un niveau** dans le menu de départ :
  - 🌿 **Niveau 1** : le tracé classique
  - 🗺️ **Niveau 2** : nouveau tracé, **7 vagues** (5 classiques + 2 finales corsées) + **tours améliorables** (cliquer sur une tour posée, 40💰, une seule fois, anneau doré : dégâts/portée ou zone boostés)
- **Touche 1 ou 2** (ou les boutons) : choisir le type de tour, puis **cliquer sur l'herbe** pour la poser.
- 🔫 **Cannon (30💰)** : tire sur l'ennemi le plus avancé à portée.
- 🟣 **Zone (60💰)** : crée une zone d'effet qui inflige des **dégâts dans le temps** à tous les ennemis à l'intérieur.
- Les ennemis suivent le chemin marron. S'ils atteignent la fin, tu perds 1 ❤️ (20 au départ).
- Tuer un ennemi rapporte de l'or. Termine une vague pour recevoir un bonus d'or.
- **Limite : 6 tours maximum par type** par partie (compteur affiché sur chaque bouton).
- **5 vagues** au niveau 1, **7 vagues** au niveau 2 : ennemis rapides (orange), tanks très robustes (gris)... 🏆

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
- [ ] Itération 4 : vente des tours, nouveaux types de tours, sons
- [ ] Itération 5 : graphismes améliorés, sauvegarde du meilleur score
