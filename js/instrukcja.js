/**
 * Strona instrukcji użytkownika: treść jest w clauses_json/instrukcja.json (jedno źródło dla strony i pliku ODT).
 * Znaczniki w tekście: **pogrubienie**, [[klawisz]]. Bloki: p, h3, ol, ul, note.
 */
(function () {
    'use strict';

    const root = document.getElementById('inst-root');
    const status = document.getElementById('inst-status');
    let docData = null;

    // ---- motyw (te same klucze co w aplikacji) ---------------------------------------------------------
    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        const icon = document.getElementById('inst-theme-icon');
        if (icon) { icon.setAttribute('data-lucide', theme === 'dark' ? 'sun' : 'moon'); if (window.lucide) lucide.createIcons(); }
        const btn = document.getElementById('inst-theme');
        if (btn) {
            const label = theme === 'dark' ? 'Przełącz na motyw jasny' : 'Przełącz na motyw ciemny';
            btn.setAttribute('aria-label', label); btn.title = label;
        }
    }
    function initTheme() {
        let saved = null;
        try { saved = localStorage.getItem('theme'); } catch (e) { /* brak dostępu do pamięci przeglądarki */ }
        const dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        applyTheme(saved || (dark ? 'dark' : 'light'));
        document.getElementById('inst-theme').addEventListener('click', () => {
            const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            try { localStorage.setItem('theme', next); } catch (e) { /* ignoruj */ }
            applyTheme(next);
            say(next === 'dark' ? 'Ustawiono motyw ciemny.' : 'Ustawiono motyw jasny.');
        });
    }
    function say(text) {
        status.textContent = '';
        requestAnimationFrame(() => { status.textContent = text; });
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

    // ---- strona -----------------------------------------------------------------------------------------
    function blockHtml(b) {
        switch (b.t) {
            case 'p': return `<p>${toHtml(b.x)}</p>`;
            case 'h3': return `<h3>${esc(b.x)}</h3>`;
            case 'ol': return `<ol>${b.items.map(i => `<li>${toHtml(i)}</li>`).join('')}</ol>`;
            case 'ul': return `<ul>${b.items.map(i => `<li>${toHtml(i)}</li>`).join('')}</ul>`;
            case 'note': return `<div class="inst-note" role="note"><p><strong>Uwaga.</strong> ${toHtml(b.x)}</p></div>`;
            default: return '';
        }
    }
    function render(d) {
        const ver = (self.APP_VERSION || '').toString();
        const toc = d.chapters.map(c => `<li><a href="#${esc(c.id)}">${esc(c.title)}</a></li>`).join('');
        const chapters = d.chapters.map((c, i) =>
            `<section class="inst-chapter" id="${esc(c.id)}" aria-labelledby="${esc(c.id)}-h"><h2 id="${esc(c.id)}-h" tabindex="-1">${i + 1}. ${esc(c.title)}</h2>${c.blocks.map(blockHtml).join('')}</section>`
        ).join('');
        root.innerHTML = `
            <div class="inst-head">
                <h1 id="inst-title" tabindex="-1">${esc(d.title)}</h1>
                <p class="inst-subtitle">${esc(d.subtitle)}</p>
                ${ver ? `<p class="inst-version">Dotyczy wersji aplikacji ${esc(ver)}.</p>` : ''}
            </div>
            <div class="inst-toolbar">
                <button type="button" id="inst-odt"><i data-lucide="file-text" aria-hidden="true"></i> Pobierz instrukcję (ODT)</button>
                <button type="button" id="inst-print" class="outline"><i data-lucide="printer" aria-hidden="true"></i> Drukuj lub zapisz jako PDF</button>
            </div>
            <div class="inst-layout">
                <nav class="inst-toc" aria-labelledby="inst-toc-h"><h2 id="inst-toc-h">Spis rozdziałów</h2><ol>${toc}</ol></nav>
                <div class="inst-body">${chapters}</div>
            </div>`;
        document.getElementById('inst-odt').addEventListener('click', downloadOdt);
        document.getElementById('inst-print').addEventListener('click', () => window.print());
        // Po przejściu do rozdziału z nawigacji fokus trafia na jego nagłówek
        root.querySelectorAll('.inst-toc a').forEach(a => a.addEventListener('click', () => {
            const h = document.getElementById(a.getAttribute('href').slice(1) + '-h');
            if (h) setTimeout(() => h.focus({ preventScroll: true }), 0);
        }));
        if (window.lucide) lucide.createIcons();
        document.title = `${d.title} – OZ-PAD`;
        if (location.hash) {
            const t = document.getElementById(location.hash.slice(1));
            if (t) t.scrollIntoView();
        }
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
            default: return '';
        }
    }
    function buildOdt(d) {
        const NS = 'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0"';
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
<office:document-content ${NS} office:version="1.2"><office:body><office:text>${body}</office:text></office:body></office:document-content>`;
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
        if (!docData) return;
        try {
            const blob = await buildOdt(docData);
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
    window.__instrukcjaBuildOdt = buildOdt;   // do testów

    // ---- start ------------------------------------------------------------------------------------------
    initTheme();
    fetch('clauses_json/instrukcja.json', { cache: 'no-cache' })
        .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(d => { docData = d; render(d); })
        .catch(() => { root.innerHTML = '<p role="alert">Nie udało się wczytać instrukcji. Odśwież stronę albo wróć do <a href="index.html">aplikacji</a>.</p>'; });
})();
