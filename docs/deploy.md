# Deploying to GitHub Pages

The live site is <https://irxd.github.io/tagy/>. Every push to `main` builds and deploys it through `.github/workflows/deploy.yml` (repository **Settings → Pages → Source: GitHub Actions**).

- **Base path**: the workflow builds with `TAGY_BASE=/tagy/`. Without that variable the app builds for the root of a domain, so any other static host works too.
- **App routes** (`/invoices/…`, `/settings`) work because the build copies `index.html` to `404.html`, which Pages serves for unknown paths.
- **Content-Security-Policy**: Pages can't send custom headers, so the build puts the policy from `public/_headers` in a `<meta>` tag. Hosts that read `_headers` also get the caching and security headers. `e2e/csp.spec.ts` runs the app under this policy.
- **Updates**: the service worker shows "A new version of Tagy is ready — Reload" instead of reloading on its own.
- **Data**: invoices are stored in the browser per web address. When the address changes, export a backup on the old one and import it on the new one.
