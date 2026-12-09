# Schedule

**Ta semaine, en blocs.** Un planning visuel pour tout le monde (travail, études, sport, rendez-vous) : on glisse des blocs sur la semaine, on les déplace, on les étire, on verrouille ses obligations et on recopie une semaine sur la suivante en un clic.

→ **[schedule.cheick.dev](https://schedule.cheick.dev)**

## Ce que ça fait

- **Blocs réutilisables** : Travail, Réunion, Rendez-vous, Sport, Trajet… avec leur couleur et leur durée, et autant de blocs à toi que tu veux. On les glisse sur la grille, ou on touche un bloc puis un créneau (pratique au téléphone).
- **Obligations** 🔒 : un créneau marqué comme obligation porte un cadenas. Il ne se déplace pas, ne s'étire pas et ne se supprime pas par erreur, et « Vider la semaine » le garde. Un bloc peut créer des obligations par défaut (Réunion, Rendez-vous).
- **Glisser-déposer partout** : déplacer un créneau d'un jour à l'autre, l'étirer par le bas, le dupliquer avec <kbd>Alt</kbd> + glisser. Tout s'aligne sur des pas de 15 minutes.
- **Créer en dessinant** : cliquer-glisser dans une zone vide crée un créneau de la bonne durée.
- **Copier / coller une semaine** : on copie la semaine type, on va sur une autre semaine, on colle. Coller deux fois ne crée pas de doublons. « Dupliquer sur la semaine suivante » fait tout d'un coup.
- **Annuler / rétablir** pour chaque geste (<kbd>Ctrl</kbd> <kbd>Z</kbd>).
- **Bilan de la semaine** : heures prévues par activité, dont les heures d'obligations.
- **Rien à installer, rien à créer** : les données restent dans le navigateur (localStorage). Export et import d'une sauvegarde JSON pour changer d'appareil.
- Thème clair et sombre, impression de la semaine en paysage.

## Raccourcis

| touche | action |
| --- | --- |
| glisser dans le vide | créer un créneau |
| <kbd>Alt</kbd> + glisser | dupliquer |
| <kbd>Ctrl</kbd> <kbd>C</kbd> / <kbd>Ctrl</kbd> <kbd>V</kbd> | copier un bloc / le coller sous la souris |
| <kbd>Suppr</kbd> | supprimer le bloc sélectionné |
| <kbd>L</kbd> | marquer ou démarquer comme obligation |
| <kbd>Ctrl</kbd> <kbd>Z</kbd> / <kbd>Ctrl</kbd> <kbd>Maj</kbd> <kbd>Z</kbd> | annuler / rétablir |
| <kbd>←</kbd> <kbd>→</kbd> | semaine précédente / suivante |
| <kbd>T</kbd> | revenir à aujourd'hui |
| <kbd>Échap</kbd> | désélectionner, annuler un glisser |

## Développement

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # tests unitaires (Vitest)
npm run typecheck
npm run lint
npm run build
```

React 19, TypeScript et Vite, sans bibliothèque de glisser-déposer : les gestes reposent sur les Pointer Events, donc souris, stylet et doigt marchent de la même façon.

```
src/
  lib/time.ts       dates locales (YYYY-MM-DD) et minutes depuis minuit
  lib/week.ts       copier, coller, vider une semaine
  lib/layout.ts     chevauchements côte à côte
  lib/store.ts      données, historique annuler/rétablir, sauvegarde locale
  lib/useDrag.ts    glisser, étirer, créer, poser un bloc ; défilement auto
  components/       grille, barre latérale, éditeurs
```

Voir [CONTRIBUTING.md](CONTRIBUTING.md) pour les branches et les commits.
