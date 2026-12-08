// Prerender: bake a static snapshot of each page into its .dc.html so content paints
// before React and the dc-runtime boot. The live app renders hidden underneath and
// replaces the snapshot as soon as it is ready (see HANDOFF below).
//
// Usage (from the repo root, with the site served locally, e.g. `npx serve -l 5173`
// with cleanUrls off):
//   cd tools && npm i --no-save puppeteer-core && cd ..
//   node tools/prerender.mjs http://localhost:5173/
// Re-run after editing any page or component. Set CHROME_PATH if Edge isn't at the default path.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, capture } from './capture.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = (process.argv[2] || 'http://localhost:5173/').replace(/\/?$/, '/');
const PAGES = ['Home', 'About', 'Work', 'WhatWeDo', 'Technology', 'Insights', 'Contact'];
const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 3 };
const HEAD_START = '<!--hz-ssr-head-->', HEAD_END = '<!--/hz-ssr-head-->';
const BODY_START = '<!--hz-ssr-->', BODY_END = '<!--/hz-ssr-->';

const stripBlock = (s, a, b) => { const i = s.indexOf(a); if (i < 0) return s; const j = s.indexOf(b, i); return s.slice(0, i) + s.slice(j + b.length).replace(/^\r?\n/, ''); };
const clean = html => html.replace(/ data-dc-tpl="\d+"/g, '');

// CSS that only applies to the snapshot (inside its shadow root).
const SNAP_CSS = `
:host{display:block}
:host>.sc-host{height:100%}
/* Only the first screen needs painting before handoff: skip rendering everything below it
   until scrolled to (this also stops its animations), so first paint isn't held by rasterizing the full page. */
:host>.sc-host>main>:not(:first-child),:host>.sc-host>.sc-host:not([data-sc-name=SiteNav]){content-visibility:auto;contain-intrinsic-size:auto 900px}
@media (max-width:899px){.hz-vd{display:none}}
@media (min-width:900px){.hz-vm{display:none}}
@media (max-width:1099px),(max-height:759px){[data-hero-cards]{display:none}}
@media (max-height:639px) and (min-width:700px){[data-hero-lead]{display:none}}
@keyframes hzSsrUp{from{transform:translateY(105%)}to{transform:none}}
@keyframes hzSsrFade{from{opacity:.01}to{opacity:1}}
@keyframes hzSsrRise{from{transform:translateY(24px)}to{transform:none}}`;

// Page-level CSS: hide the live app (layout kept, so its measurements are right) until handoff.
const DOC_CSS = `html.hz-ssr #dc-root{visibility:hidden!important}#hz-ssr{position:absolute;top:0;left:0;width:100%;height:100%}`;

function handoff({ intro, preloader }) {
  return `<script>(function(){
var h=document.getElementById('hz-ssr'),de=document.documentElement,sr=h&&h.shadowRoot;
if(window.__hzCapture||!sr){if(h)h.remove();return;}
de.classList.add('hz-ssr');window.__hzSSR=true;
var t0=performance.now(),hold=0;${intro ? `
// Hero intro (the hero always fills the first screen, so no layout reads are needed).
sr.querySelectorAll('[data-hero] [data-split]').forEach(function(s){s.querySelectorAll('[data-lni]').forEach(function(l,i){var d=0.1+i*0.08;l.style.animation='hzSsrUp .9s cubic-bezier(.16,1,.3,1) '+d+'s both';hold=Math.max(hold,(d+0.9)*1e3);});});
sr.querySelectorAll('[data-hero] [data-in]').forEach(function(e){var d=parseFloat(e.getAttribute('data-in'))||0;e.style.animation='hzSsrFade .7s ease-out '+d+'s both,hzSsrRise .9s cubic-bezier(.16,1,.3,1) '+d+'s both';hold=Math.max(hold,(d+0.9)*1e3);});` : ''}${preloader ? `
var seen=false;try{seen=sessionStorage.getItem('hz-seen')==='1';sessionStorage.setItem('hz-seen','1');}catch(e){}
var pl=sr.querySelector('[data-preloader]');
if(pl&&!seen&&!(window.HZ_HONOR_REDUCED_MOTION===true&&matchMedia('(prefers-reduced-motion: reduce)').matches)){
document.body.appendChild(pl);pl.style.display='flex';var ov=de.style.overflow;de.style.overflow='hidden';
var cnt=pl.querySelector('[data-pl-count]'),s0=performance.now(),done=false;
var fin=function(){if(done)return;done=true;de.style.overflow=ov;pl.style.clipPath='inset(0 0 100% 0)';setTimeout(function(){pl.remove();},1000);};
var tick=function(t){if(done)return;var p=Math.min(1,Math.max(0,(t-s0)/1300));cnt.textContent=String(Math.round(p*100)).padStart(2,'0');if(p<1)requestAnimationFrame(tick);else setTimeout(fin,150);};
requestAnimationFrame(tick);pl.addEventListener('click',fin);}` : ''}
var ready=function(){var r=document.getElementById('dc-root');return r&&r.querySelector('main')&&!r.querySelector('.sc-placeholder');};
var check=function(){if(ready()&&performance.now()-t0>=hold){requestAnimationFrame(function(){h.remove();de.classList.remove('hz-ssr');});}else setTimeout(check,40);};
check();})();</script>`;
}

const browser = await launch();
try {
  for (const name of PAGES) {
    const file = path.join(ROOT, `${name}.dc.html`);
    const url = BASE + `${name}.dc.html`;
    const d = await capture(browser, url, DESKTOP);
    const m = await capture(browser, url, MOBILE);
    // The nav is the only viewport-dependent template: embed both variants, picked by media query.
    if (!d.nav || !m.nav || d.html.split(d.nav).length !== 2) throw new Error(`${name}: SiteNav host not found/unique`);
    let snap = d.html.replace(d.nav, () => `<div class="hz-vd">${d.nav}</div><div class="hz-vm">${m.nav}</div>`);
    if (d.html.replace(d.nav, '') !== m.html.replace(m.nav, '')) console.warn(`  ! ${name}: desktop/mobile differ outside the nav; desktop used`);
    snap = clean(snap);
    const isHome = name === 'Home';
    const body = `${BODY_START}\n<style>${DOC_CSS}\n${d.css}</style>\n<div id="hz-ssr"><template shadowrootmode="open"><style>${d.css}\n${SNAP_CSS}</style>${snap}</template></div>\n${handoff({ intro: isHome, preloader: isHome })}\n${BODY_END}\n`;
    // Static title/meta/fonts (marked so the next capture ignores them).
    const head = `${HEAD_START}\n${d.head.map(h => clean(h).replace(/^<(\w+)/, '<$1 data-hz-ssr')).join('\n')}\n${HEAD_END}\n`;

    let src = fs.readFileSync(file, 'utf8');
    src = stripBlock(stripBlock(src, HEAD_START, HEAD_END), BODY_START, BODY_END);
    src = src.replace('</head>', head + '</head>');
    src = src.replace(/<body>\r?\n/, m0 => m0 + body);
    fs.writeFileSync(file, src);
    console.log(`${name}: snapshot ${(snap.length / 1024).toFixed(0)} KB, css ${(d.css.length / 1024).toFixed(0)} KB`);
  }
} finally {
  await browser.close();
}
