# Hozeh — website

Static site exported from Claude Design. No build step: plain HTML pages (`*.dc.html`) rendered by `support.js`, with shared effects in `hz-fx.js`.

## Run locally

```bash
python3 -m http.server 8080
# open http://localhost:8080/Home.dc.html
```

## Deploy (Vercel)

Import this repo at vercel.com/new → Framework preset **Other**, no build command, output directory `.`.
`vercel.json` maps `/` to the home page and gives clean routes (`/about`, `/work`, …).

## Assets you need to add

These binary files aren't in the repo yet — add them at these paths:

- `assets/team/nirmal.jpg`, `assets/team/allan.jpg`, `assets/team/ludo.png` (team photos)
- `assets/og-image.png` (social share image, 1200×630)

Videos are self-hosted in `assets/video/`. `BgVideo` with `treatment="duotone"` plays the `*-mono.mp4` file and `assets/posters/*-mono.webp` poster, which have the grayscale + contrast(1.1) + brightness(.85) look baked in, so no CSS filter runs on every video frame. The colour original (`*.mp4`) is only loaded on first hover of a `[data-life]` card, for the "comes to life" effect.

To add a new background video `hf_X.mp4`, also create its mono version and poster:

```bash
L="clip(((val/255-0.5)*1.1+0.5)*0.85*255\,0\,255)"
G=".2126:.7152:.0722:0:.2126:.7152:.0722:0:.2126:.7152:.0722:0"
ffmpeg -i hf_X.mp4 -an -c:v libx264 -preset slow -crf 26 -movflags +faststart -colorspace bt709 -color_primaries bt709 -color_trc bt709   -vf "scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=gbrp,colorchannelmixer=$G,lutrgb=r=$L:g=$L:b=$L,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" hf_X-mono.mp4
ffmpeg -ss 0 -i hf_X.mp4 -frames:v 1 -vf "format=gbrp,colorchannelmixer=$G,lutrgb=r=$L:g=$L:b=$L" -c:v libwebp -quality 80 ../posters/hf_X-mono.webp
```

## Performance notes

- React is served from `assets/vendor/` (same origin) via `window.__resources` in each page head; this also stops the runtime re-fetching the page and rendering it twice.
- Pages load `support.min.js` (esbuild-minified `support.js`). If `support.js` is regenerated, re-minify: `npx esbuild support.js --minify --outfile=support.min.js`.
- Each page head preloads its components, fonts CSS and (home/technology) the hero poster, and has speculation rules so internal links prerender on hover.
- Avoid `filter`, `backdrop-filter` and `mix-blend-mode` on large or continuously animating layers, and animate `transform`/`opacity` rather than `top`/`left`. Scroll effects in `hz-fx.js` read layout first and return a write function.

## Before launch

- Wire the contact form (`Contact.dc.html` → `submitContact`) and the newsletter form (`Insights.dc.html`).
- Swap the Instagram / LinkedIn / GitHub links for Hozeh's real profiles.
- Confirm `hello@hozeh.com` and the response-time line on the contact page.
