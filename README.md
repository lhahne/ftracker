# FlowTrack

FlowTrack is a lightweight static web app designed for Cloudflare Pages. It stores tasks in
`localStorage`, making it fast to deploy and easy to customize.

## Quick start

Open `public/index.html` directly in a browser, or run a local server:

```bash
python3 -m http.server --directory public 4173
```

Then visit http://localhost:4173.

## Deploy to Cloudflare Pages

1. Push this repository to GitHub (or another Git provider supported by Cloudflare Pages).
2. In Cloudflare Pages, create a new project and select this repo.
3. Use these build settings:
   - **Build command:** *(leave empty)*
   - **Build output directory:** `public`
4. Save and deploy.

That’s it — every commit to your main branch will trigger a new deployment.
