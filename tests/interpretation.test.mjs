// „Warunki wstępne”, „Jak to rozumieć?” i „Powiązane klauzule EN 301 549” w arkuszu są domyślnie zwinięte (uwaga PFRON 11):
// nagłówek z przyciskiem aria-expanded, treść z hidden="until-found" (Ctrl+F ją znajduje).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startServer, baseUrl, generateSheet } from './helpers.mjs';

let server, browser, url;
before(async () => { server = await startServer(); browser = await chromium.launch(); url = baseUrl(server); });
after(async () => { await browser.close(); server.close(); });

test('objaśnienia w arkuszu: domyślnie zwinięte, nagłówek z przyciskiem, rozwijanie i zwijanie', async () => {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    const errors = []; p.on('pageerror', (e) => errors.push(String(e)));
    await p.goto(url);
    await generateSheet(p);

    const toggles = p.locator('#resultsArea .interpretation-toggle');
    const n = await toggles.count();
    assert.ok(n > 0, 'są sekcje objaśnień');
    const state = await p.evaluate(() => [...document.querySelectorAll('#resultsArea .interpretation-toggle')].map((b) => {
        const body = document.getElementById(b.getAttribute('aria-controls'));
        return { exp: b.getAttribute('aria-expanded'), hidden: body && body.getAttribute('hidden'), inHeading: b.parentElement.tagName, h: body && body.getBoundingClientRect().height };
    }));
    assert.ok(state.every((s) => s.exp === 'false' && s.hidden === 'until-found' && s.inHeading === 'H4'), 'wszystkie zwinięte, przycisk w nagłówku');
    assert.ok(state.every((s) => s.h < 2), 'zwinięta treść nie zajmuje miejsca');
    const labels = await p.evaluate(() => [...new Set([...document.querySelectorAll('#resultsArea .interpretation-toggle')].map((b) => b.childNodes[0].textContent.trim()))]);
    assert.deepEqual(labels.sort(), ['Jak to rozumieć?', 'Powiązane klauzule EN 301 549', 'Warunki wstępne'], 'trzy rodzaje sekcji');
    // kolejność w karcie: objaśnienia i klauzule normy przed „Jak sprawdzić?”
    const order = await p.evaluate(() => [...document.querySelector('#resultsArea .requirement-row').querySelectorAll('.u-interpretation-header')].map((h) => h.id.split('-header-')[0]));
    assert.deepEqual(order.filter((k) => k !== 'preconditions'), ['procedure', 'norm', 'how-to-test'].filter((k) => order.includes(k)));
    // nazwy dostępne nagłówków unikalne w całym arkuszu (dopisek „dla artykuł …” dla czytników ekranu)
    const names = await p.evaluate(() => [...document.querySelectorAll('#resultsArea .u-interpretation-header')].map((h) => h.textContent.replace(/\s+/g, ' ').trim()));
    assert.equal(new Set(names).size, names.length, 'nagłówki sekcji unikalne dla czytników ekranu');

    const first = toggles.first();
    const bodyId = await first.getAttribute('aria-controls');
    await first.scrollIntoViewIfNeeded();
    await first.click();
    assert.equal(await first.getAttribute('aria-expanded'), 'true');
    assert.equal(await p.locator(`#${bodyId}`).isVisible(), true, 'po rozwinięciu treść widoczna');
    assert.ok((await p.locator(`#${bodyId}`).boundingBox()).height > 10);
    await first.press('Enter');
    assert.equal(await first.getAttribute('aria-expanded'), 'false', 'klawiatura zwija');
    assert.equal(await p.locator(`#${bodyId}`).getAttribute('hidden'), 'until-found');

    // „Jak sprawdzić?” zostaje rozwinięte jak dotąd (zwijane są w nim pojedyncze testy)
    assert.equal(await p.locator('#resultsArea [id^="how-to-test-header-"] .interpretation-toggle').count(), 0);
    assert.deepEqual(errors, []);
    await ctx.close();
});
