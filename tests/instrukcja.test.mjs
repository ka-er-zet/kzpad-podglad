// Instrukcja użytkownika: osobna strona instrukcja.html (własna karta jak przeglądarka wymagań), spis w panelu, plik ODT.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { ROOT, startServer, baseUrl } from './helpers.mjs';

let server, browser, url;
before(async () => { server = await startServer(); browser = await chromium.launch(); url = baseUrl(server); });
after(async () => { await browser.close(); server.close(); });

const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'clauses_json', 'instrukcja.json'), 'utf8'));

test('dane instrukcji: każdy rozdział ma unikalny identyfikator, tytuł i niepuste bloki znanych typów', () => {
    const ids = new Set();
    for (const c of data.chapters) {
        assert.ok(c.id && c.title && c.blocks.length, `rozdział ${c.id}`);
        assert.ok(!ids.has(c.id), `powtórzony id ${c.id}`); ids.add(c.id);
        for (const b of c.blocks) {
            assert.ok(['p', 'h3', 'ol', 'ul', 'note', 'table'].includes(b.t), `typ bloku ${b.t}`);
            if (b.t === 'ol' || b.t === 'ul') assert.ok(b.items.length > 0);
            if (b.t === 'table') { assert.ok(b.caption && b.head.length >= 2 && b.rows.length > 0); b.rows.forEach(r => assert.equal(r.length, b.head.length, `wiersz tabeli „${b.caption}”`)); }
            else if (b.t !== 'ol' && b.t !== 'ul') assert.ok(b.x && b.x.trim().length > 0);
        }
    }
});

test('strony: nagłówek, okna dialogowe i stopka są takie same jak w index.html', () => {
    const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
    const top = (h) => h.slice(h.indexOf('<body>'), h.indexOf('<main')).replace(/\n *<input type="file"[^\n]*/, '');
    const bottom = (h) => h.slice(h.indexOf('<!-- Modal ze szczegółami'), h.indexOf('<!-- Stopka -->') + h.slice(h.indexOf('<!-- Stopka -->')).indexOf('</footer>'));
    for (const f of ['instrukcja.html', 'wymagania.html']) {
        assert.equal(top(read(f)), top(read('index.html')), `${f}: nagłówek`);
        assert.equal(bottom(read(f)), bottom(read('index.html')), `${f}: okna i stopka`);
    }
});

test('karta instrukcji: instrukcja.html, spis rozdziałów w panelu, bez akcji arkusza, bez błędów', async () => {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    // rejestracja Service Workera jest w testach zablokowana (serviceWorkers: 'block'), więc jej komunikat pomijamy
    p.on('console', (m) => { if (m.type() === 'error' && !/Service Worker/.test(m.text())) errors.push(m.text()); });
    await p.addInitScript(() => { window.name = 'ozpad-instrukcja'; });
    await p.goto(new URL('instrukcja.html', url).href);
    await p.waitForSelector('.manual-chapter');
    await p.waitForSelector('#np-manual-slot .np-browse-link');
    await p.waitForSelector('#np-manual-slot [data-mtarget]');   // wejście z adresu nie przenosi fokusu do treści
    const vis = (sel) => p.evaluate((s) => [...document.querySelectorAll(s)].some((e) => e.offsetParent !== null), sel);
    assert.equal(await p.evaluate(() => document.body.dataset.npView), 'manual');
    assert.equal(await vis('#hero-section'), false, 'widok startowy ukryty');
    assert.equal(await vis('#browser-section'), false);
    assert.equal(await vis('#np-panel [data-act="new"]'), false, 'Nowy arkusz ukryty');
    assert.equal(await vis('#np-browse-slot'), false, 'spis przeglądarki wymagań ukryty');
    assert.equal(await vis('#np-panel [data-act="glossary"]'), true);
    assert.equal(await vis('#np-panel [data-act="theme"]'), true);
    assert.equal(await p.locator('h1:visible').count(), 1, 'jeden widoczny h1');
    assert.equal(await p.locator('.manual-chapter').count(), data.chapters.length);
    assert.equal(await p.locator('#np-manual-slot [data-mtarget]').count(), data.chapters.length, 'spis w panelu = rozdziały');
    assert.equal(await vis('#manual-toc'), false, 'spis na stronie ukryty, bo jest w panelu');
    const text = await p.locator('#manual-body').innerText();
    assert.ok(!text.includes('**') && !text.includes('[['), 'niezamienione znaczniki');
    // skok z panelu: fokus na nagłówku rozdziału i oznaczenie bieżącego rozdziału
    await p.click('#np-manual-slot [data-mtarget] >> nth=4');
    assert.equal(await p.evaluate(() => document.activeElement.tagName), 'H2');
    await p.waitForFunction(() => document.querySelector('#np-manual-slot [aria-current="location"]'));
    assert.equal(await p.evaluate(() => document.querySelector('#np-manual-slot [aria-current="location"]').getAttribute('data-mtarget')), `manual-ch-${data.chapters[4].id}`);
    // logo otwiera aplikację w nowej karcie, ta karta zostaje
    const [app] = await Promise.all([ctx.waitForEvent('page'), p.click('#np-panel .np-brand-link')]);
    await app.waitForSelector('#np-panel', { state: 'attached' });
    assert.equal(await app.evaluate(() => document.body.classList.contains('np-manual-mode')), false);
    assert.equal(await p.evaluate(() => document.body.classList.contains('np-manual-mode')), true);
    assert.deepEqual(errors, []);
    await ctx.close();
});

