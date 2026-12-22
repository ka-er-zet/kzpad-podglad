/**
 * Część wspólna trzech stron (arkusz, przeglądarka wymagań, instrukcja): dane klauzul i słownika, okna klauzuli
 * i słownika, powiadomienia, motyw, tytuł karty. Ładowana przed skryptem strony.
 */
let matrixData = [];
let dictionaryData = {};
let glossaryData = {};

// Lokalny akcesor pomocniczy Wizarda. Ewaluowany przy ładowaniu.
const W = window.utils || {};

// Przeglądarka wymagań i instrukcja to osobne strony, otwierane w nowej karcie, żeby arkusz oceny został bez zmian.
const PAGE_TABS = {
    'wymagania.html': { name: 'ozpad-wymagania', leave: ['Przejście do przeglądarki wymagań zamknie widok arkusza.', 'Przejdź do przeglądarki'] },
    'instrukcja.html': { name: 'ozpad-instrukcja', leave: ['Przejście do instrukcji zamknie widok arkusza.', 'Przejdź do instrukcji'] }
};
const openedTabs = {};

/** Otwiera stronę w jej karcie (ponownie: tylko ją przywołuje, bez przeładowania). Zablokowana nowa karta: przejście w tej samej. */
async function openPage(file) {
    const { name, leave } = PAGE_TABS[file];
    if (openedTabs[file] && !openedTabs[file].closed) { openedTabs[file].focus(); return; }
    // przed jakimkolwiek await — inaczej przeglądarka uzna nową kartę za niechcianą i ją zablokuje
    const tab = window.open(file, name);
    if (tab) { openedTabs[file] = tab; tab.focus(); return; }
    if (window.Session && !(await Session.confirmLeave(leave[0], leave[1], 'Zostań w arkuszu'))) return;
    location.assign(file);
}

/**
 * System powiadomień toast — wyświetla nieblokujące komunikaty dla użytkownika.
 * @param {string} message - Treść komunikatu.
 * @param {string} type - Typ toastu: 'success', 'error', 'warning' (domyślnie: 'success').
 * @param {number} duration - Czas wyświetlania w ms (domyślnie: 5000).
 */
function showToast(message, type = 'success', duration = 5000) {
    // Poczekaj na gotowość DOM, jeśli wywołano zbyt wcześnie
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => showToast(message, type, duration));
        return;
    }

    const container = document.getElementById('toast-container');
    if (!container) {
        console.error('Toast container (#toast-container) not found in DOM');
        return;
    }

    // Sprawdź, czy ten sam komunikat jest już wyświetlany
    const existingToasts = container.querySelectorAll('.toast-content');
    for (const t of existingToasts) {
        if (t.textContent === message) {
            // Pulsuj istniejący toast
            const parent = t.closest('.toast');
            parent.style.animation = 'none';
            parent.offsetHeight; /* trigger reflow */
            parent.style.animation = 'pulse 0.3s ease-in-out';
            return;
        }
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.setAttribute('role', 'none');

    // 1. Ukryty element TYLKO dla automatycznego ogłoszenia (Live Region)
    const announcement = document.createElement('div');
    announcement.setAttribute('role', type === 'error' ? 'alert' : 'status');
    announcement.setAttribute('aria-live', type === 'error' ? 'assertive' : 'polite');
    announcement.className = 'sr-only';
    
    // 2. Struktura wizualna (ikona + tekst)
    const visualContent = document.createElement('div');
    visualContent.style.display = 'flex';
    visualContent.style.alignItems = 'center';
    visualContent.style.flex = '1';
    visualContent.setAttribute('aria-hidden', 'true'); // Ukryj przed SR przy focusie na przycisku lub kontenerze

    // Mapowanie ikon
    const icons = {
        success: 'check-circle',
        error: 'alert-circle',
        warning: 'alert-triangle'
    };
    const iconName = icons[type] || 'info';

    // Utwórz ikonę
    const icon = document.createElement('i');
    icon.setAttribute('data-lucide', iconName);
    icon.className = 'toast-icon';
    icon.style.marginRight = '0.75rem';

    // Utwórz span z treścią
    const textSpan = document.createElement('span');
    textSpan.className = 'toast-content';
    textSpan.textContent = message;

    visualContent.appendChild(icon);
    visualContent.appendChild(textSpan);

    // 3. Utwórz przycisk zamknięcia (jedyna focusowalny/słyszalny element podczas nawigacji Tab)
    const closeBtn = document.createElement('button');
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', `Zamknij powiadomienie: ${message}`); // Link context to button
    closeBtn.setAttribute('type', 'button');
    closeBtn.innerHTML = '<i data-lucide="x" style="width: 16px; height: 16px;" aria-hidden="true"></i>';

    // Złóż toast
    toast.appendChild(announcement);
    toast.appendChild(visualContent);
    toast.appendChild(closeBtn);
    
    container.appendChild(toast);

    // Wyzwól ogłoszenie
    setTimeout(() => {
        announcement.textContent = message;
    }, 50);

    // Zainicjuj ikony Lucide w toaście
    if (window.lucide) {
        window.lucide.createIcons();
    }

    // Obsługa przycisku zamknięcia
    closeBtn.addEventListener('click', () => {
        toast.remove();
        // Przywróć fokus do elementu, w którym użytkownik był tuż przed kliknięciem w toast
        // (nie do tego, który miał fokus w chwili pojawienia się toastu — mógł być daleko, np. nagłówek
        // arkusza). preventScroll: zamknięcie powiadomienia nie może przewijać strony.
        const target = lastFocusOutsideToast;
        if (target && target !== document.body && target.isConnected) {
            target.focus({ preventScroll: true });
        }
    });

    // Przenieś fokus na przycisk zamknięcia zaraz po wyświetleniu
    // setTimeout zapewnia, że element jest w DOM i widoczny
    setTimeout(() => {
        // Fokus wchodzi w toast z bieżącego miejsca; zapamiętujemy je, bo kliknięcie myszą w toast
        // przenosi fokus na przycisk, a po zamknięciu chcemy wrócić tam, gdzie użytkownik był.
        if (!lastFocusOutsideToast && document.activeElement && document.activeElement !== document.body) {
            lastFocusOutsideToast = document.activeElement;
        }
        closeBtn.focus({ preventScroll: true });
    }, 50);
}

