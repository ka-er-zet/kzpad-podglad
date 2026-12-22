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
    await b.goto(new URL('wymagania.html', url).href);
    await b.waitForSelector('.np-browse-radio');
    const labels = await b.locator('.np-browse-radio').allInnerTexts();
    assert.deepEqual(labels.map((t) => t.trim()), ['Według ustawy', 'Według normy']);
    // oba przełączniki (strona i panel) to natywne przyciski radiowe w fieldset
    assert.equal(await b.locator('fieldset.view-switcher input[type="radio"]').count(), 2);
    assert.equal(await b.locator('fieldset.np-browse-switch input[type="radio"]').count(), 2);
    assert.equal(await b.locator('[role="radio"], [role="radiogroup"]').count(), 0);
    await b.locator('#btn-view-legal').focus();
    await b.keyboard.press('ArrowRight');
    assert.equal(await b.locator('#btn-view-technical').isChecked(), true, 'strzałka zmienia wybór na stronie');
    await b.waitForSelector('.np-browse-switch [data-bview="technical"]:checked');
});

test('widok wyboru przedmiotu oceny ma nagłówek h1', async () => {
    const p = await newPage();
    await p.goto(url);
    await goTo(p, 'new');
    await p.waitForSelector('#productFieldset');
    assert.equal(await p.locator('h1:visible').count(), 1);
    assert.equal(await p.locator('h1:visible').innerText(), 'Arkusz oceny zgodności z PAD');
});

test('instrukcja: tabele bez przewijania nie są punktami Tab; po Enter na spisie Tab idzie dalej w treści rozdziału', async () => {
    const p = await newPage();
    await p.addInitScript(() => { window.name = 'ozpad-instrukcja'; });
    await p.goto(new URL('instrukcja.html', url).href);
    await p.waitForSelector('#manual-body .manual-chapter');
    assert.equal(await p.locator('#manual-body .manual-table-wrap[tabindex]').count(), 0, 'szeroki ekran: tabele się nie przewijają');
    // wąski ekran: tabele mają minimalną szerokość, przewijają się i muszą być osiągalne klawiaturą
    await p.setViewportSize({ width: 500, height: 800 });
    await p.waitForFunction(() => document.querySelectorAll('#manual-body .manual-table-wrap[tabindex="0"]').length > 0);
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.waitForFunction(() => document.querySelectorAll('#manual-body .manual-table-wrap[tabindex]').length === 0);
    // Enter na pkcie 6 spisu → fokus na nagłówku rozdziału; Tab nie może skoczyć do tabeli z rozdziału 7
    await p.locator('#np-manual-slot a[data-mtarget="manual-ch-nawigacja"]').focus();
    await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(() => document.activeElement.id), 'manual-ch-nawigacja-h');
    await p.keyboard.press('Tab');
    assert.equal(await p.evaluate(() => !!document.activeElement.closest('.manual-table-wrap')), false);
});

for (const [karta, plik, nazwa] of [['instrukcja', 'instrukcja.html', 'ozpad-instrukcja'], ['przeglądarka', 'wymagania.html', 'ozpad-wymagania']]) {
    test(`${karta}: Tab od wejścia na stronę idzie przez skiplink, cały panel, a dopiero potem treść`, async () => {
        const p = await newPage();
        await p.addInitScript((n) => { window.name = n; }, nazwa);
        await p.goto(new URL(plik, url).href);
        await p.waitForSelector('#np-panel .np-browse-link');
        await p.waitForTimeout(400);
        const seq = [];
        for (let i = 0; i < 80; i++) {
            await p.keyboard.press('Tab');
            seq.push(await p.evaluate(() => {
                const e = document.activeElement;
                return e.id === 'skip-link' ? 'skip' : e.closest('#np-panel') ? 'panel' : e.closest('#main-content') ? 'treść' : 'inne';
            }));
            if (seq.at(-1) === 'treść') break;
        }
        assert.equal(seq[0], 'skip', seq.join(' '));
        assert.equal(seq.at(-1), 'treść', seq.join(' '));
        assert.ok(seq.slice(1, -1).length > 5 && seq.slice(1, -1).every((z) => z === 'panel'), seq.join(' '));
    });
}