test('zwykła karta: kafelek i pozycja panelu otwierają instrukcję w nowej karcie o nazwie ozpad-instrukcja', async () => {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1500, height: 950 } });
    const p = await ctx.newPage();
    await p.goto(url);
    await p.waitForSelector('#np-panel', { state: 'attached' });
    assert.equal(await p.evaluate(() => document.body.classList.contains('np-manual-mode')), false);
    assert.equal(await p.locator('#np-manual-slot .np-browse-link').count(), 0, 'spis instrukcji tylko w jej karcie');
    const [t1] = await Promise.all([ctx.waitForEvent('page'), p.click('#hero-open-manual')]);
    await t1.waitForSelector('.manual-chapter');
    assert.match(t1.url(), /instrukcja\.html$/);
    assert.equal(await t1.evaluate(() => window.name), 'ozpad-instrukcja');
    assert.equal(await p.evaluate(() => document.body.dataset.npView), 'start', 'wyjściowa karta bez zmian');
    // pozycja panelu używa tej samej nazwy karty, więc zamiast drugiej karty wraca ta sama (jak przeglądarka wymagań)
    await p.click('#np-panel [data-act="manual"]');
    await p.waitForTimeout(500);
    assert.equal(ctx.pages().length, 2, 'bez drugiej karty instrukcji');
    assert.equal(await t1.evaluate(() => document.body.classList.contains('np-manual-mode')), true);
    await ctx.close();
});

test('zablokowana nowa karta: instrukcja otwiera się w tej samej, Wstecz wraca do aplikacji', async () => {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1400, height: 900 } });
    const p = await ctx.newPage();
    await p.goto(url);
    await p.waitForSelector('#np-panel', { state: 'attached' });
    await p.evaluate(() => { window.open = () => null; });
    await p.click('#hero-open-manual');
    await p.waitForURL(/instrukcja\.html$/);
    await p.waitForSelector('.manual-chapter');
    await p.goBack();
    await p.waitForSelector('#hero-new-audit');
    assert.match(p.url(), /index\.html/);
    await ctx.close();
});

test('dawne adresy #instrukcja i #wymagania prowadzą do nowych stron', async () => {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    const p = await ctx.newPage();
    for (const [hash, file] of [['#instrukcja', 'instrukcja.html'], ['#wymagania', 'wymagania.html']]) {
        await p.goto('about:blank');
        await p.goto(url + hash);
        await p.waitForURL((u) => u.pathname.endsWith(file));
    }
    await ctx.close();
});

test('plik ODT: poprawny pakiet z nagłówkami i wszystkimi rozdziałami', async () => {
    const ctx = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: true, viewport: { width: 1400, height: 900 } });
    const p = await ctx.newPage();
    await p.addInitScript(() => { window.name = 'ozpad-instrukcja'; });
    await p.goto(new URL('instrukcja.html', url).href);
    await p.waitForSelector('#manual-odt');
    await p.waitForSelector('.manual-chapter');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#manual-odt')]);
    assert.match(dl.suggestedFilename(), /^instrukcja_oz-pad.*\.odt$/);
    const buf = fs.readFileSync(await dl.path());
    assert.equal(buf.slice(0, 2).toString(), 'PK');
    assert.equal(buf.slice(30, 30 + 8).toString(), 'mimetype');   // pierwszy wpis, bez kompresji (wymóg ODF)
    const info = await p.evaluate(async (b64) => {
        const z = await JSZip.loadAsync(b64, { base64: true });
        const content = await z.file('content.xml').async('string');
        return { headings: (content.match(/<text:h /g) || []).length, tables: (content.match(/<table:table /g) || []).length, hasBold: content.includes('text:style-name="Strong"') };
    }, buf.toString('base64'));
    assert.equal(info.headings, data.chapters.length + data.chapters.reduce((n, c) => n + c.blocks.filter(b => b.t === 'h3').length, 0));
    assert.ok(info.hasBold);
    assert.equal(info.tables, data.chapters.reduce((n, c) => n + c.blocks.filter(b => b.t === 'table').length, 0), 'liczba tabel w ODT');
    // to samo z panelu
    const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('#np-manual-slot [data-act="manual-odt"]')]);
    assert.match(dl2.suggestedFilename(), /\.odt$/);
    await ctx.close();
});