// Ostatni element poza powiadomieniami, który miał fokus (do przywrócenia po zamknięciu toastu).
let lastFocusOutsideToast = null;
document.addEventListener('focusin', (e) => {
    if (e.target instanceof Element && !e.target.closest('#toast-container')) lastFocusOutsideToast = e.target;
});

/**
 * Uproszczone nazwy rozdziałów do wyświetlenia w Wizardzie
 */
const chapterNames = {
    'C.5': 'Wymagania ogólne',
    'C.6': 'TIK z komunikacją głosową',
    'C.7': 'TIK z funkcją wideo',
    'C.8': 'Sprzęt (Hardware)',
    'C.9': 'Strony internetowe (Web)',
    'C.10': 'Dokumenty (Non-web)',
    'C.11': 'Oprogramowanie (Software)',
    'C.12': 'Dokumentacja i usługi wsparcia',
    'C.13': 'Usługi przekaźnikowe i alarmowe',
    'U': 'Wymagania wynikające z zapisów ustawy'
};

/**
 * Usuwa numerację techniczną z początku tytułu klauzuli (np. "9.2.1 Audio..." -> "Audio...").
 */
function stripNumbering(text) {
    if (!text) return '';
    // Usuń wiodącą numerację klauzuli. Może zawierać myślnik i cyfry (np. "C.5.3-1")
    // lub małoliterowy sufiks (np. "C.8.3.2.5.c"), więc regex musi być wystarczająco
    // liberalny, by pochłonąć cały prefiks. Po prefiksie przycinamy białe znaki.
    return text.replace(/^((?:C|U)\.[A-Za-z0-9\.-]+|[\d\.]+|[A-Z]\d+[\.\)]?)\s*/, '');
}

/**
 * Naprawia osierocone spójniki w tekście polskim (np. "a ", "i "), zastępując spację znakiem &nbsp;.
 */
function fixOrphans(text) {
    if (!text) return '';
    return text.replace(/(\s|^)([aiouwzAIOWZ])\s+/g, '$1$2\u00A0');
}

/**
 * Sekcja objaśnień w arkuszu („Warunki wstępne”, „Jak to rozumieć?”) domyślnie zwinięta (uwaga PFRON 11).
 * Nagłówek zostaje nagłówkiem (nawigacja nagłówkami w czytniku ekranu), a w nim przycisk z aria-expanded.
 * To samo disclosureSection() renderuje sekcje w oknach modalnych (klauzula, słownik) – jeden komponent w całej aplikacji.
 * Treść ma hidden="until-found": wyszukiwanie w przeglądarce (Ctrl+F) ją znajduje i rozwija sekcję.
 */
