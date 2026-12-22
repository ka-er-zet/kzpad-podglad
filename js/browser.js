/** Przeglądarka wymagań (wymagania.html): kategorie wg ustawy i wg normy, wyszukiwanie. */
/**
 * Globalny obiekt przeglądarki wymagań
 */
// Kategorie wg ustawy mają nazwę „Tytuł (Art. 7)”; wyświetlamy je jak w normie: najpierw numer, potem tytuł („Art. 7 Tytuł”)
function legalCatLabel(name) {
    const m = /^(.*?)\s*\((Art\.[^)]*)\)\s*$/.exec(name || '');
    return m ? `${m[2]} ${m[1]}`.trim() : name;
}

// Ikony kategorii w przeglądarce wymagań (kafelki i panel boczny). Ustawa: po początku nazwy kategorii; norma: po numerze rozdziału.
const LEGAL_CATEGORY_ICONS = [
    [/^Informacje o produkcie/, 'info'],
    [/^Wymagania projektowe/, 'mouse-pointer-click'],
    [/^Oznakowanie CE/, 'badge-check'],
    [/^Terminale/, 'credit-card'],
    [/^Czytniki książek/, 'tablet'],
    [/^Konsumenckie urządzenia.*telekomunikacyjnych/, 'smartphone'],
    [/^Konsumenckie urządzenia.*audiowizualnych/, 'tv'],
    [/^Wymagania ogólne/, 'concierge-bell'],
    [/^Usługi wsparcia/, 'headset'],
    [/^Informacje o usługach/, 'newspaper'],
    [/^Wymagania dotyczące usług telekomunikacyjnych/, 'phone-call'],
    [/^Wymagania dotyczące usług dostępu do audiowizualnych/, 'clapperboard'],
    [/transportu pasażerskiego/, 'bus'],
    [/bankowości/, 'landmark'],
    [/rozpowszechniania książek/, 'library'],
    [/handlu elektronicznego/, 'shopping-cart'],
    [/^Kryteria funkcjonalne/, 'accessibility']
];
const TECHNICAL_CHAPTER_ICONS = {
    'C.5': 'list-checks', 'C.6': 'mic', 'C.7': 'video', 'C.8': 'cpu', 'C.9': 'globe',
    'C.10': 'file-text', 'C.11': 'app-window', 'C.12': 'life-buoy', 'C.13': 'siren'
};
function categoryIcon(cat) {
    if (cat.type === 'legal') {
        const hit = LEGAL_CATEGORY_ICONS.find(([re]) => re.test(cat.name || ''));
        return hit ? hit[1] : 'scale';
    }
    return TECHNICAL_CHAPTER_ICONS[cat.id] || 'book-open';
}

