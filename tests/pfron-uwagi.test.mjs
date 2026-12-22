// Uwagi PFRON (raport dostępności, grudzień 2026): słownik pojęć jako druga droga dotarcia (WCAG 2.4.5),
// jednolita nazwa „Słownik pojęć”, pełne słowo „Według” w panelu, nagłówek h1 w widoku wyboru przedmiotu oceny.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startServer, baseUrl, goTo } from './helpers.mjs';

let server, browser, url;
before(async () => { server = await startServer(); browser = await chromium.launch(); url = baseUrl(server); });
after(async () => { await browser.close(); server.close(); });

const newPage = async (viewport = { width: 1440, height: 900 }) => {
    const ctx = await browser.newContext({ viewport, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    p.errors = []; p.on('pageerror', (e) => p.errors.push(e.message));
    return p;
};

test('słownik: kafelek na stronie startowej otwiera okno, Escape zwraca fokus na kafelek', async () => {
    const p = await newPage();
    await p.goto(url);
    const tile = p.locator('#hero-open-glossary');
    await tile.waitFor();
    assert.match(await tile.innerText(), /^Słownik pojęć/);
    await tile.focus();
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => document.getElementById('glossaryModal').open);
    assert.equal(await p.locator('#glossaryTitle').innerText(), 'Słownik pojęć', 'nazwa kafelka = tytuł okna');
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.getElementById('glossaryModal').open);
    assert.equal(await p.evaluate(() => document.activeElement.id), 'hero-open-glossary');
    assert.deepEqual(p.errors, []);
});

test('nazwy: słownik i przełącznik układu mają jednolite, pełne etykiety', async () => {
    const p = await newPage();
    await p.goto(url);
    await p.waitForSelector('#np-panel', { state: 'attached' });
    const names = await p.evaluate(() => [...document.querySelectorAll('#np-panel [data-act="glossary"], #np-rail [data-rail="glossary"], #btn-show-glossary')]
        .map((e) => (e.getAttribute('aria-label') || e.textContent).replace(/\s+/g, ' ').trim()));
    assert.ok(names.length >= 1);
    for (const n of names) assert.equal(n, 'Słownik pojęć');
    // przełącznik układu w panelu karty przeglądarki wymagań (okno o nazwie 'ozpad-wymagania')
    const b = await newPage();
    await b.addInitScript(() => { window.name = 'ozpad-wymagania'; });
    await b.goto(url + '#wymagania');
    await b.waitForSelector('.np-browse-radio');
    const labels = await b.locator('.np-browse-radio').allInnerTexts();
    assert.deepEqual(labels.map((t) => t.trim()), ['Według ustawy', 'Według normy']);
});

test('widok wyboru przedmiotu oceny ma nagłówek h1', async () => {
    const p = await newPage();
    await p.goto(url);
    await goTo(p, 'new');
    await p.waitForSelector('#productFieldset');
    assert.equal(await p.locator('h1:visible').count(), 1);
    assert.equal(await p.locator('h1:visible').innerText(), 'Arkusz oceny zgodności z PAD');
});