function disclosureSection({ kind, key, label, sr = '', bodyHtml, level = 4, cls = '', region = true, open = false }) {
    const hid = `${kind}-header-${key}`;
    const bid = `${kind}-body-${key}`;
    return `
                <div class="interpretation-area interpretation-collapsible ${cls}"${region ? ` role="region" aria-labelledby="${hid}"` : ''}>
                    <h${level} class="u-interpretation-header" id="${hid}">
                        <button type="button" class="interpretation-toggle" aria-expanded="${open}" aria-controls="${bid}">${label}${sr ? `<span class="sr-only"> ${sr}</span>` : ''}</button>
                    </h${level}>
                    <section class="u-interpretation" id="${bid}"${open ? '' : ' hidden="until-found"'}>${bodyHtml}</section>
                </div>`;
}

/**
 * Powiązane klauzule normy EN 301 549 jako przyciski (grupy wg rozdziałów); kliknięcie otwiera okno klauzuli.
 * Używane w arkuszu i w przeglądarce wymagań (widok wg ustawy).
 */
function renderRelatedClauses(cClauses) {
    const grouped = {};
    cClauses.forEach(c => {
        const prefixMatch = c.match(/^(C\.\d+)/);
        const prefix = prefixMatch ? prefixMatch[0] : 'Inne';
        if (!grouped[prefix]) grouped[prefix] = [];
        grouped[prefix].push(c);
    });
    return Object.keys(grouped).sort((a, b) => {
        const numA = parseInt((a.match(/\d+/) || ['0'])[0]);
        const numB = parseInt((b.match(/\d+/) || ['0'])[0]);
        return numA - numB;
    }).map(prefix => `
        <section class="clause-group">
            <h5 class="clause-group-title">${chapterNames[prefix] || prefix}</h5>
            ${grouped[prefix].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map(c => {
        const clauseData = (dictionaryData && dictionaryData[c]) ? dictionaryData[c] : null;
        const clauseTitle = clauseData && clauseData.title ? clauseData.title.replace(/&nbsp;|\u00A0/g, ' ') : '';
        const cleanTitle = stripNumbering(clauseTitle);
        const ariaLabelSafe = `${c}${cleanTitle ? ' ' + cleanTitle : ''} - otwórz szczegóły klauzuli`.replace(/"/g, '&quot;');
        return `<button class="clause-tag" data-clause-id="${c}" onclick="showClause('${c}', this)" aria-label="${ariaLabelSafe}">
            <span class="clause-tag-id">${c}</span>
            <span class="clause-tag-title">${cleanTitle}</span>
        </button>`;
    }).join(' ')}
        </section>
    `).join('');
}

/** Rozwija / zwija sekcję objaśnień; rozwija ją też trafienie wyszukiwania przeglądarki (zdarzenie beforematch). */
function setInterpretationOpen(btn, open) {
    const body = document.getElementById(btn.getAttribute('aria-controls'));
    btn.setAttribute('aria-expanded', String(open));
    if (!body) return;
    if (open) body.removeAttribute('hidden');
    else body.setAttribute('hidden', 'until-found');
}
document.addEventListener('click', (e) => {
    const btn = e.target.closest && e.target.closest('.interpretation-toggle');
    if (btn) setInterpretationOpen(btn, btn.getAttribute('aria-expanded') !== 'true');
});
document.addEventListener('beforematch', (e) => {
    const body = e.target.closest && e.target.closest('.interpretation-collapsible > .u-interpretation');
    const btn = body && document.querySelector(`.interpretation-toggle[aria-controls="${body.id}"]`);
    if (btn) btn.setAttribute('aria-expanded', 'true');
}, true);

/**
 * Renderuje kartę testu dla przeglądarki klauzul (bez formularza oceny).
 * Używa struktury z renderTestCard, ale bez opcji oceny i pola komentarza.
 */
function renderTestCardMinimal(testObj) {
    const title = (W.fixOrphans ? W.fixOrphans(testObj.title || '') : (testObj.title || ''));
    let descHtml = '';
    if (testObj.description) {
        let d = testObj.description;
        if (W.fixOrphans) d = W.fixOrphans(d);
        if (W.parseMarkdown) d = W.parseMarkdown(d);
        descHtml = `<div class="test-description">${d}</div>`;
    }
    return `<details class="checklist-test-item browser-minimal">
        <summary class="checklist-test-summary">${title}</summary>
        ${descHtml}
    </details>`;
}

// --- Blokada otwierania modalu ---
let isModalOpening = false;

// Fokus, blokadę przewijania i powrót fokusu obsługuje wspólny menedżer modali (utils.js: W.modal).

