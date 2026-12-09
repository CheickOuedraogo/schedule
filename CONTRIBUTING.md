# Façon de travailler

## Branches

- `main` est toujours déployable : chaque commit sur `main` part en production sur schedule.cheick.dev.
- On ne pousse jamais directement sur `main`. Tout passe par une branche puis une pull request.
- Nom de branche : `type/description-courte`, par exemple `feat/vue-mois`, `fix/glisser-mobile`, `docs/readme`.

## Commits

Format [Conventional Commits](https://www.conventionalcommits.org/fr/) :

| type       | pour                                        |
| ---------- | ------------------------------------------- |
| `feat`     | une fonctionnalité visible                  |
| `fix`      | une correction de bug                       |
| `refactor` | du code réorganisé, sans changement visible |
| `test`     | des tests                                   |
| `docs`     | de la documentation                         |
| `chore`    | outillage, dépendances, configuration       |
| `ci`       | l'intégration continue                      |

Exemple : `feat(grille): redimensionner un bloc par le haut`.

## Pull requests

1. `git switch -c feat/ma-fonctionnalite`
2. Des commits petits et lisibles.
3. `git push -u origin feat/ma-fonctionnalite` puis `gh pr create`.
4. La CI (lint, types, tests, build) doit être verte. Vercel publie un aperçu de la branche.
5. Fusion dans `main`, puis suppression de la branche.
