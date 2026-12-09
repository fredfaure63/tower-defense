# 🛡️ Tower Defense

Projet d'apprentissage : jeu de tower defense développé de manière itérative.
Chaque itération se termine par un **jeu jouable**.

## ▶️ Lancer le jeu

Ouvre simplement `index.html` dans ton navigateur, ou sers le dossier :

```bash
cd tower-defense
python3 -m http.server 8000
# puis va sur http://localhost:8000
```

## 🎮 Comment jouer (itération 1)

- Clique sur l'herbe pour poser une tour (50 💰).
- Les ennemis rouges suivent le chemin marron.
- Si un ennemi atteint la fin, tu perds 1 ❤️. À 0 ❤️, c'est perdu.
- Tuer un ennemi rapporte 15 💰. Survive aux 10 ennemis de la vague 1 !

## 📁 Structure

```
tower-defense/
├── index.html   # page du jeu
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
git add fichier               # préparer un seul fichier
git commit -m "message"       # enregistrer un commit
git log --oneline             # voir l'historique
git diff                      # voir les changements non commités
```

## 🔁 Feuille de route des itérations

- [x] **Itération 1** : jeu jouable, 1 vague, 1 type de tour
- [ ] Itération 2 : plusieurs vagues, nouveaux ennemis
- [ ] Itération 3 : plusieurs types de tours, améliorations
- [ ] Itération 4 : graphismes améliorés, sons, menu
