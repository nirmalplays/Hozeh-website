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

For the low-GPU mode (below) each video also needs a `-tint` version with the purple tint baked in
(`python tools/tint/mkcube.py 0.22` writes `tint.cube`, an exact LUT of the `mix-blend-mode:color` overlay):

```bash
ffmpeg -i hf_X.mp4 -an -c:v libx264 -preset slow -crf 26 -movflags +faststart -colorspace bt709 -color_primaries bt709 -color_trc bt709   -vf "scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=gbrp,colorchannelmixer=$G,lutrgb=r=$L:g=$L:b=$L,lut3d=tint.cube:interp=tetrahedral,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" hf_X-tint.mp4
ffmpeg -i ../posters/hf_X-mono.webp -vf "format=gbrp,lut3d=tint.cube:interp=tetrahedral" -c:v libwebp -quality 80 ../posters/hf_X-tint.webp
```

## Performance notes

- **Low-GPU mode.** Browsers drawing without a GPU (e.g. hardware acceleration switched off, common in Brave) can't blend or blur over a playing video smoothly. The page head checks once, in a worker, whether WebGL would be software-rendered and caches the answer (`localStorage['hz-gpu']`). If so it sets `html.hz-lowgpu`, which: plays the `-tint` videos/posters instead of a blend overlay, drops `backdrop-filter`, hides the 5% film grain, pauses decorative loops marked `data-lowgpu-still`, and skips the hover colour video. Everyone with a GPU gets the normal path.

- React is served from `assets/vendor/` (same origin) via `window.__resources` in each page head; this also stops the runtime re-fetching the page and rendering it twice.
- Pages load `support.min.js` (esbuild-minified `support.js`). If `support.js` is regenerated, re-minify: `npx esbuild support.js --minify --outfile=support.min.js`.
- Each page head preloads (at low priority, so they never delay first paint) React and its components, plus the body font and (home/technology) the hero poster, and has speculation rules so internal links prerender on hover.
- Fonts are self-hosted in `assets/fonts/` (`fonts-v2.css` + woff2 from Google Fonts; Geist latin is preloaded and uses `font-display:block`, so the first paint is already in its final font). If the font set changes, regenerate the files and bump the CSS file name (assets are cached immutably).
- **Prerendered first paint.** Each page has a static snapshot of its first render baked in between `<!--hz-ssr-->` markers (inside a declarative shadow root, so it never clashes with the live app's IDs/selectors). It paints immediately; React renders the live page hidden underneath and replaces the snapshot as soon as it is ready (on Home, after the hero intro). Browsers without declarative shadow DOM just skip it. **After editing any page or component, re-run the prerender** with the site served locally (`npx serve -l 5173` with `cleanUrls` off):
  ```
  cd tools && npm i && cd ..
  node tools/prerender.mjs http://localhost:5173/
  ```
  Component `componentDidMount`s start with `if (window.__hzCapture) return;` so the capture records the pure template before effects run — keep that line in new components.
- Avoid `filter`, `backdrop-filter` and `mix-blend-mode` on large or continuously animating layers, and animate `transform`/`opacity` rather than `top`/`left`. Scroll effects in `hz-fx.js` read layout first and return a write function.

## Before launch

- Wire the contact form (`Contact.dc.html` → `submitContact`) and the newsletter form (`Insights.dc.html`).
- Swap the Instagram / LinkedIn / GitHub links for Hozeh's real profiles.
- Confirm `hello@hozeh.com` and the response-time line on the contact page.
