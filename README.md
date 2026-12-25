# Séparateur audio

Application web destinée aux musiciens et aux chorales. Elle sépare les pistes d’un chant, détecte sa tonalité et ses accords, puis les affiche sur un piano virtuel.

## Fonctionnalités

- Comptes utilisateurs (e-mail et mot de passe)
- Profil personnel modifiable (nom, pratique musicale, instruments et découverte d’Accorda)
- Préférences enregistrées : interface en français ou anglais, thème clair ou sombre
- Envoi de fichiers audio ou vidéo (50 Mo maximum)
- Séparation en quatre pistes : voix, batterie, basse et autres
- Lecteur synchronisé avec coupure et solo par piste
- Lecture avec pause, reprise, déplacement dans le morceau et vitesse réglable
- Boucle A/B pour répéter un passage
- Réglage de volume et téléchargement de chaque piste séparée
- Détection de la tonalité et des accords
- Correction manuelle des accords et transposition synchronisée du son
- 10 crédits offerts à l’inscription, débités par minute entamée et remboursés en cas d’échec
- Recharges par packs via SasPay (Mobile Money)

## Architecture

| Élément | Technologie |
|---|---|
| Interface | Next.js |
| Authentification, base de données, fichiers | Supabase |
| Séparation | Demucs (worker Python local) |
| Accords | librosa |

## Structure

```
app/page.tsx            Connexion et envoi
app/espace/page.tsx     Profil personnel
app/providers.tsx       Préférences globales de langue et de thème
app/api/jobs/route.ts   Enregistrement d’un chant
app/api/payments/       Checkout SasPay et vérification du paiement
app/paiement/retour/    Confirmation de recharge
app/globals.css         Styles
components/Chants.tsx   Liste des chants et lecteur
components/Accords.tsx  Accords, transposition, piano
supabase/migrations/    Notes de morceau et correction des accords
lib/supabase.ts         Client Supabase
lib/preferences.tsx     Traductions français/anglais et préférences visuelles
worker.py               Séparation des chants en attente
analyse.py              Tonalité et accords
schema.sql              Base de données
```

Les migrations `supabase/migrations/20261224131930_song_notes_and_chord_corrections.sql` et `supabase/migrations/20261224132118_grant_song_feature_permissions.sql` ajoutent les tables de morceau et les droits nécessaires à la correction des accords. Elles ont été appliquées au projet Supabase associé à cette application.

La migration `supabase/migrations/20261224133945_welcome_credits_and_checkout.sql` donne 10 crédits aux nouveaux comptes et consigne le bonus. Les crédits sont débités côté worker à partir de la durée mesurée par FFprobe. Les packs déjà configurés en base sont Découverte (10 crédits, 500 XOF), Musicien (60, 2 500 XOF) et Chorale (200, 7 000 XOF).

La migration `supabase/migrations/20261225223433_profile_details_and_self_edit.sql` enregistre les informations musicales du profil, récupère celles déjà fournies à l’inscription et autorise chaque utilisateur à modifier uniquement ses propres informations.

La migration `supabase/migrations/20261225232615_add_language_and_theme_preferences.sql` ajoute les préférences de langue et de thème au profil.

## Prérequis

- Node.js
- Python 3.12
- FFmpeg
- Un projet Supabase

## Installation

1. Exécuter `schema.sql` dans le SQL Editor de Supabase.
2. Créer le fichier `.env.local` à la racine :

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
SASPAY_API_KEY=sk_test_...
SASPAY_ENV=sandbox
SASPAY_COUNTRY=CI
```

La clé SasPay reste côté serveur. Passe `SASPAY_ENV` à `production` avec une clé `sk_live_...` pour utiliser l’API de production. Le checkout et le statut du paiement suivent la [documentation officielle SasPay](https://docs.saspay.me/api-reference/payments/checkout-create).

3. Installer les dépendances :

```powershell
npm install
py -3.12 -m venv ..\demucs-test
..\demucs-test\Scripts\python -m pip install "torch<2.9" "torchaudio<2.9" demucs soundfile librosa supabase python-dotenv
```

## Lancement

Dans un premier terminal :

```powershell
npm run dev
```

Dans un second terminal :

```powershell
..\demucs-test\Scripts\python worker.py
```

L’application est disponible à l’adresse http://localhost:3000.

## Commandes utiles en phase de test

Ces requêtes modifient toutes les lignes concernées. Elles ne doivent pas être exécutées en production.

```sql
update profiles set credits = 100;               -- créditer les comptes
update jobs set piano_unlocked = true;           -- afficher les accords
update jobs set musical_key = null where status = 'done';  -- relancer l’analyse
```

Après la dernière requête, exécuter `analyse.py`.

## Sécurité

- `SUPABASE_SECRET_KEY` reste côté serveur. Elle ne doit être ni publiée ni préfixée par `NEXT_PUBLIC_`.
- Vérifier que `.env.local` est exclu de Git avant tout envoi sur GitHub.

## Limites connues

- La détection d’accords est approximative. Les accords de 9e, 11e, 13e et les basses alternées (C/E) ne sont pas reconnus.
- La mesure est supposée à quatre temps (`TEMPS_PAR_ACCORD` dans `analyse.py`).
- Le worker ne traite les chants que lorsque l’ordinateur est allumé.

## Feuille de route

1. Solde de crédits et déblocage du piano depuis l’interface
2. Correction manuelle des accords
3. Transposition du son
4. Mise en ligne (Vercel et worker dans le cloud)
5. Paiement Mobile Money
