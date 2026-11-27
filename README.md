# Relève

Relève est un prototype SaaS mobile-first pour transmettre les consignes entre deux équipes et garder leur avancement visible jusqu’à la clôture.

## Parcours rapide

1. Connecte-toi avec ton compte Manus.
2. Crée un espace pour ton équipe. La première personne devient responsable et obtient un code d’invitation de huit caractères.
3. Partage ce code uniquement avec les collègues concernés; ils se connectent avec leur compte Manus puis choisissent **Rejoindre une équipe**.
4. Ajoute une consigne, renseigne son contexte et assigne-la à un membre. Elle passe de **À prendre en charge** à **Prise en charge**, puis à **Terminée**. Les éléments terminés restent dans **Historique**.

Une personne ne peut rejoindre qu’une seule équipe dans cette première version. Le code permet à quiconque le possède de rejoindre l’espace : évite de le publier dans un canal public. Les membres d’une équipe ne peuvent lire et modifier que les consignes de cette équipe; l’API valide également l’appartenance du responsable assigné et l’ordre des états.

## Stack et commandes

- Client : React, Vite et Tailwind.
- API : Express et tRPC avec les procédures d’authentification Manus.
- Données : Drizzle ORM et MySQL géré; schéma sous `drizzle/schema.ts`, migration initiale de Relève sous `drizzle/0001_loose_bruce_banner.sql`.
- `pnpm dev` : serveur de développement (port par défaut 3000).
- `pnpm build` / `pnpm start` : compiler et servir le build.
- `pnpm db:migrate` : appliquer les migrations versionnées.
- `pnpm check` / `pnpm test` : diagnostics TypeScript et tests automatisés.

La base de développement gérée est partagée avec le déploiement; ses migrations et écritures doivent être traitées comme des changements persistants. Le prototype est dans Manus Preview et n’a pas été publié publiquement.
