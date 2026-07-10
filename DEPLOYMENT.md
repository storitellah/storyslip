# Deploying StorySlip to Cloudflare Pages

StorySlip is a fully static site (no build step, no backend), which makes
Cloudflare Pages deployment very simple.

## Option A — Connect the GitHub repo (recommended)

1. Push this repository to GitHub (public or private).
2. Log in to the [Cloudflare dashboard](https://dash.cloudflare.com/) and go to
   **Workers & Pages → Create → Pages → Connect to Git**.
3. Authorize Cloudflare to access your GitHub account and select this repository.
4. Configure the build:
   - **Project name:** `storyslip` (or anything you like)
   - **Production branch:** `main`
   - **Framework preset:** `None`
   - **Build command:** *(leave empty)*
   - **Build output directory:** `/`
5. Click **Save and Deploy**.
6. Your app is live at `https://<project-name>.pages.dev`. Every push to `main`
   redeploys automatically; pushes to other branches create preview deployments.

## Option B — Direct upload (no Git connection)

1. Go to **Workers & Pages → Create → Pages → Upload assets**.
2. Drag the repository folder (everything except `.git/` and `tools/`) into the
   upload box.
3. Deploy.

## Option C — Wrangler CLI

```bash
npm install -g wrangler
wrangler login
wrangler pages deploy . --project-name storyslip
```

## Custom domain

In your Pages project: **Custom domains → Set up a custom domain**, then follow
the DNS instructions (automatic if the domain is already on Cloudflare).

## Notes

- **HTTPS is automatic** on Pages, which is required for the service worker
  (offline mode) and the optional GPS button.
- **Cache headers:** the included `_headers` file gives icons/images long cache
  lifetimes while keeping `index.html`, CSS, JS and the service worker fresh.
- **Service worker updates:** when you change any app file, bump the `CACHE`
  version string at the top of `service-worker.js` (e.g. `storyslip-v1.0.1`) so
  returning visitors pick up the new version.
- No environment variables, functions, or KV storage are needed.
