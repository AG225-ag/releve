# Relève

Application de suivi d’instructions d’équipe – front React + Vite, backend Node/TS avec TRPC. Connecte Google OAuth, déployée sur Netlify.

## Description

Relève est un prototype SaaS mobile‑first permettant de transmettre les consignes entre équipes et de suivre leur avancement jusqu’à la clôture.

### Parcours rapide
1. Connecte‑toi avec ton compte Google.
2. Crée un espace pour ton équipe. Le premier utilisateur devient responsable.
3. Partage le code d’invitation avec les membres de ton équipe.
4. Ajoute des consignes, assigne‑les et fais‑les évoluer de **À prendre en charge** → **Prise en charge** → **Terminée**.

## Stack
- **Client** : React, Vite, Tailwind.
- **API** : Express, tRPC (Google OAuth).
- **Base de données** : Drizzle ORM, MySQL.
- **Déploiement** : Netlify (front) + Netlify Functions (backend optional).

## Commandes utiles
```bash
pnpm install        # installer les dépendances
pnpm dev            # lancer le serveur de dev (vite)
pnpm build          # compiler le projet
pnpm start          # servir le build (Node)
pnpm db:migrate     # appliquer les migrations DB
pnpm test           # exécuter les tests
```

## Déploiement Netlify
```bash
pnpm add -D netlify-cli   # installer le CLI Netlify
netlify login
netlify deploy --prod     # déployer la branche actuelle
```
