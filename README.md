# Ojo David Oluwadarasimi | Portfolio

Cinematic Engineering portfolio. Plain HTML, CSS and JavaScript. No build step, no dependencies.

## Structure
- `index.html` page markup, SEO and Open Graph tags
- `css/style.css` design tokens, layout, motion and responsive rules
- `js/main.js` menu, scroll reveals, particle field, copy email, parallax
- `assets/` transparent portrait (`portrait.webp`, `portrait-sm.webp`), `og.jpg`, and the identity image set (`identity-loader.webp`, `identity-logo.webp`, `favicon-32.png`, `icon-192.png`, `apple-touch-icon.png`, plus `favicon.ico` in the root)

## Run locally
Open `index.html` in a browser, or run `python3 -m http.server` in this folder.

## Deploy
Netlify: drag this folder in, or connect the repository (publish directory is the root, no build command).

## Project banners
Banners live in `assets/scorewise.webp` and `assets/kicks-and-cuffs.webp`. To change one, replace the file keeping the same name; each `.vis` block in `index.html` sets its own aspect ratio with `--ar`.

## Design tokens
Accent `#00E676`, background `#090B0D`. Change them in `:root` at the top of `css/style.css`.

## Upgrade notes
- New sections: Engineering Approach, Currently Building, case studies (inside each project), Engineering Notebook, Systems Lab, GitHub.
- `css/sections.css` styles the new sections. `js/data.js` holds Notebook articles, planned lab experiments and the repo list: add real entries there only.
- `js/github.js` loads public repo info from the GitHub API and falls back to static text if it fails.
- Résumé: `assets/Ojo-David-Oluwadarasimi-Resume.pdf` (linked from About and Contact).

## Capabilities
- `css/capabilities.css`: "What I Can Build" (6 cards, real screenshots for 01 to 03, labelled illustrative graphics for 04 to 06).

## Motion layer
- `js/typing.js`: About "Read more" types the rest of the text like a person (variable speed, punctuation pauses, hesitations, corrected typos). Runs on timers, so it continues while scrolling. "Skip typing" finishes instantly.
- `js/motion.js` + `css/motion.css`: scroll progress bar, cards that fold open as they scroll in, 3D tilt and spotlight on hover, magnetic buttons, skills marquee bands, and the eyes that peek in, follow the pointer and blink.
- `js/bg.js`: ambient glows, a slow grid and floating particles.
- All of it is off for visitors who prefer reduced motion.


## What I Can Build
Shows the three cards that have real screenshots.

## Identity (loading screen, logo, favicon)
One image drives all three. Your photo was exported as `assets/identity-loader.webp` (360px), `assets/identity-logo.webp` (header, 192px shown at 44px), and the favicon set (`favicon.ico`, `assets/favicon-32.png`, `assets/icon-192.png`, `assets/apple-touch-icon.png`). To change the image, replace those files keeping the names.
- `css/identity.css` holds the loading screen, header brand and About layout.
- `js/loader.js` keeps the loading screen up for at least 5 seconds and until fonts, the page load event and the hero portrait are ready, with a 12 second ceiling. It runs once per real page load, never on menu or anchor clicks. Reduced motion gets a plain fade.
