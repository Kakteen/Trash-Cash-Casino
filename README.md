# Trash Cash Casino

A 2D raccoon-run back-alley casino simulator built with Phaser, Vite, TypeScript (strict), and procedural Web Audio. Play money only (**Bottle Caps**) — no real money, no purchases, no ads, and all progress saves locally in `localStorage`.

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

Type-check:

```bash
npm run lint
```

## GitHub Pages Deployment

This repository includes `.github/workflows/deploy.yml` and sets `base: './'` in `vite.config.ts`.

1. Push this repository to GitHub on the `main` branch.
2. Open your repository on GitHub and go to **Settings > Pages**.
3. Under **Build and deployment > Source**, select **GitHub Actions**.
4. Every push to `main` (or manual dispatch from the **Actions** tab) will install dependencies (`npm install`), build `./dist`, and deploy to GitHub Pages.
