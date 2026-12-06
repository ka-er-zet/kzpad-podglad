// Uwaga PFRON 10: powód wyboru „Nie dotyczy” jako lista (dana w pliku), wymagany na poziomie wymagania,
// widoczny w podsumowaniu; powody „niesprawdzone” dają „ocenę częściową”; zapis i odczyt JSON.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { startServer, baseUrl, generateSheet, saveJson, stripTimes, ROOT } from './helpers.mjs';

let server, browser;
before(async () => { server = await startServer(); browser = await chromium.launch(); });
after(async () => { await browser.close(); server.close(); });

async function newPage() {
    const ctx = await browser.newContext({ acceptDownloads: true, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    p.errors = [];
    p.on('pageerror', (e) => p.errors.push(String(e)));
    await p.goto(baseUrl(server));
    return p;
}
const setStatus = (p, idx, v) => p.evaluate(({ idx, v }) => {
    const row = document.querySelectorAll('.requirement-row')[idx];
    [...row.querySelectorAll('input[type="radio"][name^="status-"]')].find((x) => x.value === v).click();
}, { idx, v });
const naState = (p, idx) => p.evaluate((idx) => {
    const fs_ = document.querySelectorAll('.requirement-row')[idx].querySelector('.na-reason');
    return {
        visible: !fs_.hidden && fs_.getBoundingClientRect().height > 0,
        radios: fs_.querySelectorAll('input[type="radio"]').length,
        errVisible: !fs_.querySelector('.na-reason-error').hidden,
        errText: fs_.querySelector('.na-reason-error').textContent,
        invalid: fs_.getAttribute('aria-invalid'),
        otherVisible: !fs_.querySelector('.na-reason-other').hidden,
    };
}, idx);
const pick = (p, idx, id) => p.evaluate(({ idx, id }) => {
    document.querySelectorAll('.requirement-row')[idx].querySelector(`input[name^="na-reason-"][value="${id}"]`).click();
}, { idx, id });

test('powód „Nie dotyczy”: lista widoczna tylko przy tej ocenie, wymagany, „inny” z opisem', async () => {
    const p = await newPage();
    await generateSheet(p);
    assert.equal((await naState(p, 0)).visible, false);
    await setStatus(p, 0, 'not-applicable');
    const s = await naState(p, 0);
    assert.equal(s.visible, true);
    assert.equal(s.radios, 8);
    await p.evaluate(() => generateDescriptiveSummary());
    await p.waitForSelector('.summary-sections');
    const e = await naState(p, 0);
    assert.equal(e.errVisible, true);
    assert.equal(e.invalid, 'true');
    await pick(p, 0, 'other');
    assert.equal((await naState(p, 0)).otherVisible, true);
    await p.evaluate(() => {
        const t = document.querySelector('.requirement-row input[name^="na-reason-text-"]');
        t.value = 'Własny powód'; t.dispatchEvent(new Event('input', { bubbles: true }));
    });
    assert.equal((await naState(p, 0)).errVisible, false);
    await setStatus(p, 0, 'compliant');
    assert.equal((await naState(p, 0)).visible, false);
    assert.deepEqual(p.errors, []);
});

test('powody: „niesprawdzone” = ocena częściowa, „poza zakresem” nie obniża, podsumowanie pokazuje powód', async () => {
    const p = await newPage();
    await generateSheet(p);
    await setStatus(p, 0, 'not-applicable'); await pick(p, 0, 'out-of-scope');
    await p.evaluate(() => generateDescriptiveSummary());
    await p.waitForSelector('.summary-sections');
    let txt = await p.evaluate(() => document.getElementById('summary-display-area').textContent.replace(/\s+/g, ' '));
    assert.match(txt, /powód: Wymaganie nie było objęte zakresem oceny/);
    const counts = () => p.evaluate(() => { const d = getAssessmentSummaryData(); return { untested: d.untested.length, na: d.inapplicable.length }; });
    const c1 = await counts();
    await pick(p, 0, 'not-verifiable');
    await p.evaluate(() => generateDescriptiveSummary());
    txt = await p.evaluate(() => document.getElementById('summary-display-area').textContent.replace(/\s+/g, ' '));
    const c2 = await counts();
    assert.equal(c2.untested, c1.untested + 1, 'powód „niesprawdzone” liczy się jak brak oceny');
    assert.equal(c2.na, c1.na - 1, 'i nie jest już „niemające zastosowania”');
    assert.deepEqual(p.errors, []);
});

test('powód w JSON: zapis, wczytanie, ponowny zapis identyczny; stary plik bez powodu', async (t) => {
    const p = await newPage();
    await generateSheet(p);
    await setStatus(p, 0, 'not-applicable'); await pick(p, 0, 'planned-later');
    await setStatus(p, 1, 'not-applicable'); await pick(p, 1, 'other');
    await p.evaluate(() => {
        const t = document.querySelectorAll('.requirement-row')[1].querySelector('input[name^="na-reason-text-"]');
        t.value = 'Opis własny'; t.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await setStatus(p, 2, 'not-applicable');
    const first = await saveJson(p);
    const res = first['@graph'].filter((x) => x['@type'] === 'earl:Assertion').map((x) => x['earl:result']);
    assert.ok(res.some((r) => r['eaa:naReason'] === 'planned-later'));
    assert.ok(res.some((r) => r['eaa:naReason'] === 'other' && r['eaa:naReasonText'] === 'Opis własny'));

    const p2 = await newPage();
    const tmp = path.join(ROOT, 'tests', '.tmp-na.json');
    fs.writeFileSync(tmp, JSON.stringify(first));
    t.after(() => fs.rmSync(tmp, { force: true }));
    await p2.waitForSelector('#wizard-file-input', { state: 'attached' });
    await p2.setInputFiles('#wizard-file-input', tmp);
    await p2.waitForSelector('.requirement-row', { state: 'attached' });
    await p2.waitForTimeout(500);
    const second = await saveJson(p2);
    assert.deepEqual(stripTimes(second), stripTimes(first));
    const st = await p2.evaluate(() => {
        const rows = document.querySelectorAll('.requirement-row');
        return [0, 1, 2].map((i) => rows[i].querySelector('input[name^="na-reason-"]:checked')?.value || null);
    });
    assert.deepEqual(st, ['planned-later', 'other', null]);
    assert.deepEqual(p2.errors, []);
});

test('nawigacja i podsumowanie: znacznik błędu, filtry powodów i „Z błędami”, lista klauzul bez powodu', async () => {
    const p = await newPage();
    await p.setViewportSize({ width: 1400, height: 900 });
    await generateSheet(p);
    await setStatus(p, 0, 'not-applicable');
    await setStatus(p, 1, 'not-applicable'); await pick(p, 1, 'out-of-scope');
    await p.waitForTimeout(300);
    const flags = () => p.evaluate(() => [...document.querySelectorAll('#np-panel li[data-row]')].slice(0, 3).map((li) => !li.querySelector('.np-flag').hidden));
    assert.deepEqual(await flags(), [true, false, false]);
    const opts = await p.evaluate(() => [...document.querySelectorAll('#np-filter option')].map((o) => o.value));
    assert.ok(opts.includes('errors') && opts.includes('na:out-of-scope'));
    assert.ok(!opts.includes('na:planned-later'));
    await p.selectOption('#np-filter', 'errors');
    assert.equal(await p.evaluate(() => document.querySelectorAll('.requirement-row:not(.np-filtered-out)').length), 1);
    await p.selectOption('#np-filter', 'na:out-of-scope');
    assert.equal(await p.evaluate(() => document.querySelectorAll('.requirement-row:not(.np-filtered-out)').length), 1);
    await p.selectOption('#np-filter', 'all');
    await p.evaluate(() => generateDescriptiveSummary());
    await p.waitForSelector('.summary-incomplete-warning');
    const warn = await p.evaluate(() => [...document.querySelectorAll('.summary-incomplete-warning')].map((w) => w.textContent.replace(/\s+/g, ' ')));
    assert.ok(warn.some((w) => /brak powodu/.test(w)));
    assert.deepEqual(p.errors, []);
});
