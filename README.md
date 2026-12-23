# Reinhard Esteban · portfolio

A static, single-page portfolio: plain HTML, CSS and JavaScript with a WebGL figure (three.js from a CDN). No build step.

- `index.html` · the page
- `css/` · tokens, base and page styles
- `js/` · page behaviour (`ui.js`) and the 3D scene (`scene.js`, `props.js`, `body.js`)
- `assets/` · images, project posters, the 3D model, logo and the resume PDF
- `sw.js` · service worker (network-first for HTML/CSS/JS, cache-first for images and the model). Bump `VERSION` after replacing an image under the same file name.

Deployed on Vercel from `main`; `vercel.json` turns off the build, serves the folder as is, sets cache headers and redirects the old site's URLs.
The previous Vue version of the site is kept on the `old-vue-site` branch.

Run locally: `python3 -m http.server` in this folder, then open http://localhost:8000.
