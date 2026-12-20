# Simple "Under Construction" site for SSGandCO

How to use:
1. Copy the `index.html` and `styles.css` files into a `docs/` folder in your repository root:
   - docs/index.html
   - docs/styles.css
2. Go to your repository Settings → Pages and publish the `main` branch from the `docs/` folder (or enable GitHub Pages from the `docs` folder).
3. Alternatively, push these files to a `gh-pages` branch and enable Pages to serve from that branch.

Quick edits:
- Edit the message inside `<p id="customMessage">...</p>` to change the construction message.
- Update the email in the "Notify me" button.
- Replace the banner by editing `.banner-graphic` in `styles.css` or substituting an image.

Want me to commit these files for you?
- Tell me which branch to push to (main/docs or create gh-pages) and I can push the files.

## AI Rope Finder on GitHub Pages

GitHub Pages is static and cannot run the image-analysis endpoint or safely hold a Google API key. The scanner calls the Cloudflare Worker in `cloudflare/rope-analyze.mjs`; the secret must be set on that Worker, not in GitHub or the page source.

From the repository root, deploy the Worker with Wrangler:

1. Run `npx wrangler login`.
2. Run `npx wrangler deploy` to create the Worker.
3. Run `npx wrangler secret put gemini_api_key_ropes` and enter the key only when Wrangler prompts for it. Wrangler deploys the new secret immediately.
4. Commit and push the updated `docs/index.html` to GitHub Pages. It is configured to call `https://ssgandco.hariprasaath-m.workers.dev`.

The Worker allows requests from `ropesandtwists.in`, `www.ropesandtwists.in`, and the repository's GitHub Pages origin. Keep the API key as a Cloudflare Worker secret; do not commit it.

The Worker uses `gemini-3.5-flash-lite` for image analysis. If `GEMINI_MODEL` is set to the retired `gemini-2.5-flash`, the Worker automatically uses the supported replacement instead.

The analysis prompt asks for clearer or single-rope photos when needed, distinguishes finished products from loose ropes, and avoids treating visual material estimates or label text as verified specifications. It returns matching English and Tamil guidance.

The separate Carpet & Mat Visual Check sends `analysisType: "carpet"` to the same Worker. It describes visible condition and general care suggestions, and provides rough photo-based estimates of visible dust/soiling coverage and surface color proportions, rounded to the nearest 5%. These percentages are not measurements; lighting, shadows, patterns, wear, and image quality affect them. It cannot establish exact age or lifespan, diagnose contamination, or confirm mold, bacteria, allergens, or infection.

The Rope Finder and Carpet & Mat interface, analysis text, and audio follow the site's English/Tamil language switch. Only the selected language is shown at a time; users can switch languages without running the image analysis again.

Images larger than 4 MB are resized and JPEG-compressed in the browser before they are sent to the Worker. Smaller supported images are sent unchanged.

Rope Finder feedback (vote, optional comment, and identified rope labels) is stored only in each visitor's browser, not sent to the site or Worker. Uploaded images are not stored with feedback. Visitors can download the browser's saved feedback as JSON to share for review.
