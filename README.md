# Séparateur audio

Application web destinée aux musiciens et aux chorales. Elle sépare les pistes d’un chant, détecte sa tonalité et ses accords, puis les affiche sur un piano virtuel.

## Fonctionnalités

- Comptes utilisateurs (e-mail et mot de passe)
- Envoi de fichiers audio ou vidéo (50 Mo maximum)
- Séparation en quatre pistes : voix, batterie, basse et autres
- Lecteur synchronisé avec coupure et solo par piste
- Détection de la tonalité et des accords
- Transposition des accords et du piano (le son n’est pas transposé)
- Débit de crédits par minute entamée, remboursé en cas d’échec de la séparation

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
app/api/jobs/route.ts   Enregistrement d’un chant
app/globals.css         Styles
components/Chants.tsx   Liste des chants et lecteur
components/Accords.tsx  Accords, transposition, piano
lib/supabase.ts         Client Supabase
worker.py               Séparation des chants en attente
analyse.py              Tonalité et accords
schema.sql              Base de données
```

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
```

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