window.showGlossary = (triggerEl = null) => {
    if (isModalOpening) return;

    const modal = document.getElementById('glossaryModal');
    if (!modal || modal.open) return;

    isModalOpening = true;
    setTimeout(() => { isModalOpening = false; }, 500);

    const body = document.getElementById('glossaryBody');

    const fullHtml = `
        <div class="glossary-search-wrap">
            <label for="glossarySearch">Szukaj pojęcia</label>
            <input type="search" id="glossarySearch" autocomplete="off" autofocus>
        </div>
        <p class="glossary-intro">W tym słowniku znajdziesz wyjaśnienia kluczowych pojęć używanych w aplikacji OZ-PAD.</p>
        <div id="glossaryList" role="region" aria-label="Lista haseł słownika" aria-busy="true"></div>
    `;
    
    body.innerHTML = fullHtml;

    if (typeof lucide !== 'undefined' && lucide.createIcons) {
        lucide.createIcons({ root: body });
    }

    if (!modal.open) {
        W.modal.open(modal, { trigger: triggerEl });
    }
    
    const searchInput = body.querySelector('#glossarySearch');
    const listContainer = body.querySelector('#glossaryList');

    if (searchInput) {
        // Poczekaj na układ dialogu, następnie przenieś fokus i przewiń do pola wyszukiwania.
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                if (!modal.open) return;
                searchInput.focus();
                searchInput.scrollIntoView({ block: 'center', inline: 'nearest' });
            });
        });
    }

    const terms = Object.keys(glossaryData).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const glossaryHtml = terms.map((term, gi) => {
        let def = glossaryData[term];
        if (W.fixOrphans) def = W.fixOrphans(def);
        if (W.parseMarkdown) def = W.parseMarkdown(def);
        return disclosureSection({ kind: 'gloss', key: gi, label: term, bodyHtml: def, level: 3, cls: 'glossary-item in-modal', region: false });
    }).join('');

    // Renderuj dużą listę słownika po otwarciu modalu i przekazaniu focusu.
    setTimeout(() => {
        if (!modal.open || !listContainer) return;
        listContainer.innerHTML = glossaryHtml;
        listContainer.setAttribute('aria-busy', 'false');
    }, 60);
    
    if (searchInput) {
        // Filtruj hasła słownika w miarę wpisywania.
        searchInput.addEventListener('input', () => {
            const q = searchInput.value.toLowerCase().trim();
            const items = listContainer.querySelectorAll('.glossary-item');
            items.forEach(item => {
                const termText = item.querySelector('.interpretation-toggle')?.textContent?.toLowerCase() || '';
                const defText = item.querySelector('.u-interpretation')?.textContent?.toLowerCase() || '';
                const index = `${termText} ${defText}`;
                const visible = index.includes(q);
                item.style.display = visible ? 'block' : 'none';
                if (!visible) { const tg = item.querySelector('.interpretation-toggle'); if (tg) setInterpretationOpen(tg, false); }
            });
        });

        // Klawiaturowa ścieżka do treści: strzałka w dół z wyszukiwania przenosi fokus do pierwszego widocznego hasła.
        searchInput.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown' && listContainer) {
                e.preventDefault();
                const firstVisibleSummary = listContainer.querySelector('.glossary-item:not([style*="display: none"]) .interpretation-toggle');
                if (firstVisibleSummary) firstVisibleSummary.focus();
            }
        });
    }
};

