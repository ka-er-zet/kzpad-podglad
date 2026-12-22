/**
 * Instrukcja użytkownika (instrukcja.html). Treść jest w clauses_json/instrukcja.json
 * (jedno źródło dla widoku, pliku ODT i wydruku). Znaczniki w tekście: **pogrubienie**, [[klawisz]].
 * Bloki: p, h3, ol, ul, note, table ({caption, head:[...], rows:[[...]]}; pierwsza kolumna to nagłówki wierszy). Spis rozdziałów w panelu bocznym buduje nav-panel.js z nagłówków .manual-chapter.
 */
(function () {
    'use strict';

    let docData = null, loading = null;

    function say(text) {
        const st = document.getElementById('status-message');
        if (!st) return;
        st.textContent = '';
        requestAnimationFrame(() => { st.textContent = text; });
    }

    // ---- inline -----------------------------------------------------------------------------------------
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    /** Dzieli tekst na fragmenty: {t:'text'|'b'|'kbd', s}. */
    function tokens(text) {
        const out = [];
        const re = /\*\*(.+?)\*\*|\[\[(.+?)\]\]/g;
        let last = 0, m;
        while ((m = re.exec(text))) {
            if (m.index > last) out.push({ t: 'text', s: text.slice(last, m.index) });
            out.push(m[1] !== undefined ? { t: 'b', s: m[1] } : { t: 'kbd', s: m[2] });
            last = re.lastIndex;
        }
        if (last < text.length) out.push({ t: 'text', s: text.slice(last) });
        return out;
    }
    function toHtml(text) {
        return tokens(text).map(k => k.t === 'b' ? `<strong>${esc(k.s)}</strong>` : k.t === 'kbd' ? `<kbd>${esc(k.s)}</kbd>` : esc(k.s)).join('');
    }

    // ---- strona -------------------------------------------------------------------------------------------
    function blockHtml(b) {
        switch (b.t) {
            case 'p': return `<p>${toHtml(b.x)}</p>`;
            case 'h3': return `<h3>${esc(b.x)}</h3>`;
            case 'ol': return `<ol>${b.items.map(i => `<li>${toHtml(i)}</li>`).join('')}</ol>`;
            case 'ul': return `<ul>${b.items.map(i => `<li>${toHtml(i)}</li>`).join('')}</ul>`;
            case 'note': return `<div class="manual-note" role="note"><p><strong>Uwaga.</strong> ${toHtml(b.x)}</p></div>`;
            case 'table': {
                const head = `<thead><tr>${b.head.map(h => `<th scope="col">${toHtml(h)}</th>`).join('')}</tr></thead>`;
                const rows = b.rows.map(r => `<tr>${r.map((c, i) => i === 0 ? `<th scope="row">${toHtml(c)}</th>` : `<td>${toHtml(c)}</td>`).join('')}</tr>`).join('');
                return `<div class="manual-table-wrap" role="region" aria-label="${esc(b.caption)}"><table class="manual-table"><caption>${esc(b.caption)}</caption>${head}<tbody>${rows}</tbody></table></div>`;
            }
            default: return '';
        }
    }
    const chapterId = (c) => `manual-ch-${c.id}`;
    /** Tabela dostaje punkt Tab (tabindex) tylko wtedy, gdy się przewija poziomo (WCAG 2.1.1); inaczej Tab omija ją i idzie dalej w treści. */
    function syncTableTabStops() {
        document.querySelectorAll('#manual-body .manual-table-wrap').forEach(w => {
            if (w.scrollWidth > w.clientWidth + 1) w.setAttribute('tabindex', '0'); else w.removeAttribute('tabindex');
        });
    }
    function render(d) {
        const ver = (self.APP_VERSION || '').toString();
        const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
        const sub = document.getElementById('manual-subtitle');
        if (sub) sub.textContent = d.subtitle.replace(/\.?$/, '.') + (ver ? ` Dotyczy wersji aplikacji ${ver}.` : '');
        set('manual-toc-list', d.chapters.map(c => `<li><a href="#${esc(chapterId(c))}" data-mtarget="${esc(chapterId(c))}">${esc(c.title)}</a></li>`).join(''));
        set('manual-body', d.chapters.map((c, i) =>
            `<section class="manual-chapter" id="${esc(chapterId(c))}" aria-labelledby="${esc(chapterId(c))}-h" data-mtitle="${esc(c.title)}"><h2 id="${esc(chapterId(c))}-h" tabindex="-1">${i + 1}. ${esc(c.title)}</h2>${c.blocks.map(blockHtml).join('')}</section>`
        ).join(''));
        syncTableTabStops();
        if (!tabStopsBound) { tabStopsBound = true; window.addEventListener('resize', syncTableTabStops); }
    }
    let tabStopsBound = false;
    /** Wczytuje i wyświetla treść (raz). Zwraca dane instrukcji. */
    function init() {
        if (docData) return Promise.resolve(docData);
        if (!loading) {
            loading = fetch('clauses_json/instrukcja.json', { cache: 'no-cache' })
                .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
                .then(d => { docData = d; render(d); return d; })
                .catch(e => {
                    loading = null;
                    const body = document.getElementById('manual-body');
                    if (body) body.innerHTML = '<p role="alert">Nie udało się wczytać instrukcji. Odśwież stronę i spróbuj ponownie.</p>';
                    throw e;
                });
        }
        return loading;
    }

    // ---- ODT --------------------------------------------------------------------------------------------
    function odtInline(text) {
        return tokens(text).map(k => {
            const s = esc(k.s).replace(/  /g, ' <text:s/>');
            return k.t === 'b' ? `<text:span text:style-name="Strong">${s}</text:span>` : k.t === 'kbd' ? `<text:span text:style-name="Key">${s}</text:span>` : s;
        }).join('');
    }
    function odtBlock(b) {
        switch (b.t) {
            case 'p': return `<text:p text:style-name="Body">${odtInline(b.x)}</text:p>`;
            case 'h3': return `<text:h text:style-name="Heading_20_2" text:outline-level="2">${esc(b.x)}</text:h>`;
            case 'ol': return `<text:list text:style-name="NumList">${b.items.map(i => `<text:list-item><text:p text:style-name="ListItem">${odtInline(i)}</text:p></text:list-item>`).join('')}</text:list>`;
            case 'ul': return `<text:list text:style-name="BulList">${b.items.map(i => `<text:list-item><text:p text:style-name="ListItem">${odtInline(i)}</text:p></text:list-item>`).join('')}</text:list>`;
            case 'note': return `<text:p text:style-name="Note"><text:span text:style-name="Strong">Uwaga.</text:span> ${odtInline(b.x)}</text:p>`;
            case 'table': {
                const cell = (t, st) => `<table:table-cell table:style-name="${st}" office:value-type="string"><text:p text:style-name="CellText">${odtInline(t)}</text:p></table:table-cell>`;
                return `<text:p text:style-name="TableCaption">${esc(b.caption)}</text:p><table:table table:style-name="Tbl"><table:table-column table:number-columns-repeated="${b.head.length}"/><table:table-header-rows><table:table-row>${b.head.map(h => cell(h, 'CellHead')).join('')}</table:table-row></table:table-header-rows>${b.rows.map(r => `<table:table-row>${r.map((c, i) => cell(c, i === 0 ? 'CellHead' : 'CellBody')).join('')}</table:table-row>`).join('')}</table:table>`;
            }
            default: return '';
        }
    }
    function buildOdt(d) {
        const NS = 'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"';
        const ver = (self.APP_VERSION || '').toString();
        const lang = 'fo:language="pl" fo:country="PL"';
        const stylesXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-styles ${NS} office:version="1.2">
<office:styles>
<style:default-style style:family="paragraph"><style:text-properties ${lang} fo:font-size="11pt"/></style:default-style>
<style:style style:name="Standard" style:family="paragraph" style:class="text"/>
<style:style style:name="Body" style:display-name="Body" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:margin-top="0cm" fo:margin-bottom="0.25cm" fo:line-height="130%"/></style:style>
<style:style style:name="Title" style:family="paragraph" style:parent-style-name="Standard" style:class="chapter"><style:paragraph-properties fo:margin-top="0cm" fo:margin-bottom="0.2cm"/><style:text-properties fo:font-size="24pt" fo:font-weight="bold"/></style:style>
<style:style style:name="Subtitle" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:margin-bottom="0.15cm"/><style:text-properties fo:font-size="12pt"/></style:style>
<style:style style:name="Heading_20_1" style:display-name="Heading 1" style:family="paragraph" style:parent-style-name="Standard" style:next-style-name="Body" style:default-outline-level="1" style:class="text"><style:paragraph-properties fo:margin-top="0.7cm" fo:margin-bottom="0.3cm" fo:keep-with-next="always"/><style:text-properties fo:font-size="17pt" fo:font-weight="bold"/></style:style>
<style:style style:name="Heading_20_2" style:display-name="Heading 2" style:family="paragraph" style:parent-style-name="Standard" style:next-style-name="Body" style:default-outline-level="2" style:class="text"><style:paragraph-properties fo:margin-top="0.45cm" fo:margin-bottom="0.2cm" fo:keep-with-next="always"/><style:text-properties fo:font-size="13pt" fo:font-weight="bold"/></style:style>
<style:style style:name="ListItem" style:family="paragraph" style:parent-style-name="Body"><style:paragraph-properties fo:margin-bottom="0.15cm"/></style:style>
<style:style style:name="Note" style:family="paragraph" style:parent-style-name="Body"><style:paragraph-properties fo:margin-left="0.4cm" fo:padding-left="0.3cm" fo:border-left="0.08cm solid #0b5cad" fo:margin-top="0.2cm" fo:margin-bottom="0.3cm"/></style:style>
<style:style style:name="CellText" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:margin-top="0.05cm" fo:margin-bottom="0.05cm"/><style:text-properties fo:font-size="10pt"/></style:style>
<style:style style:name="TableCaption" style:family="paragraph" style:parent-style-name="Standard"><style:paragraph-properties fo:margin-top="0.3cm" fo:margin-bottom="0.1cm" fo:keep-with-next="always"/><style:text-properties fo:font-weight="bold"/></style:style>
<style:style style:name="Strong" style:family="text"><style:text-properties fo:font-weight="bold"/></style:style>
<style:style style:name="Key" style:family="text"><style:text-properties style:font-name="Liberation Mono" fo:font-family="monospace" fo:font-weight="bold"/></style:style>
<text:list-style style:name="BulList"><text:list-level-style-bullet text:level="1" text:bullet-char="•"><style:list-level-properties text:list-level-position-and-space-mode="label-alignment"><style:list-level-label-alignment text:label-followed-by="listtab" text:list-tab-stop-position="0.9cm" fo:text-indent="-0.5cm" fo:margin-left="0.9cm"/></style:list-level-properties></text:list-level-style-bullet></text:list-style>
<text:list-style style:name="NumList"><text:list-level-style-number text:level="1" style:num-suffix="." style:num-format="1"><style:list-level-properties text:list-level-position-and-space-mode="label-alignment"><style:list-level-label-alignment text:label-followed-by="listtab" text:list-tab-stop-position="0.9cm" fo:text-indent="-0.6cm" fo:margin-left="0.9cm"/></style:list-level-properties></text:list-level-style-number></text:list-style>
</office:styles>
</office:document-styles>`;
        let body = `<text:p text:style-name="Title">${esc(d.title)}</text:p><text:p text:style-name="Subtitle">${esc(d.subtitle)}</text:p>`;
        if (ver) body += `<text:p text:style-name="Subtitle">Dotyczy wersji aplikacji ${esc(ver)}.</text:p>`;
        d.chapters.forEach((c, i) => {
            body += `<text:h text:style-name="Heading_20_1" text:outline-level="1">${i + 1}. ${esc(c.title)}</text:h>` + c.blocks.map(odtBlock).join('');
        });
        const contentXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content ${NS} office:version="1.2"><office:automatic-styles><style:style style:name="CellHead" style:family="table-cell"><style:table-cell-properties fo:padding="0.1cm" fo:border="0.5pt solid #7a8794" fo:background-color="#e8eef7"/></style:style><style:style style:name="CellBody" style:family="table-cell"><style:table-cell-properties fo:padding="0.1cm" fo:border="0.5pt solid #7a8794"/></style:style><style:style style:name="Tbl" style:family="table"><style:table-properties style:width="17cm" table:align="margins" fo:margin-bottom="0.3cm"/></style:style></office:automatic-styles><office:body><office:text>${body}</office:text></office:body></office:document-content>`;
        const metaXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-meta ${NS} office:version="1.2"><office:meta><meta:generator>OZ-PAD</meta:generator><dc:title>${esc(d.title)}</dc:title><dc:language>pl-PL</dc:language><meta:creation-date>${new Date().toISOString()}</meta:creation-date></office:meta></office:document-meta>`;
        const manifestXml = `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
<manifest:file-entry manifest:full-path="/" manifest:version="1.2" manifest:media-type="application/vnd.oasis.opendocument.text"/>
<manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
<manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/>
<manifest:file-entry manifest:full-path="meta.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`;
        for (const [name, xml] of [['content.xml', contentXml], ['styles.xml', stylesXml], ['meta.xml', metaXml]]) {
            const parsed = new DOMParser().parseFromString(xml, 'application/xml');
            if (parsed.getElementsByTagName('parsererror').length) throw new Error('Niepoprawny XML w ' + name);
        }
        const zip = new JSZip();
        zip.file('mimetype', 'application/vnd.oasis.opendocument.text', { compression: 'STORE' });
        zip.file('META-INF/manifest.xml', manifestXml);
        zip.file('content.xml', contentXml);
        zip.file('styles.xml', stylesXml);
        zip.file('meta.xml', metaXml);
        return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.oasis.opendocument.text' });
    }
    async function downloadOdt() {
        try {
            const blob = await buildOdt(await init());
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            const ver = (self.APP_VERSION || '').toString().replace(/[^0-9a-z.]/gi, '');
            a.download = `instrukcja_oz-pad${ver ? '_' + ver : ''}.odt`;
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 4000);
            say('Instrukcja w formacie ODT została pobrana.');
        } catch (e) {
            console.error(e);
            say('Nie udało się utworzyć pliku ODT.');
        }
    }

    // ---- start --------------------------------------------------------------------------------------------
    document.addEventListener('DOMContentLoaded', () => {
        const odt = document.getElementById('manual-odt'), pr = document.getElementById('manual-print');
        if (odt) odt.addEventListener('click', downloadOdt);
        if (pr) pr.addEventListener('click', () => window.print());
        init().then(() => window.lucide && lucide.createIcons(), () => { /* komunikat o błędzie jest już na stronie */ });
    });
    window.Manual = { init, downloadOdt, print: () => window.print(), isLoaded: () => !!docData, buildOdt };
})();
