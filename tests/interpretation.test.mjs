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

    // „Jak sprawdzić?” to ta sama sekcja rozwijalna, ale otwarta na start; pozostałe są zwinięte
    const toggles = p.locator('#resultsArea .interpretation-toggle:not([aria-controls^="how-to-test-body-"])');
    const howTo = p.locator('#resultsArea .interpretation-toggle[aria-controls^="how-to-test-body-"]');
    assert.ok(await howTo.count() > 0, 'są sekcje „Jak sprawdzić?”');
    assert.equal(await howTo.evaluateAll((bs) => bs.every((b) => b.getAttribute('aria-expanded') === 'true' && !document.getElementById(b.getAttribute('aria-controls')).hasAttribute('hidden'))), true, '„Jak sprawdzić?” otwarte na start');
    const n = await toggles.count();
    assert.ok(n > 0, 'są sekcje objaśnień');
    const state = await p.evaluate(() => [...document.querySelectorAll('#resultsArea .interpretation-toggle:not([aria-controls^="how-to-test-body-"])')].map((b) => {
        const body = document.getElementById(b.getAttribute('aria-controls'));
        return { exp: b.getAttribute('aria-expanded'), hidden: body && body.getAttribute('hidden'), inHeading: b.parentElement.tagName, h: body && body.getBoundingClientRect().height };
    }));
    assert.ok(state.every((s) => s.exp === 'false' && s.hidden === 'until-found' && s.inHeading === 'H4'), 'wszystkie zwinięte, przycisk w nagłówku');
    assert.ok(state.every((s) => s.h < 2), 'zwinięta treść nie zajmuje miejsca');
    const labels = await p.evaluate(() => [...new Set([...document.querySelectorAll('#resultsArea .interpretation-toggle:not([aria-controls^="how-to-test-body-"])')].map((b) => b.childNodes[0].textContent.trim()))]);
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

    // „Jak sprawdzić?” można zwinąć i rozwinąć jak pozostałe
    const h = howTo.first();
    await h.scrollIntoViewIfNeeded();
    await h.click();
    assert.equal(await h.getAttribute('aria-expanded'), 'false');
    await h.click();
    assert.equal(await h.getAttribute('aria-expanded'), 'true');
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('przeglądarka wymagań: wszystkie sekcje kart rozwijalne i zwinięte; wg ustawy są powiązane klauzule normy; kryteria jak reszta', async () => {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    const errors = []; p.on('pageerror', (e) => errors.push(String(e)));
    await p.goto(new URL('wymagania.html', url).href);
    await p.waitForSelector('.browser-category-card');
    const closed = () => p.evaluate(() => {
        const bs = [...document.querySelectorAll('#browser-requirements-list .browser-card .interpretation-toggle')];
        return { n: bs.length, ok: bs.every((b) => b.getAttribute('aria-expanded') === 'false' && b.parentElement.tagName === 'H4' && document.getElementById(b.getAttribute('aria-controls')).getAttribute('hidden') === 'until-found'),
            plain: document.querySelectorAll('#browser-requirements-list .browser-card h4.u-interpretation-header:not(:has(button)), #browser-requirements-list .browser-criteria').length };
    });
    // wg ustawy: Art. 9 (terminale)
    await p.click('.browser-category-card >> nth=2');
    await p.waitForSelector('#browser-requirements-list .browser-card');
    let s = await closed();
    assert.ok(s.n > 0 && s.ok, 'ustawa: sekcje zwinięte, przycisk w nagłówku');
    assert.equal(s.plain, 0, 'brak sekcji poza komponentem rozwijalnym');
    const norm = p.locator('#browser-requirements-list .interpretation-toggle', { hasText: 'Powiązane klauzule EN 301 549' }).first();
    assert.ok(await norm.count() > 0, 'powiązane klauzule normy w widoku wg ustawy');
    await norm.click();
    assert.ok(await p.locator('#browser-requirements-list .clause-tag').first().isVisible(), 'klauzule widoczne po rozwinięciu');
    // wg normy: kryteria sukcesu jako sekcja rozwijalna
    await p.click('#btn-view-technical');
    await p.click('.browser-category-card >> nth=8');
    await p.waitForSelector('#browser-requirements-list .browser-card');
    s = await closed();
    assert.ok(s.n > 0 && s.ok, 'norma: sekcje zwinięte');
    assert.equal(s.plain, 0);
    assert.ok(await p.locator('#browser-requirements-list .interpretation-toggle', { hasText: 'Kryteria sukcesu' }).count() > 0, 'kryteria sukcesu jako sekcja');
    assert.deepEqual(errors, []);
    await ctx.close();
});