window.showClause = (id, triggerEl = null) => {
    if (isModalOpening) return;
    isModalOpening = true;
    setTimeout(() => { isModalOpening = false; }, 500);

    const modal = document.getElementById('clauseModal');
    const body = document.getElementById('clauseBody');

    const data = (window.dictionaryData && window.dictionaryData[id.trim()]) ? window.dictionaryData[id.trim()] : (typeof dictionaryData !== 'undefined' ? dictionaryData[id.trim()] : null);

    if (data) {
        const renderListBlocks = (arr) => {
            if (!arr || arr.length === 0) return '<p><i>Brak danych</i></p>';
            const stringified = arr.map(item => {
                if (item && typeof item === 'object' && item.type === 'test') {
                    let text = `**${item.title || ''}**`;
                    if (item.description) text += `: ${item.description}`;
                    return text;
                }
                return item;
            });
            let content = stringified.join('\n');
            if (W.fixOrphans) content = W.fixOrphans(content);
            if (W.parseMarkdown) content = W.parseMarkdown(content);
            const trimmed = content.trim();
            if (trimmed && !trimmed.startsWith('<h') && !trimmed.startsWith('<ul') && !trimmed.startsWith('<ol') && !trimmed.startsWith('<p')) {
                return `<p>${content}</p>`;
            }
            return content;
        };

        const renderCriteria = (form) => {
            if (!form || !form.inputs) return '<p><i>Brak określonych kryteriów.</i></p>';
            return form.inputs.map(i => {
                let text = (W.fixOrphans || (s=>s))(i.label);
                if (W.parseMarkdown) text = W.parseMarkdown(text);
                return `<p><strong>${i.value.toUpperCase()}:</strong> ${text}</p>`;
            }).join('');
        };

        let clauseSectionNo = 0;
        const renderClauseSection = (sectionTitle, content, extraClass = '') => disclosureSection({
            kind: 'clause', key: ++clauseSectionNo, label: sectionTitle, bodyHtml: content, level: 3,
            cls: ['clause-section', 'in-modal', extraClass].filter(Boolean).join(' '), region: false
        });

        const cleanTitle = stripNumbering(data.title.replace(/&nbsp;/g, ' '));
        const visualTitle = (W.fixOrphans || (s=>s))(cleanTitle);

        const visualIdEl = document.getElementById('clauseModalVisualId');
        const visualTextEl = document.getElementById('clauseModalVisualText');
        if (visualIdEl) visualIdEl.textContent = data.id;
        if (visualTextEl) visualTextEl.textContent = visualTitle;

        modal.setAttribute('aria-label', `Szczegóły klauzuli ${data.id} ${visualTitle}`);
        
        const closeBtn = document.getElementById('clauseCloseButton');
        if (closeBtn) {
            closeBtn.tabIndex = -1;
            closeBtn.setAttribute('aria-hidden', 'true');
            closeBtn.setAttribute('disabled', '');
        }

        const contentHtml = `
            ${renderClauseSection('Warunki wstępne', renderListBlocks(data.preconditions))}
            ${renderClauseSection((id.trim().startsWith('U.') || id.trim().startsWith('A')) ? 'Jak to rozumieć?' : 'Procedura', renderListBlocks(data.procedure))}
            ${renderClauseSection(`Kryteria oceny (${data.evaluation})`, renderCriteria(data.form), 'criteria-section')}
            ${renderClauseSection('Jak to sprawdzić?', data.checklist && data.checklist.length > 0 ? data.checklist.map(item => {
                if (item && typeof item === 'object' && item.type === 'test') return renderTestCardMinimal(item);
                let text = (W.fixOrphans || (s=>s))((W.stripNumbering || (s=>s))(String(item)));
                if (W.parseMarkdown) text = W.parseMarkdown(text);
                return `<p class="checklist-item">${text}</p>`;
            }).join('') : `<p><i>Brak danych</i></p>`, 'how-to-check-section')}
            ${data.notes && data.notes.length > 0 ? renderClauseSection('Uwagi', renderListBlocks(data.notes)) : ''}
        `;

        body.setAttribute('aria-busy', 'true');
        body.innerHTML = '<div id="clauseLoading" aria-live="polite" style="padding: 1rem; text-align: center;"><i>Wczytywanie...</i></div>';

        setTimeout(() => {
            if (!modal.open) return;
            const loading = body.querySelector('#clauseLoading');
            if (loading) loading.remove();

            body.innerHTML = contentHtml;
            body.removeAttribute('aria-busy');
            if (typeof lucide !== 'undefined' && lucide.createIcons) {
                lucide.createIcons({ root: body });
            }
            indicateNewTabLinks(body);

            const firstSummary = body.querySelector('.interpretation-toggle');
            if (firstSummary) {
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                        if (!modal.open) return;
                        firstSummary.focus();
                        firstSummary.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                        if (closeBtn) {
                            closeBtn.removeAttribute('aria-hidden');
                            closeBtn.removeAttribute('disabled');
                            closeBtn.tabIndex = 0;
                        }
                    });
                });
            } else if (closeBtn) {
                closeBtn.removeAttribute('aria-hidden');
                closeBtn.removeAttribute('disabled');
                closeBtn.tabIndex = 0;
            }
        }, 80);
    } else {
        const visualIdEl = document.getElementById('clauseModalVisualId');
        const visualTextEl = document.getElementById('clauseModalVisualText');
        if (visualIdEl) visualIdEl.textContent = id;
        if (visualTextEl) visualTextEl.textContent = 'Nie odnaleziono szczegółów klauzuli';
        body.innerHTML = `<p>Nie odnaleziono szczegółów dla klauzuli: ${id}</p>`;
    }

    if (!modal.open) {
        W.modal.open(modal, { trigger: triggerEl });
    }
    body.scrollTop = 0;
};

const handleCloseModal = (modalId) => {
    const modal = document.getElementById(modalId || 'clauseModal');
    if (modal) {
        if (modal.id === 'clauseModal') {
            const visualIdEl = document.getElementById('clauseModalVisualId');
            const visualTextEl = document.getElementById('clauseModalVisualText');
            if (visualIdEl) visualIdEl.textContent = '';
            if (visualTextEl) visualTextEl.textContent = '';
        }
        W.modal.close(modal);
    }
};

