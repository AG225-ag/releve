# Relève — objectifs de réalisation

Direction visuelle appliquée au prototype : carnet de transmission contemporain, fond ivoire doux, encre vert profond, accent ambre réservé aux actions et alertes; hiérarchie éditoriale sobre, espaces généreux et commandes tactiles lisibles sur téléphone.

## Fonctionnalités du Blueprint

- [x] **Vue de relève adaptée au téléphone** — Afficher les consignes et tâches à traiter lors de la relève dans une vue claire, adaptée au téléphone.
- [x] **Création d’une consigne ou tâche** — Créer une consigne ou une tâche à transmettre à l’équipe.
- [x] **Assignation à un membre** — Assigner une consigne ou une tâche à un membre de l’équipe.
- [x] **Suivi des états** — Faire évoluer son état : à prendre en charge, prise en charge, puis terminée.
- [x] **Historique** — Consulter l’historique des consignes et tâches terminées ou précédentes.

## Fondations nécessaires au travail d’équipe

- [x] **Comptes et périmètre d’équipe** — Utiliser l’authentification Manus du starter; associer chaque compte à une équipe; isoler les consignes et l’historique par équipe et n’autoriser leur lecture ou modification qu’aux membres de cette équipe. Permettre au premier utilisateur de créer son équipe et à un collègue de la rejoindre avec un code d’invitation partageable afin que l’assignation à un membre soit réellement utilisable.
- [x] **Persistance des consignes** — Enregistrer de façon durable titre, détails, état, auteur, personne assignée et dates de création/mise à jour dans la base gérée, sans données de démonstration injectées dans la base pendant les vérifications.

## Éléments livrés et vérifiés

- Contrôle TypeScript : `pnpm check` — réussi.
- Tests existants : `pnpm test` — 2 fichiers, 7 tests réussis.
- Build production : `pnpm build` — réussi; Vite affiche seulement un avertissement non bloquant de taille de bundle et de script de configuration plateforme.
- Serveur Manus géré : actif sur le port 3000; `/api/health`, `/`, `/manus-routes.json` et `/releve-mark.svg` répondent `200`.
- Migration MySQL additive des tables `teams`, `team_members` et `handoff_items` appliquée; aucune donnée de consigne n’a été créée pour les tests.
- Limite de validation : le code d’authentification Manus est intégré, mais la connexion et le parcours complet avec un vrai compte n’ont pas été exercés dans un navigateur pendant cette vérification.
