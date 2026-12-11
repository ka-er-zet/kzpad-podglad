// Instrukcja użytkownika: strona instrukcja.html, plik ODT z tego samego źródła i wejście z panelu aplikacji.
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
            assert.ok(['p', 'h3', 'ol', 'ul', 'note'].includes(b.t), `typ bloku ${b.t}`);
            if (b.t === 'ol' || b.t === 'ul') assert.ok(b.items.length > 0);
            else assert.ok(b.x && b.x.trim().length > 0);
        }
    }
});

test('strona instrukcji: jeden nagłówek h1, rozdziały ze spisu, bez błędów w konsoli', async () => {
    const p = await browser.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await p.goto(url.replace('index.html', 'instrukcja.html'));
    await p.waitForSelector('.inst-chapter');
    assert.equal(await p.locator('h1').count(), 1);
    assert.equal(await p.locator('.inst-chapter').count(), data.chapters.length);
    assert.equal(await p.locator('.inst-toc a').count(), data.chapters.length);
    // Znaczniki z pliku danych nie mogą wyciec na stronę
    const text = await p.locator('.inst-body').innerText();
    assert.ok(!text.includes('**') && !text.includes('[['), 'niezamienione znaczniki');
    assert.deepEqual(errors, []);
    await p.close();
});

test('plik ODT: poprawny pakiet z nagłówkami i wszystkimi rozdziałami', async () => {
    const p = await browser.newPage({ acceptDownloads: true });
    await p.goto(url.replace('index.html', 'instrukcja.html'));
    await p.waitForSelector('#inst-odt');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#inst-odt')]);
    assert.match(dl.suggestedFilename(), /^instrukcja_oz-pad.*\.odt$/);
    const f = await dl.path();
    const buf = fs.readFileSync(f);
    assert.equal(buf.slice(0, 2).toString(), 'PK');
    // mimetype jest pierwszym wpisem i nie jest kompresowany (wymóg ODF)
    assert.equal(buf.slice(30, 30 + 8).toString(), 'mimetype');
    assert.ok(buf.includes(Buffer.from('application/vnd.oasis.opendocument.text')));
    // Zawartość: odczyt przez JSZip w przeglądarce
    const info = await p.evaluate(async (b64) => {
        const z = await JSZip.loadAsync(b64, { base64: true });
        const content = await z.file('content.xml').async('string');
        return { headings: (content.match(/<text:h /g) || []).length, hasBold: content.includes('text:style-name="Strong"') };
    }, buf.toString('base64'));
    assert.equal(info.headings, data.chapters.length + data.chapters.reduce((n, c) => n + c.blocks.filter(b => b.t === 'h3').length, 0));
    assert.ok(info.hasBold);
    await p.close();
});

test('panel: pozycja „Instrukcja użytkownika” otwiera instrukcję w nowej karcie', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    await p.goto(url);
    await p.waitForSelector('#np-panel');
    const btn = p.locator('#np-panel [data-act="manual"]');
    assert.equal(await btn.count(), 1);
    assert.match(await btn.innerText(), /Instrukcja użytkownika/);
    const [tab] = await Promise.all([ctx.waitForEvent('page'), btn.click()]);
    await tab.waitForLoadState();
    assert.match(tab.url(), /instrukcja\.html$/);
    await ctx.close();
});