document.addEventListener('DOMContentLoaded', () => {
    const clauseModalEl = document.getElementById('clauseModal');
    if (clauseModalEl) {
        clauseModalEl.onclick = (e) => { if (e.target.nodeName === 'DIALOG') handleCloseModal('clauseModal'); };
        clauseModalEl.oncancel = (e) => { e.preventDefault(); handleCloseModal('clauseModal'); };
    }
    const glossaryModalEl = document.getElementById('glossaryModal');
    if (glossaryModalEl) {
        glossaryModalEl.onclick = (e) => { if (e.target.nodeName === 'DIALOG') handleCloseModal('glossaryModal'); };
        glossaryModalEl.oncancel = (e) => { e.preventDefault(); handleCloseModal('glossaryModal'); };
    }
    document.addEventListener('change', (e) => {
        const radio = e.target;
        if (!radio.matches('.checklist-test-item input[type="radio"]')) return;
        const card = radio.closest('.checklist-test-item');
        if (card) {
            card.classList.remove('is-pass', 'is-fail', 'is-na');
            card.classList.add('is-' + radio.value);
        }
    });
});

// --- Pomocniki dostępności dla przycisków ikon (uproszczona wersja właściwa dla Wizarda) ---
function placeIconLabelWizard(buttonEl, labelEl) {
    if (!buttonEl || !labelEl) return;

    // Zresetuj poprzednie pozycjonowanie i klasy
    labelEl.classList.remove('icon-label--left','icon-label--right');
    labelEl.style.left = '';
    labelEl.style.right = '';
    labelEl.style.top = '';
    labelEl.style.maxWidth = '';
    labelEl.style.whiteSpace = 'nowrap';

    // Wymuś przeliczenie układu, by pomiary były wiarygodne
    void labelEl.offsetWidth;

    const brect = buttonEl.getBoundingClientRect();
    const labelRect = labelEl.getBoundingClientRect();
    const vw = Math.max(document.documentElement.clientWidth || 0, window.innerWidth || 0);

    // Preferowane: wyśrodkowanie nad przyciskiem, jeśli to możliwe
    const centerLeft = brect.left + (brect.width / 2) - (labelRect.width / 2);
    if (centerLeft >= 8 && (centerLeft + labelRect.width) <= (vw - 8)) {
        labelEl.style.left = `${centerLeft}px`;
    } else if (brect.left < vw / 2) {
            // Wyrównanie do prawej krawędzi przycisku (lewa strona)
            const leftPx = Math.min(brect.left + 8, vw - labelRect.width - 8);
            labelEl.style.left = `${leftPx}px`;
            labelEl.classList.add('icon-label--left');
        } else {
            // Wyrównanie do lewej krawędzi przycisku (prawa strona)
            const leftPx = Math.max(brect.right - labelRect.width - 8, 8);
            labelEl.style.left = `${leftPx}px`;
            labelEl.classList.add('icon-label--right');
        }

        // Pozycja pionowa: preferuj pod przyciskiem, przesuń powyżej jeśli wychodzi poza viewport
        const viewportH = Math.max(document.documentElement.clientHeight || 0, window.innerHeight || 0);
        let topPx = brect.bottom + 8;
        if ((topPx + labelRect.height + 8) > viewportH) {
            // przesuń powyżej
            topPx = Math.max(brect.top - labelRect.height - 8, 8);
        }
        labelEl.style.top = `${topPx}px`;
        labelEl.style.transform = 'translateY(0)';

        // Jeśli etykieta jest szersza niż viewport, zezwól na zawijanie i ogranicz szerokość
        if (labelRect.width > (vw - 16)) {
            labelEl.style.maxWidth = `${vw - 16}px`;
            labelEl.style.whiteSpace = 'normal';
        }
    }

function updateThemeToggleButtonsWizard(theme) {
    try {
        const lang = document.documentElement.lang || 'pl';
        const modeTo = theme === 'dark' ? 'jasny' : 'ciemny';
        const actionText = (lang && lang.startsWith('pl')) ? `Przełącz motyw na ${modeTo}` : `Toggle theme to ${modeTo}`;
        document.querySelectorAll('button[onclick*="toggleTheme"]').forEach(el => {
            el.setAttribute('aria-label', actionText);
            const labelEl = el.querySelector('.icon-label');
            if (labelEl) {
                // Widoczna etykieta pokazuje pełny tekst akcji przy hover (domyślnie ukryta przez CSS); aria-label zachowuje akcję dla SR
                labelEl.textContent = actionText;
                placeIconLabelWizard(el, labelEl);
            }
        });
        // Ogłoś zmianę dla czytników ekranu (użyj generation-announcement jeśli dostępny)
        const announcement = document.getElementById('generation-announcement');
        if (announcement) {
            announcement.textContent = (lang && lang.startsWith('pl')) ? `Ustawiono motyw: ${theme === 'dark' ? 'ciemny' : 'jasny'}` : `Theme set: ${theme}`;
            setTimeout(() => { announcement.textContent = ''; }, 1200);
        }
    } catch (e) { /* ignore */ }
}

