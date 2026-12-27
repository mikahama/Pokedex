# Pokédex PWA

An offline-first, installable Pokédex web app with separate tracking for regional forms, Mega Evolutions (including *Legends: Z-A* Megas), and major alternate forms. Built with Vite + React + TypeScript, bundled WebP artwork, and a simple single-user PHP backend (`api.php`).

## Features

- **1,250 curated entries**: 1,025 base species, 57 regional forms, 99 Mega/Primal forms, and 69 major battle/alternate forms.
- **Offline-first PWA**: All data (`catalog.json`, `entries.json`) and optimized `256px` WebP artwork (~14.5 MB total) are bundled locally in `dist/`. Tier 1 precaches the app shell and data immediately; Tier 2 progressively warms all artwork into Cache Storage in the background.
- **Single-user PHP backend (`api.php`)**:
  - Public visitors (not logged in) view your caught list in read-only mode.
  - Signing in enables catch toggles with optimistic updates, offline edit queuing, and automatic delta-op sync when back online.
  - Uses HMAC-SHA256 signed tokens (`HttpOnly; SameSite=Lax` cookie + Bearer header) with `password_verify`, brute-force throttling, and atomic `flock` writes to `dex.json`.
- **Canonical PokéAPI slugs**: Original display-name list is preserved in `dex.legacy.json`; `dex.json` uses canonical slugs (`vulpix-alola`, `raichu-mega-x`, `victreebel-mega`, etc.).

## Deploying to a PHP Server

1. Build the production bundle:
   ```bash
   npm run build
   ```
   This outputs everything (frontend, `artwork/`, `data/`, `sw.js`, `manifest.webmanifest`, `api.php`, `config.php.example`, `.htaccess`, and `dex.json`) to `dist/`.

2. Upload the contents of `dist/` to your PHP web host directory (root `/` or a subdirectory like `/pokedex/` — the app uses relative paths).

3. Generate your private `config.php` on your machine or server:
   ```bash
   php scripts/hash-password.php "your-username" "your-strong-password" > config.php
   ```
   Upload `config.php` alongside `api.php`. Make sure `dex.json` and its directory are writable by PHP.

4. Open the site over HTTPS and tap **Add to Home Screen** / **Install App** on your phone.

## Local Testing with PHP

```bash
php scripts/hash-password.php "owner" "changeme" > config.php
php -S 127.0.0.1:8088 -t dist
```
(Copy `config.php` into `dist/` to test against the built bundle at `http://127.0.0.1:8088/`.)

## Refreshing Data / Artwork

```bash
npm run data:build    # Fetches PokéAPI species/forms into public/data/
npm run data:artwork  # Downloads & optimizes official artwork to public/artwork/*.webp
npm run data:icons    # Regenerates PWA icons in public/icons/
```