const Browser = {
    initialized: false,
    view: 'legal', // 'legal' | 'technical' (widok ustawowy lub techniczny)
    currentCategory: null,
    searchQuery: '',
    searchInCategory: false,

    init() {
        this.initialized = true;
        this.renderCategories();
        this.setupEventListeners();
    },

    setupEventListeners() {
        const btnLegal = document.getElementById('btn-view-legal');
        const btnTechnical = document.getElementById('btn-view-technical');
        const searchInput = document.getElementById('browser-search');
        const switcher = document.querySelector('.view-switcher');

        btnLegal?.addEventListener('click', () => this.switchView('legal'));
        btnTechnical?.addEventListener('click', () => this.switchView('technical'));
        
        switcher?.addEventListener('keydown', (e) => {
            const buttons = [btnLegal, btnTechnical].filter(Boolean);
            const currentIdx = buttons.findIndex(b => b.getAttribute('aria-checked') === 'true');
            let nextIdx = -1;

            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                nextIdx = (currentIdx + 1) % buttons.length;
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                nextIdx = (currentIdx - 1 + buttons.length) % buttons.length;
            }

            if (nextIdx !== -1) {
                e.preventDefault();
                const nextBtn = buttons[nextIdx];
                nextBtn.focus();
                this.switchView(nextBtn.id === 'btn-view-legal' ? 'legal' : 'technical');
            }
        });

        searchInput?.addEventListener('input', (e) => {
            this.searchQuery = e.target.value;
            this.search();
        });

        // Esc w polu wyszukiwania czyści frazę (zostajemy w polu, widok wraca do przeglądania)
        searchInput?.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && searchInput.value) {
                e.preventDefault();
                this.clearSearch({ focus: 'input' });
            }
        });

        document.getElementById('browser-search-clear')?.addEventListener('click', () => this.clearSearch({ focus: 'input' }));
        document.getElementById('browser-search-scope-cb')?.addEventListener('change', (e) => {
            this.searchInCategory = e.target.checked;
            this.search();
        });
        this.syncSearchControls();
    },

    /** Przycisk „Wyczyść” w polu i przełącznik zakresu zależą od stanu: fraza i otwarta kategoria. */
    syncSearchControls() {
        const clearBtn = document.getElementById('browser-search-clear');
        if (clearBtn) clearBtn.classList.toggle('hidden', !(this.searchQuery || '').length);
        const scope = document.getElementById('browser-search-scope');
        const cb = document.getElementById('browser-search-scope-cb');
        const lab = document.getElementById('browser-search-scope-label');
        const has = !!this.currentCategory;
        if (scope) scope.classList.toggle('hidden', !has);
        if (!has) this.searchInCategory = false;
        if (cb) cb.checked = !!this.searchInCategory;
        if (lab && has) lab.textContent = `Szukaj tylko w kategorii: ${this.categoryLabel()}`;
    },

    categoryLabel() {
        if (!this.currentCategory) return '';
        return legalCatLabel(((this.view === 'legal' ? '' : this.currentCategory + ' ') + (chapterNames[this.currentCategory] || this.currentCategory)).trim());
    },

    /**
     * Czyści frazę i wraca do przeglądania w tym samym miejscu (kategoria albo lista kategorii).
     * focus: 'input' (zostaje w polu) albo 'view' (pierwszy element przywróconego widoku).
     */
    clearSearch({ focus = 'input' } = {}) {
        const searchInput = document.getElementById('browser-search');
        const status = document.getElementById('browser-search-status');
        this.searchQuery = '';
        if (searchInput) searchInput.value = '';
        this.search({ quiet: true });
        if (status) status.innerText = 'Wyszukiwanie wyczyszczone. Wrócono do przeglądania.';
        if (focus === 'view') {
            const target = this.currentCategory
                ? document.getElementById('browser-current-category')
                : document.querySelector('#browser-category-grid .browser-category-card');
            if (target) { if (!target.hasAttribute('tabindex') && target.tagName !== 'A') target.tabIndex = -1; target.focus(); return; }
        }
        if (searchInput) searchInput.focus();
    },

    switchView(view) {
        this.view = view;
        this.currentCategory = null;
        this.searchInCategory = false;
        
        const btnLegal = document.getElementById('btn-view-legal');
        const btnTechnical = document.getElementById('btn-view-technical');
        const searchInput = document.getElementById('browser-search');

        if (searchInput) searchInput.value = this.searchQuery || '';

        if (view === 'legal') {
            btnLegal.classList.replace('outline', 'primary');
            btnLegal.setAttribute('aria-checked', 'true');
            btnLegal.setAttribute('tabindex', '0');
            btnTechnical.classList.replace('primary', 'outline');
            btnTechnical.setAttribute('aria-checked', 'false');
            btnTechnical.setAttribute('tabindex', '-1');
            setPageTitle('Wymagania według Ustawy — Przeglądarka wymagań');
        } else {
            btnTechnical.classList.replace('outline', 'primary');
            btnTechnical.setAttribute('aria-checked', 'true');
            btnTechnical.setAttribute('tabindex', '0');
            btnLegal.classList.replace('primary', 'outline');
            btnLegal.setAttribute('aria-checked', 'false');
            btnLegal.setAttribute('tabindex', '-1');
            setPageTitle('Wymagania według Normy EN 301 549 — Przeglądarka wymagań');
        }

        this.renderCategories();
        // Fraza zostaje po przełączeniu układu: szukamy ponownie, już w nowym układzie
        if ((this.searchQuery || '').trim()) this.search({ quiet: true });
        else this.syncSearchControls();
    },

    renderCategories() {
        const grid = document.getElementById('browser-category-grid');
        const list = document.getElementById('browser-requirements-list');
        const breadcrumbs = document.getElementById('browser-breadcrumbs');
        
        grid.classList.remove('hidden');
        list.classList.add('hidden');
        breadcrumbs.classList.add('hidden');
        grid.innerHTML = '';

        let categories = [];
        if (this.view === 'legal') {
            // Kategorie ustawowe wyświetlamy w kolejności numerycznej (sortowanie odbywa się globalnie w init())
            const uniqueCats = [];
            matrixData.forEach(item => {
                if (item.category && !uniqueCats.includes(item.category)) {
                    uniqueCats.push(item.category);
                }
            });
            categories = uniqueCats.map(cat => ({ id: cat, name: cat, type: 'legal' }));
        } else {
            // Rozdziały normy EN — dynamicznie z `clauses.json` (dictionaryData)
            const chapterSet = new Set();
            Object.keys(dictionaryData).forEach(k => {
                if (!k || !k.startsWith('C.')) return;
                const parts = k.split('.');
                const chapter = parts.slice(0,2).join('.'); // e.g., C.10
                chapterSet.add(chapter);
            });

            const chapters = Array.from(chapterSet).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

            chapters.forEach(id => {
                categories.push({ id, name: `${id} ${chapterNames[id] || ''}`.trim(), type: 'technical' });
            });
        }

        categories.forEach(cat => {
            const li = document.createElement('li');
            const card = document.createElement('a');
            card.href = '#';
            card.className = 'browser-category-card';
            card.dataset.icon = categoryIcon(cat);
            card.setAttribute('aria-label', `Przejdź do kategorii: ${legalCatLabel(cat.name)}`);
            
            card.innerHTML = `
                <div class="browser-category-icon" aria-hidden="true">
                    <i data-lucide="${categoryIcon(cat)}" aria-hidden="true"></i>
                </div>
                <span class="browser-category-name">${legalCatLabel(cat.name)}</span>
            `;

            card.addEventListener('click', (e) => {
                e.preventDefault();
                this.selectCategory(cat.id);
            });

            li.appendChild(card);
            grid.appendChild(li);
        });

        if (typeof lucide !== 'undefined') lucide.createIcons();
        this.syncSearchControls();
    },

    transformLegalRequirement(m) {
        // Główny kod klauzuli prawnej przypisany do artykułu
        const uId = m.legal_id;

        const dictEntry = (uId ? dictionaryData[uId] : null) || (m.id ? dictionaryData[m.id] : null);

        return {
            id: dictEntry?.id || uId || m.id || m.article,
            title: dictEntry?.title || m.requirement || m.article,
            procedure: dictEntry?.procedure || [],
            checklist: dictEntry?.checklist || [],
            evaluation: dictEntry?.evaluation || '',
            preconditions: dictEntry?.preconditions || [],
            form: dictEntry?.form || null,
            notes: dictEntry?.notes || [],
            // klauzule normy powiązane z wymaganiem (suma po wszystkich rodzajach produktów)
            related: [...new Set(Object.values(m.product_mappings || {}).join(';').split(';').map(c => c.trim()).filter(c => c.startsWith('C.') && dictionaryData[c]))],

            // info dla createRequirementCard (wyświetlany numer artykułu i tytuł z mappingu)
            overrideId: m.article || (dictEntry && dictEntry.id) || (uId || m.id),
            overrideTitle: (m.requirement || (dictEntry && dictEntry.title) || '').replace(/\s*\([^)]+\)$/, '').trim()
        };
    },

    selectCategory(catId) {
        this.currentCategory = catId;
        this.renderRequirements();
    },

    renderRequirements({ quiet = false } = {}) {
        const grid = document.getElementById('browser-category-grid');
        const list = document.getElementById('browser-requirements-list');
        const breadcrumbs = document.getElementById('browser-breadcrumbs');
        
        grid.classList.add('hidden');
        list.classList.remove('hidden');
        breadcrumbs.classList.remove('hidden');
        list.innerHTML = '';

        // Oznaczenie tytułu strony dla konkretnej wybranej kategorii
        const categoryLabel = legalCatLabel((this.view === 'legal' ? '' : this.currentCategory + ' ') + (chapterNames[this.currentCategory] || this.currentCategory));
        setPageTitle(`${categoryLabel} — Przeglądarka wymagań`);

        // Renderuj okruszki (breadcrumb)
        breadcrumbs.innerHTML = `
            <a href="#" id="browser-back-to-cats" class="browser-back-link"><span aria-hidden="true">←</span> Powrót do listy kategorii</a>
        `;

        document.getElementById('browser-back-to-cats').addEventListener('click', (e) => {
            e.preventDefault();
            this.currentCategory = null;
            this.searchInCategory = false;
            this.renderCategories();
            // Przywróć tytuł widoku głównego przeglądarki
            setPageTitle(this.view === 'legal' ? 'Wymagania według Ustawy — Przeglądarka wymagań' : 'Wymagania według Normy EN 301 549 — Przeglądarka wymagań');
        });

        // Wstaw nagłówek H2 z nazwą bieżącej kategorii dla poprawnej hierarchii nagłówków
        list.innerHTML = '<h2 id="browser-current-category" tabindex="-1" class="browser-current-category">' + legalCatLabel((this.currentCategory + ' ' + (chapterNames[this.currentCategory] || '')).trim()) + '</h2>';
        // Ustaw focus na nagłówku, aby narzędzia dostępności widziały od razu aktualny kontekst
        const catHeading = document.getElementById('browser-current-category');
        if (catHeading && !quiet) catHeading.focus();

        // Filtruj słownik wg kategorii
        let reqs = [];
        if (this.view === 'legal') {
            // Budujemy listę bezpośrednio z matrixData (posortowanej numerycznie po artykułach w init())
            const matrixItems = matrixData.filter(m => m.category === this.currentCategory);
            reqs = matrixItems.map(m => this.transformLegalRequirement(m));
        } else {
            // Rozdziały techniczne (C.*)
            const chapterPrefix = this.currentCategory; // np. 'C.9'

            // Kody dostępne w clauses.json dla danego rozdziału
            const dictCodes = Object.keys(dictionaryData).filter(k => k && (k === chapterPrefix || k.startsWith(chapterPrefix + '.')));

            // Dodatkowo zbierzemy kody C.* występujące w mapping.json, by uwzględnić brakujące wpisy w clauses.json
            const mappingCodes = new Set();
            matrixData.forEach(m => {
                // Agregujemy kody techniczne tylko z product_mappings
                const combined = Object.values(m.product_mappings || {}).join(';');
                combined.split(';').map(s => s.trim()).filter(Boolean).forEach(token => {
                    if (token === chapterPrefix || token.startsWith(chapterPrefix + '.') || token.startsWith(chapterPrefix)) {
                        if (token.startsWith('C.')) mappingCodes.add(token);
                    }
                });
            });

            const allCodes = Array.from(new Set([...dictCodes, ...mappingCodes]))
                .filter(Boolean)
                .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

            reqs = allCodes
                .filter(code => dictionaryData[code]) // Filtrujemy kody, których nie ma w słowniku (np. nagłówki sekcji z mapping.json)
                .map(code => {
                    const dictEntry = dictionaryData[code];
                    return {
                        id: dictEntry.id || code,
                        title: dictEntry.title || code,
                        procedure: dictEntry.procedure || [],
                        checklist: dictEntry.checklist || [],
                        evaluation: dictEntry.evaluation || '',
                        preconditions: dictEntry.preconditions || [],
                        form: dictEntry.form || null,
                        notes: dictEntry.notes || []
                    };
                });
        }

        reqs.forEach(req => {
            const card = this.createRequirementCard(req);
            list.appendChild(card);
        });

        // Oznacz linki otwierające się w nowej karcie (wizualnie CSS + tekst dla SR)
        indicateNewTabLinks(list);

        if (typeof lucide !== 'undefined') lucide.createIcons();
        if (!quiet) window.scrollTo({ top: list.getBoundingClientRect().top + window.pageYOffset - 150, behavior: 'smooth' });
        this.syncSearchControls();
    },

    /**
     * @param {object} req - wymaganie/klauzula
     * @param {{terms:Set<string>, headMatch:boolean}} [match] - wynik wyszukiwania: trafione termy do podświetlenia
     *        i informacja, czy trafienie jest w kodzie/tytule (a nie tylko w treści klauzuli)
     */
    createRequirementCard(req, match) {
        if (!req || !req.id) return document.createElement('div');
        const div = document.createElement('div');
        div.className = 'browser-card';
        
        // Funkcja pomocnicza do renderowania elementów ze standardowymi narzędziami
        const clean = (text) => {
            if (!text) return '';
            let t = text;
            if (W.stripNumbering) t = W.stripNumbering(t);
            if (W.fixOrphans) t = W.fixOrphans(t);
            // Parsuj Markdown
            if (window.utils && window.utils.parseMarkdown) {
                t = window.utils.parseMarkdown(t);
            }
            return t;
        };

        const renderListContent = (arr) => {
            if (!arr || arr.length === 0) return '';
            
            // Specjalna obsługa obiektów testów — renderuj jako interaktywne karty (widok przeglądarki)
            const hasTests = arr.some(item => item && typeof item === 'object' && item.type === 'test');
            if (hasTests) {
                return arr.map(item => {
                    if (item && typeof item === 'object' && item.type === 'test') {
                        // Użyj minimalnej karty testu (bez formularza oceny) dla przeglądarki
                        return renderTestCardMinimal(item);
                    }
                    // Parsuj Markdown dla zwykłych elementów tekstowych
                    let itemText = item || '';
                    if (W.fixOrphans) itemText = W.fixOrphans(itemText);
                    if (W.parseMarkdown) itemText = W.parseMarkdown(itemText);
                    return `<p>${itemText}</p>`;
                }).join('');
            }
            
            // Konwertuj obiekty testów na tekst dla widoków podsumowania (nie-przeglądarka)
            const stringified = arr.map(item => {
                if (item && typeof item === 'object' && item.type === 'test') {
                    let text = `**${item.title || ''}**`;
                    if (item.description) text += `: ${item.description}`;
                    return text;
                }
                return item;
            });

            // Połącz z nowym wierszem, by parseMarkdown mógł wykrywać bloki/listy
            let content = stringified.join('\n');
            if (W.fixOrphans) content = W.fixOrphans(content);
            if (W.parseMarkdown) content = W.parseMarkdown(content);

            const trimmed = content.trim();
            if (trimmed && !trimmed.startsWith('<h') && !trimmed.startsWith('<ul') && !trimmed.startsWith('<ol') && !trimmed.startsWith('<p')) {
                return `<p>${content}</p>`;
            }
            return content;
        };

        // Formatowanie ID dla wyświetlania ustawowego/technicznego
        let displayId = req.overrideId || req.id;
        
        if (!req.overrideId && req.id.startsWith('U.')) {
            const parts = req.id.split('.');
            if (parts.length >= 2) {
                displayId = `Art. ${parts[1]}`;
                if (parts[2] && parseInt(parts[2]) !== 0) displayId += ` ust. ${parts[2]}`;
                if (parts[3] && parseInt(parts[3]) !== 0) displayId += ` pkt ${parts[3]}`;
                
                if (parts[4]) {
                    const subParts = parts[4].split('-');
                    displayId += ` lit. ${subParts[0]}`;
                    if (subParts[1]) {
                        const tirets = {
                            '01': 'pierwsze', '02': 'drugie', '03': 'trzecie', 
                            '04': 'czwarte', '05': 'piąte', '06': 'szóste',
                            '07': 'siódme', '08': 'ósme', '09': 'dziewiąte', '10': 'dziesiąte'
                        };
                        displayId += ` tiret ${tirets[subParts[1]] || subParts[1]}`;
                    }
                }
            }
        }
        
        let labelsHtml = '';
        if (req.evaluation) labelsHtml += `<span class="browser-label">Metoda: ${req.evaluation}</span>`;
        if (req.id && req.id.includes('9.')) labelsHtml += `<span class="browser-label">WCAG</span>`;

        // Sekcje karty: ten sam komponent co w arkuszu i oknach modalnych, domyślnie zwinięte
        const cardKey = 'c' + (this._cardSeq = (this._cardSeq || 0) + 1);
        // Nazwy regionów muszą być unikalne w całej stronie: dopisek „dla <wymaganie>” (tylko dla czytników ekranu), jak w arkuszu
        const srFor = `dla ${String(displayId || req.id).replace(/<[^>]*>/g, '').trim()}`;
        const section = (kind, label, bodyHtml, extraCls = '') => disclosureSection({ kind: 'bc-' + kind, key: cardKey, label, sr: srFor, bodyHtml, cls: extraCls });
        const isLegal = req.id.startsWith('U.') || req.id.startsWith('A') || (req.overrideId && req.overrideId.includes('Art'));
        const has = (a) => a && a.length > 0;
        const criteriaBody = req.form && req.form.inputs
            ? req.form.inputs.map(i => `<p><strong>${i.value.toUpperCase()}:</strong> ${clean(i.label)}</p>`).join('')
            : '';
        const sectionsHtml = [
            has(req.preconditions) ? section('pre', 'Warunki wstępne', renderListContent(req.preconditions)) : '',
            has(req.procedure) ? section('proc', isLegal ? 'Jak to rozumieć?' : 'Procedura badania', renderListContent(req.procedure)) : '',
            has(req.related) ? section('norm', 'Powiązane klauzule EN 301 549', renderRelatedClauses(req.related)) : '',
            criteriaBody ? section('crit', 'Kryteria sukcesu', criteriaBody) : '',
            has(req.checklist) ? section('check', 'Jak sprawdzić?', `<div class="detailed-checklist-container">${renderListContent(req.checklist)}</div>`) : '',
            has(req.notes) ? section('notes', 'Uwagi', renderListContent(req.notes)) : ''
        ].join('');

        // Clean title
        let cleanTitle = req.overrideTitle || (req.title || '').replace(req.id, '').trim();
        if (!req.overrideTitle) {
            cleanTitle = cleanTitle.replace(/\s*\([^)]+\)$/, '').trim();
        }

        // Podświetlenie trafień z wyszukiwarki (tylko kod i tytuł; tekst z ucieczką znaków HTML)
        const idHtml = match ? OZSearch.highlight(displayId, match.terms) : displayId;
        const titleHtml = match ? OZSearch.highlight(cleanTitle, match.terms) : cleanTitle;
        // Trafienie tylko w treści: pokaż fragment z podświetleniem (inaczej wynik wygląda na przypadkowy)
        let matchNote = '';
        if (match && !match.headMatch) {
            const bodyText = OZSearch.clauseBody(req);
            const snip = OZSearch.snippet(bodyText, match.terms);
            matchNote = snip
                ? `<p class="browser-card-match-note"><span class="browser-card-match-label">W opisie sprawdzania:</span> ${snip}</p>`
                : '<p class="browser-card-match-note"><span class="browser-card-match-label">Trafienie w opisie sprawdzania poniżej.</span></p>';
        }

        div.innerHTML = `
            <div class="browser-card-header">
                <div style="width: 100%;">
                    <div class="browser-card-id">${idHtml}</div>
                    <h3 style="margin: 0.5rem 0;">${titleHtml}</h3>
                    ${matchNote}
                    <div class="browser-card-labels">
                        ${labelsHtml}
                    </div>
                </div>
            </div>
            <div class="browser-card-body">
                ${sectionsHtml}
            </div>
        `;

        return div;
    },

    /**
     * Indeks wyszukiwania dla widoku (budowany przy pierwszym użyciu; dane są stałe po init()).
     * Dokumenty: kod, tytuł, kategoria, kody normy z mapowania i pełna treść klauzuli (OZSearch.clauseBody).
     */
    getSearchIndex(view) {
        this._searchIndexes = this._searchIndexes || {};
        if (this._searchIndexes[view]) return this._searchIndexes[view];

        const docs = [];
        const reqs = new Map();
        if (view === 'legal') {
            matrixData.forEach((m, i) => {
                const dictEntry = (m.legal_id ? dictionaryData[m.legal_id] : null) || (m.id ? dictionaryData[m.id] : null);
                const id = 'L' + i;
                docs.push({
                    id,
                    ids: [m.article, m.legal_id, m.id].filter(Boolean).join(' '),
                    title: m.requirement || '',
                    category: m.category || '',
                    codes: Object.values(m.product_mappings || {}).join(' '),
                    body: OZSearch.clauseBody(dictEntry)
                });
                reqs.set(id, m);
            });
        } else {
            // Klauzule techniczne C.* (nie U.*)
            Object.values(dictionaryData).forEach(req => {
                if (!req || !req.id || !req.id.startsWith('C.')) return;
                docs.push({ id: req.id, ids: req.id, title: req.title || '', category: '', codes: '', body: OZSearch.clauseBody(req) });
                reqs.set(req.id, req);
            });
        }
        return (this._searchIndexes[view] = { index: OZSearch.createIndex(docs), reqs });
    },

    search({ quiet = false } = {}) {
        const searchStatus = document.getElementById('browser-search-status');
        const query = (this.searchQuery || '').trim();
        this.syncSearchControls();

        if (!query) {
            if (searchStatus && !quiet) searchStatus.innerText = '';
            if (this.currentCategory) this.renderRequirements({ quiet: true });
            else this.renderCategories();
            return;
        }

        const grid = document.getElementById('browser-category-grid');
        const list = document.getElementById('browser-requirements-list');
        const breadcrumbs = document.getElementById('browser-breadcrumbs');

        grid.classList.add('hidden');
        list.classList.remove('hidden');
        breadcrumbs.classList.add('hidden');
        list.innerHTML = '';

        const { index, reqs } = this.getSearchIndex(this.view);
        let ids = index.search(query);
        const found = { ids: ids.ids, matches: ids.matches };
        // Zakres „tylko w tej kategorii”: kategoria zostaje zapamiętana, więc po wyczyszczeniu wracamy do niej
        const inCat = !!(this.searchInCategory && this.currentCategory);
        if (inCat) {
            found.ids = found.ids.filter(id => {
                const item = reqs.get(id);
                return this.view === 'legal'
                    ? item.category === this.currentCategory
                    : (id === this.currentCategory || id.startsWith(this.currentCategory + '.'));
            });
        }
        const LIMIT = 50;
        const shown = found.ids.slice(0, LIMIT);
        const n = found.ids.length;

        const where = inCat ? ` w kategorii „${this.categoryLabel()}”` : '';
        const esc = (t) => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
        let summary;
        if (n === 0) summary = 'Brak wyników';
        else if (n > LIMIT) summary = `Znaleziono ${n} ${OZSearch.pluralResults(n)}, wyświetlono ${LIMIT} najlepiej dopasowanych`;
        else summary = `Znaleziono ${n} ${OZSearch.pluralResults(n)}`;

        if (searchStatus) searchStatus.innerText = n === 0 ? `Brak wyników dla podanej frazy${where}.` : `${summary}${where}.`;

        // Widoczny pasek stanu: co szukamy, ile wyników i jak wrócić do przeglądania
        list.innerHTML = `<div class="browser-search-summary">
            <h2 id="browser-results-heading" class="browser-search-heading">Wyniki wyszukiwania</h2>
            <p class="browser-search-summary-text">${summary} dla „${esc(query)}”${esc(where)}.
            <button type="button" id="browser-search-back" class="browser-search-back">Wyczyść wyszukiwanie i wróć do przeglądania</button></p>
        </div>`;
        document.getElementById('browser-search-back').addEventListener('click', () => this.clearSearch({ focus: 'view' }));

        if (n === 0) {
            list.insertAdjacentHTML('beforeend', `<div class="browser-no-results"><p>Nic nie znaleziono. Spróbuj:</p>
                <ul><li>krótszej frazy lub jej początku,</li><li>sprawdzenia pisowni,</li><li>kodu przepisu, np. „Art. 7” albo „9.1.4.3”,</li>${inCat ? '<li>wyszukiwania we wszystkich kategoriach (odznacz „Szukaj tylko w kategorii”).</li>' : ''}</ul></div>`);
            return;
        }

        shown.forEach(id => {
            const item = reqs.get(id);
            const req = this.view === 'legal' ? this.transformLegalRequirement(item) : item;
            list.appendChild(this.createRequirementCard(req, found.matches.get(id)));
        });

        if (typeof lucide !== 'undefined') lucide.createIcons();
    }
};

Promise.all([commonReady, loadMapping()])
    .then(() => Browser.init())
    .catch((err) => console.error('Błąd podczas inicjalizacji:', err));
