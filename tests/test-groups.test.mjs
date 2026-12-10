// Grupy testów w jednym wymaganiu (A7): bloki z licznikiem, filtr i zwijanie, a po wczytaniu arkusza liczniki są odtwarzane.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startServer, baseUrl, goTo, saveJson } from './helpers.mjs';

let server, browser, url;
before(async () => { server = await startServer(); browser = await chromium.launch(); url = baseUrl(server); });
after(async () => { await browser.close(); server.close(); });

/** Generuje arkusz dla profilu usług (p11), w którym jest wymaganie z pogrupowanymi testami (pkt 3 art. 12 ust. 2). */
async function sheetWithGroups(p) {
    await goTo(p, 'new');
    await p.waitForFunction(() => !document.getElementById('setup-section').classList.contains('hidden'));
    await p.waitForTimeout(200);
    await p.waitForSelector('input[name="product_choice"]', { state: 'attached' });
    await p.locator('input[name="product_choice"][value="p11"]').check({ force: true });
    await p.fill('#wizard-product-name', 'Strona testowa');
    await p.fill('#wizard-product-desc', 'Opis');
    await p.fill('#wizard-auditor-name', 'Anna Tester');
    await p.click('#generateBtn');
    await p.waitForSelector('.requirement-row', { state: 'attached' });
    assert.ok(await p.locator('.test-group').count(), 'profil ma pogrupowane testy');
}

const rate = (p, idx, val) => p.evaluate(([i, v]) => {
    const row = [...document.querySelectorAll('.requirement-row')].find((r) => r.querySelector('.test-group') && r.textContent.includes('jednolitość stron internetowych'));
    const card = row.querySelectorAll('.checklist-test-item[data-test-id]')[i];
    card.querySelector(`input[value="${v}"]`).click();
}, [idx, val]);

test('A7: grupy testów z licznikami, filtr i zwijanie', async () => {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    const errors = []; p.on('pageerror', (e) => errors.push(String(e)));
    await p.goto(url);
    await sheetWithGroups(p);

    const row = p.locator('.requirement-row', { has: p.locator('.test-group'), hasText: 'jednolitość stron internetowych' }).first();
    assert.equal(await row.locator('.test-group').count(), 13, '13 grup (wytyczne WCAG)');
    assert.equal(await row.locator('.checklist-test-item[data-test-id]').count(), 51, '51 testów');
    assert.equal(await row.locator('.test-group-title').first().textContent(), '1.1 Alternatywy tekstowe');
    assert.match(await row.locator('.test-toolbar-progress').textContent(), /Ocenione 0 z 51 testów/);
    assert.equal(await row.locator('.test-group[open]').count(), 0, 'grupy zwinięte na start');
    assert.equal((await row.locator('.test-groups-toggle').textContent()).trim(), 'Rozwiń grupy');
    // każdy test w dokładnie jednej grupie
    assert.equal(await row.evaluate((r) => [...r.querySelectorAll('.checklist-test-item[data-test-id]')].every((c) => c.closest('.test-group'))), true);

    await rate(p, 0, 'pass'); await rate(p, 1, 'fail'); await rate(p, 2, 'na');
    assert.equal((await row.locator('.test-group-progress').nth(0).textContent()).trim(), 'ocenione 1 z 1');
    assert.equal((await row.locator('.test-group-progress').nth(1).textContent()).trim(), 'ocenione 2 z 5, niespełnione 1');
    assert.match(await row.locator('.test-toolbar-progress').textContent(), /Ocenione 3 z 51 testów, niespełnione 1/);

    // filtr „Bez oceny”: ocenione ukryte, grupa 1.1 (jeden test, oceniony) ukryta
    await row.locator('.test-filter input[value="unrated"]').check();
    assert.equal(await row.locator('.checklist-test-item[data-test-id]:not([hidden])').count(), 48);
    assert.equal(await row.locator('.test-group[hidden]').count(), 1);
    // filtr „Niespełnione”: tylko jeden test
    await row.locator('.test-filter input[value="fail"]').check();
    assert.equal(await row.locator('.checklist-test-item[data-test-id]:not([hidden])').count(), 1);
    assert.equal(await row.locator('.test-group:not([hidden])').count(), 1);
    // filtry „Spełnione” i „Nie dotyczy”
    await row.locator('.test-filter input[value="pass"]').check();
    assert.equal(await row.locator('.checklist-test-item[data-test-id]:not([hidden])').count(), 1);
    await row.locator('.test-filter input[value="na"]').check();
    assert.equal(await row.locator('.checklist-test-item[data-test-id]:not([hidden])').count(), 1);
    await row.locator('.test-filter input[value="all"]').check();
    assert.equal(await row.locator('.checklist-test-item[hidden]').count(), 0);
    assert.equal(await row.locator('.test-group[hidden]').count(), 0);

    // rozwijanie i zwijanie wszystkich grup
    await row.locator('.test-groups-toggle').click();
    assert.equal(await row.locator('.test-group[open]').count(), 13);
    assert.equal((await row.locator('.test-groups-toggle').textContent()).trim(), 'Zwiń grupy');
    await row.locator('.test-groups-toggle').click();
    assert.equal(await row.locator('.test-group[open]').count(), 0);

    // zapis i wczytanie: liczniki odtwarzane
    const json = await saveJson(p);
    await p.evaluate(() => {
        document.querySelectorAll('.checklist-test-item input[type="radio"]').forEach((r) => { r.checked = false; });
        document.querySelectorAll('.checklist-test-item').forEach((c) => c.classList.remove('is-pass', 'is-fail', 'is-na'));
    });
    await p.evaluate((d) => restoreAssessment(d), json);
    assert.match(await row.locator('.test-toolbar-progress').textContent(), /Ocenione 3 z 51 testów, niespełnione 1/);
    assert.equal((await row.locator('.test-group-progress').nth(1).textContent()).trim(), 'ocenione 2 z 5, niespełnione 1');
    assert.deepEqual(errors, []);
    await ctx.close();
});