// Repozycjonuj etykiety przy zmianie rozmiaru okna
window.addEventListener('resize', () => {
    document.querySelectorAll('.icon-label').forEach(label => {
        const btn = label.parentElement;
        placeIconLabelWizard(btn, label);
    });
});


// Oznacza linki otwierające się w nowej karcie (dostępność i bezpieczeństwo):
// - Marker wizualny (pseudo-element) obsługiwany przez CSS (wizard.css)
// - Dla czytników ekranu dodajemy ukryty węzeł tekstowy i upewniamy się, że rel zawiera noopener/noreferrer
function indicateNewTabLinks(container = document) {
    try {
        const links = (container && container.querySelectorAll) ? container.querySelectorAll('a[target="_blank"]') : [];
        links.forEach(a => {
            // Pomiń elementy nawigacji i przyciski
            if (a.closest('nav') || a.classList.contains('nav-item') || a.getAttribute('role') === 'button') return;

            // Upewnij się, że rel zawiera noopener i noreferrer dla bezpieczeństwa
            try {
                const relParts = (a.getAttribute('rel') || '').split(/\s+/).filter(Boolean);
                ['noopener','noreferrer'].forEach(x => { if (!relParts.includes(x)) relParts.push(x); });
                if (relParts.length) a.setAttribute('rel', relParts.join(' '));
            } catch (e) { /* ignore */ }

            if (!a.dataset.newTabIndicator) {
                const sr = document.createElement('span');
                sr.className = 'sr-only';
                sr.textContent = (document.documentElement.lang && document.documentElement.lang.startsWith('pl')) ? ' (otworzy się w nowej karcie)' : ' (opens in a new tab)';
                a.appendChild(sr);
                a.dataset.newTabIndicator = '1';
            }

            // Dodaj ikonę Lucide jako wizualny wskaźnik, jeśli jeszcze nie ma
            if (!a.querySelector('.external-link-icon')) {
                const iconWrap = document.createElement('span');
                iconWrap.className = 'external-link-icon';
                iconWrap.setAttribute('aria-hidden', 'true');
                iconWrap.innerHTML = '<i data-lucide="external-link" aria-hidden="true"></i>';
                a.appendChild(iconWrap);
                try { if (window.lucide && typeof window.lucide.createIcons === 'function') window.lucide.createIcons(); } catch (e) { /* ignore */ }
            }
            // Wzbogać też przyciski clause-tag wewnątrz kontenera (jeśli są)
            try { enhanceClauseTagsWizard(container); } catch (e) { /* ignore */ }
        });
    } catch (e) { /* ignore */ }
}

// Uruchom raz po załadowaniu DOM, by oznaczyć statyczną treść
document.addEventListener('DOMContentLoaded', () => { indicateNewTabLinks(document); enhanceClauseTagsWizard(document); });


// Wzbogaca przyciski clause-tag: zapewnia etykiety dostępne dla czytników ekranu (etykiety wizualne są inline)
function enhanceClauseTagsWizard(container = document) {
    // Etykiety są generowane inline w nowoczesnej wersji OZ-PAD (WCAG 1.4.13),
    // by uniknąć migotania przy wielu małych tagach.
    try {
        const els = (container && container.querySelectorAll) ? container.querySelectorAll('.clause-tag') : [];
        els.forEach(btn => {
            if (btn.dataset.enhancedClauseTag) return;
            const clauseId = btn.dataset.clauseId ? btn.dataset.clauseId : btn.textContent.split('\n')[0].trim();
            
            const data = (window && window.dictionaryData && window.dictionaryData[clauseId]) ? window.dictionaryData[clauseId] : (dictionaryData && dictionaryData[clauseId] ? dictionaryData[clauseId] : null);
            if (data && data.title) {
                const titleClean = stripNumbering(data.title.replace(/&nbsp;|\u00A0/g, ' '));
                
                // Upewnij się, że aria-label zawiera nazwę klauzuli dla czytników ekranu
                const articleRef = btn.getAttribute('aria-label') || '';
                if (!articleRef.includes(titleClean)) {
                    const newLabel = articleRef ? `${articleRef}: ${titleClean}` : `Klauzula ${clauseId}: ${titleClean}`;
                    btn.setAttribute('aria-label', newLabel);
                }
            }

            btn.dataset.enhancedClauseTag = '1';
        });
    } catch (e) { /* ignore */ }
}


