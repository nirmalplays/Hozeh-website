// Capture the pure template render (no effects) of a page at a given viewport.
import puppeteer from 'puppeteer-core';
export async function launch() {
  return puppeteer.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: 'new' });
}
export async function capture(browser, url, vp) {
  const page = await browser.newPage();
  await page.setViewport(vp);
  await page.evaluateOnNewDocument(() => { window.__hzCapture = true; });
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 90000 });
  await page.waitForFunction(() => { const r = document.getElementById('dc-root'); return r && r.querySelector('main, header') && !r.querySelector('.sc-placeholder'); }, { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  const out = await page.evaluate(() => {
    const root = document.getElementById('dc-root');
    const css = [...document.head.querySelectorAll('style')].map(s => s.textContent).join('\n');
    const head = [...document.head.querySelectorAll('title, meta[name=description], meta[name=theme-color], meta[property], link[rel=icon], link[rel=stylesheet]')].filter(e => !e.hasAttribute('data-hz-ssr')).map(e => e.outerHTML);
    const nav = root.querySelector('.sc-host[data-sc-name=SiteNav]');
    // Below the first screen the snapshot is only a placeholder until handoff: don't let its
    // images and video posters compete for bandwidth with what the first screen needs.
    const clone = root.cloneNode(true);
    // Only the first two blocks are kept at all (the live page replaces the snapshot long before
    // anyone scrolls further), which keeps the HTML small and the pre-handoff DOM/style work low.
    clone.querySelectorAll(':scope > .sc-host > main > :nth-child(n+3), :scope > .sc-host > .sc-host:not([data-sc-name=SiteNav])').forEach(e => e.remove());
    const below = [...clone.querySelectorAll(':scope > .sc-host > main > :not(:first-child)')];
    below.forEach(b => {
      b.querySelectorAll('video[poster]').forEach(v => v.removeAttribute('poster'));
      b.querySelectorAll('img').forEach(i => { i.setAttribute('loading', 'lazy'); i.removeAttribute('fetchpriority'); });
    });
    return { html: clone.innerHTML, nav: nav ? nav.innerHTML : null, css, head };
  });
  await page.close();
  return out;
}