(function applySavedTheme() {
    try {
        const saved = localStorage.getItem('theme');
        if (saved) {
            document.documentElement.setAttribute('data-theme', saved);
            const icon = document.getElementById('theme-icon');
            if (icon) {
                // jak w toggleTheme(): ikona pokazuje motyw, na który przycisk przełączy
                icon.setAttribute('data-lucide', saved === 'dark' ? 'sun' : 'moon');
                if (window.lucide) window.lucide.createIcons();
            }
            if (typeof updateThemeToggleButtonsWizard === 'function') updateThemeToggleButtonsWizard(saved);
        }
    } catch (e) { /* ignore */ }
})();

/**
 * Obsługa automatycznego ukrywania/pokazywania belki przy przewijaniu (WCAG scroll-hide technique)
 */
function setupHeaderScrollHandler() {
    const header = document.querySelector('.app-header');
    if (!header) return;
    // Nagłówek jest niski i stały (nawigacja jest w panelu), więc już się nie chowa przy przewijaniu.
    // Wysokość przyklejonego nagłówka to rezerwa dla elementu z fokusem (scroll-padding-top, WCAG 2.4.11).
    const isSticky = () => getComputedStyle(header).position === 'sticky';
    const updateHeaderHeight = () => {
        const h = isSticky() ? Math.ceil(header.getBoundingClientRect().height) : 0;
        document.documentElement.style.setProperty('--app-header-height', h + 'px');
    };
    updateHeaderHeight();
    window.addEventListener('resize', updateHeaderHeight);
}

/** Tytuł karty: „szczegół — nazwa narzędzia”. */
function setPageTitle(detail) {
    const base = 'Ocena zgodności z Polskim Aktem Dostępności';
    document.title = detail ? `${detail} — ${base}` : base;
}

// Świeże dane bez zmiany adresu: cache: 'no-cache' wymusza sprawdzenie u serwera (z pominięciem
// pamięci HTTP przeglądarki), a stały adres pozwala Service Workerowi podać kopię offline.
const loadJson = (file) => fetch(`clauses_json/${file}`, { cache: 'no-cache' }).then((r) => r.json());

/** Mapowanie wymagań (arkusz i przeglądarka), wymagania posortowane wg artykułów. */
async function loadMapping() {
    const mapping = await loadJson('mapping.json');
    matrixData = mapping.matrix;

        // Zachowaj oryginalny indeks, by utrzymać kolejność JSON w obrębie grup artykułów/kategorii
        if (Array.isArray(matrixData)) {
            matrixData.forEach((item, index) => {
                item._originalIndex = index;
            });

            matrixData.sort((a, b) => {
                const isArt19A = (a.article || "").includes("Art. 19");
                const isArt19B = (b.article || "").includes("Art. 19");
                
                if (isArt19A && !isArt19B) return 1;  // A za B
                if (!isArt19A && isArt19B) return -1; // A przed B
                
                // Najpierw spróbuj posortować wg kategorii (numerów artykułów w nich zawartych)
                const artA = (a.category || "").match(/Art\.?\s*(\d+)/);
                const artB = (b.category || "").match(/Art\.?\s*(\d+)/);
                
                if (artA && artB) {
                    const numA = parseInt(artA[1], 10);
                    const numB = parseInt(artB[1], 10);
                    if (numA !== numB) return numA - numB;
                }
                
                // Jeśli ta sama kategoria lub brak numeru art. w kategorii, wróć do oryginalnej kolejności JSON
                // (unikamy problemów z sortowaniem słownym np. "pierwsze" vs "drugie")
                return (a._originalIndex || 0) - (b._originalIndex || 0);
            });
        }
    return mapping;
}

/** Start wspólny: klauzule, słownik i obsługa nagłówka. Skrypt strony czeka na to przed swoją inicjalizacją. */
const commonReady = (async () => {
    [dictionaryData, glossaryData] = await Promise.all([loadJson('clauses.json'), loadJson('glossary.json')]);
    const glossaryBtn = document.getElementById('btn-show-glossary');
    if (glossaryBtn) {
        glossaryBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            showGlossary(glossaryBtn);
        });
    }
    updateThemeToggleButtonsWizard(document.documentElement.getAttribute('data-theme') || 'dark');
    setupHeaderScrollHandler();
    if (window.lucide) lucide.createIcons();
})();
commonReady.catch((err) => console.error('Błąd podczas inicjalizacji:', err));
