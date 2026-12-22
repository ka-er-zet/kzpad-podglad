let productDictionary = {};
let summaryTemplates = {};
let wizardSaveBound = false;

/**
 * Zwraca pełną nazwę produktu (Profil - Nazwa)
 */
function getFullProductNameWizard() {
    const resultsArea = document.getElementById('resultsArea');
    const profileName = resultsArea?.getAttribute('data-product-name') || 'Profil nieokreślony';
    const productName = document.getElementById('wizard-product-name')?.value || '';
    
    if (productName && productName !== 'Produkt/Usługa' && productName !== 'Produkt') {
        return `${profileName} - ${productName}`;
    }
    return profileName;
}

/**
 * Inicjalizuje sekcję Hero
 */
function setupHero() {
    const heroNew = document.getElementById('hero-new-audit');
    const heroLoad = document.getElementById('hero-load-audit');
    const setupSection = document.getElementById('setup-section');
    const fileInput = document.getElementById('wizard-file-input');

    if (heroNew) {
        heroNew.addEventListener('click', async (e) => {
            e.preventDefault();
            // Bieżąca ocena zostaje jako kopia robocza (session.js); pytamy tylko, gdy autozapis nie działa
            if (window.Session && !(await Session.startNew())) return;
            // Pokaż sekcję pod hero
            setupSection.classList.remove('hidden');
            
            // Wyczyść pola formularza dla nowego arkusza
            const productNameInput = document.getElementById('wizard-product-name');
            const productDescInput = document.getElementById('wizard-product-desc');
            const auditorInput = document.getElementById('wizard-auditor-name');
            if (productNameInput) productNameInput.value = '';
            if (productDescInput) productDescInput.value = '';
            if (auditorInput) auditorInput.value = '';
            
            // Wyczyść zaznaczenie radio buttonów dla produktów
            const productRadios = document.querySelectorAll('input[name="product_choice"]');
            productRadios.forEach(radio => radio.checked = false);
            
            // Ukryj komunikaty o błędach z poprzedniego formularza
            const productSelectionError = document.getElementById('product-selection-error');
            const productNameError = document.getElementById('product-name-error');
            const productDescError = document.getElementById('product-desc-error');
            const auditorError = document.getElementById('auditor-name-error');
            if (productSelectionError) {
                productSelectionError.classList.add('hidden');
                productSelectionError.style.display = 'none';
            }
            if (productNameError) {
                productNameError.classList.add('hidden');
                productNameError.style.display = 'none';
            }
            if (productDescError) {
                productDescError.classList.add('hidden');
                productDescError.style.display = 'none';
            }
            if (auditorError) {
                auditorError.classList.add('hidden');
                auditorError.style.display = 'none';
            }
            
            // Ukryj poprzednie wyniki
            const resultsArea = document.getElementById('resultsArea');
            if (resultsArea) {
                resultsArea.classList.add('hidden');
                // Nie czyścimy innerHTML bo to usuwa elementy child w DOM
            }
            
            // Przewiń do sekcji pod hero
            setTimeout(() => {
                const header = document.querySelector('.app-header');
                const headerOffset = header ? header.getBoundingClientRect().height : 0;
                const top = setupSection.getBoundingClientRect().top + window.pageYOffset - headerOffset - 20;
                window.scrollTo({ top, behavior: 'smooth' });

                // Przenieś fokus na główny tytuł arkusza
                const setupTitle = document.getElementById('setup-title');
                if (setupTitle) setupTitle.focus({ preventScroll: true });
                
                // Aktualizuj tytuł strony
                setPageTitle('Nowy arkusz oceny');
            }, 100);
        });
    }

    if (heroLoad) {
        heroLoad.addEventListener('click', (e) => {
            e.preventDefault();
            if (fileInput) fileInput.click();
        });
    }

    document.getElementById('hero-browse-requirements')?.addEventListener('click', (e) => { e.preventDefault(); openPage('wymagania.html'); });
    document.getElementById('hero-open-manual')?.addEventListener('click', (e) => { e.preventDefault(); openPage('instrukcja.html'); });
}

/**
 * Logika generowania podsumowania opisowego
 */
function setupSummaryButton() {
    const resultsArea = document.getElementById('resultsArea');
    if (!resultsArea) return;

    // Dodaj dedykowaną sekcję podsumowania na końcu wyników
    let summarySection = document.getElementById('wizard-summary-section');
    if (!summarySection) {
        summarySection = document.createElement('section');
        summarySection.id = 'wizard-summary-section';
        summarySection.className = 'summary-section-container';
        summarySection.innerHTML = `
            <div class="summary-box" style="margin-top: 3rem; padding: 0.5rem; background: transparent;">
                <div id="summary-display-area" style="width: 100%;"></div>
            </div>
        `;
        resultsArea.appendChild(summarySection);
    }

    if (typeof lucide !== 'undefined') lucide.createIcons();
}

function scrollToRequirement(targetId) {
    const element = document.getElementById(targetId);
    if (!element) return;

    // Aktywny filtr w panelu mógł ukryć to wymaganie (albo całą klauzulę) — wtedy nie dałoby się do niego przejść.
    // Wracamy do widoku wszystkich wymagań i mówimy o tym użytkownikowi.
    if (element.closest('.np-filtered-out')) {
        const sel = document.getElementById('np-filter');
        if (sel && sel.value !== 'all') {
            sel.value = 'all';
            sel.dispatchEvent(new Event('change', { bubbles: true }));
            const live = document.getElementById('generation-announcement');
            if (live) { live.textContent = ''; requestAnimationFrame(() => { live.textContent = 'Filtr wymagań wyłączony, aby pokazać wybrane wymaganie.'; }); }
        }
    }
    
    const header = document.querySelector('.app-header');
    const headerOffset = header ? header.getBoundingClientRect().height : 0;
    const top = element.getBoundingClientRect().top + window.pageYOffset - headerOffset - 16;
    
    // Skok natychmiastowy — bez animacji (lepsza dla wrażliwości na ruch i czytników ekranu)
    window.scrollTo({ top, behavior: 'instant' });
    element.focus({ preventScroll: true });

    // Ogłoś nawigację technologiom wspomagającym przez live region
    const label = element.getAttribute('aria-label') || '';
    const announcement = document.getElementById('generation-announcement');
    if (announcement && label) {
        announcement.textContent = '';
        requestAnimationFrame(() => { announcement.textContent = `Przejście do: ${label}`; });
    }

    const originalBg = element.style.backgroundColor;
    element.style.backgroundColor = 'var(--primary-focus)';
    element.style.transition = 'background-color 0.3s';
    
    setTimeout(() => {
        element.style.backgroundColor = originalBg;
        // Wyczyść transition po zakończeniu animacji
        setTimeout(() => { element.style.transition = ''; }, 300);
    }, 2000);
}

// --- Ocena wymagania a ocena proponowana na podstawie testów (uwagi PFRON 3 i 9) ---

const REQUIREMENT_STATUS_LABELS = {
    'compliant': 'Spełnione',
    'non-compliant': 'Niespełnione',
    'not-applicable': 'Nie dotyczy'
};

// Powody wyboru „Nie dotyczy” (uwaga PFRON 10: podpowiedzi zamiast nowej odpowiedzi). Zapisywane jako dana w pliku JSON,
// więc podsumowanie niczego nie zgaduje z treści komentarza. group: na — nie dotyczy produktu; scope — poza zakresem oceny;
// unchecked — w praktyce niesprawdzone (liczy się jak brak oceny: wynik „ocena częściowa”); other — własny opis.
const NA_REASONS = [
    { id: 'not-applicable', group: 'na', label: 'Wymaganie nie ma zastosowania do ocenianego produktu lub usługi.' },
    { id: 'no-functionality', group: 'na', label: 'Funkcjonalność objęta wymaganiem nie występuje w produkcie lub usłudze.' },
    { id: 'out-of-scope', group: 'scope', label: 'Wymaganie nie było objęte zakresem oceny.' },
    { id: 'not-verifiable', group: 'unchecked', label: 'Nie było możliwe zweryfikowanie spełnienia wymagania.' },
    { id: 'more-info-needed', group: 'unchecked', label: 'Do oceny wymagania niezbędne były dodatkowe informacje lub materiały.' },
    { id: 'unavailable', group: 'unchecked', label: 'Funkcjonalność objęta wymaganiem nie była dostępna podczas oceny.' },
    { id: 'planned-later', group: 'unchecked', label: 'Weryfikacja wymagania została zaplanowana na późniejszy termin.' },
    { id: 'other', group: 'other', label: 'Inny powód' }
];

/** Powód „Nie dotyczy” wybrany w wierszu: {id, group, text, label} albo null (brak wyboru lub nieopisany „inny”). */
function getNaReason(row) {
    const safeArticleId = getRowSafeArticleId(row);
    const checked = row.querySelector(`input[type="radio"][name="na-reason-${safeArticleId}"]:checked`);
    if (!checked) return null;
    const def = NA_REASONS.find(r => r.id === checked.value);
    if (!def) return null;
    const text = (row.querySelector(`input[name="na-reason-text-${safeArticleId}"]`)?.value || '').trim();
    if (def.id === 'other') {
        if (!text) return null;
        return { id: def.id, group: def.group, text, label: `Inny powód: ${text}` };
    }
    return { id: def.id, group: def.group, text: '', label: def.label.replace(/\.$/, '') };
}

// Ikona i układ jak w komunikatach błędów formularza (index.html: #product-name-error): alert-circle 24 px
const DISCREPANCY_ICON = '<svg class="assessment-discrepancy-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 24px; height: 24px; flex-shrink: 0; margin-right: 0.5rem;"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>';

function getRowSafeArticleId(row) {
    const article = row.querySelector('.requirement-id span[aria-hidden="true"]')?.textContent?.trim() || '';
    return article.replace(/[^a-z0-9]/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
}

/**
 * Ocena wymagania proponowana na podstawie ocenionych testów:
 * niespełniony test → Niespełnione; wszystkie ocenione „Nie dotyczy” → Nie dotyczy; w pozostałych → Spełnione.
 * @returns {null|{value:string,label:string,evaluated:number,total:number,failed:number,passed:number,na:number}}
 *          null, gdy żaden test nie jest oceniony (brak propozycji).
 */
function getProposedRequirementStatus(row) {
    const testCards = Array.from(row.querySelectorAll('.checklist-test-item[data-test-id]'));
    const evaluated = testCards.filter(card => card.querySelector('input[type="radio"]:checked'));
    if (evaluated.length === 0) return null;

    const failed = evaluated.filter(card => card.querySelector('input[value="fail"]:checked')).length;
    const passed = evaluated.filter(card => card.querySelector('input[value="pass"]:checked')).length;
    const na     = evaluated.filter(card => card.querySelector('input[value="na"]:checked')).length;

    let value;
    if (failed > 0) value = 'non-compliant';
    else if (na === evaluated.length) value = 'not-applicable';
    else value = 'compliant';

    return { value, label: REQUIREMENT_STATUS_LABELS[value], evaluated: evaluated.length, total: testCards.length, failed, passed, na };
}

/**
 * Stan oceny wymagania: wybrana ocena, propozycja z testów, rozbieżność i uzasadnienie.
 */
function getRequirementAssessmentState(row) {
    const safeArticleId = getRowSafeArticleId(row);
    const selectedEl = row.querySelector(`input[type="radio"][name="status-${safeArticleId}"]:checked`);
    const selected = selectedEl ? selectedEl.value : null;
    const proposal = getProposedRequirementStatus(row);
    const commentEl = row.querySelector(`textarea[name="comment-${safeArticleId}"]`);
    const comment = commentEl ? commentEl.value : '';
    const discrepancy = !!(proposal && selected && selected !== proposal.value);
    const naReason = selected === 'not-applicable' ? getNaReason(row) : null;
    return {
        naReason,
        naReasonMissing: selected === 'not-applicable' && !naReason,
        safeArticleId,
        selected,
        selectedLabel: selected ? REQUIREMENT_STATUS_LABELS[selected] : null,
        proposal,
        commentEl,
        discrepancy,
        justified: comment.trim() !== ''
    };
}

/** Tekst komunikatu o rozbieżności; w stanie błędu (brak uzasadnienia) końcówka opisuje błąd. */
function getDiscrepancyText(state, invalid = false) {
    const end = invalid ? 'Brak uzasadnienia — uzupełnij komentarz.' : 'Uzasadnij ją w komentarzu.';
    // Stan błędu oznaczony jak w pozostałych komunikatach formularza: „Błąd: …”
    return `${invalid ? 'Błąd: w' : 'W'}ybrana ocena (${state.selectedLabel}) jest inna niż proponowana na podstawie testów (${state.proposal.label}). ${end}`;
}

function setDiscrepancyText(row, state) {
    const textEl = row.querySelector('.assessment-discrepancy-text');
    if (!textEl) return;
    const hint = row.querySelector('.assessment-hint');
    const box = textEl.closest('.assessment-discrepancy');
    const invalid = !!(state.commentEl && state.commentEl.getAttribute('aria-invalid') === 'true');
    const showError = !!state.discrepancy && invalid;
    const showHint = !!state.discrepancy && !invalid;

    // Błąd (brak uzasadnienia): ramka pod polem, jak komunikaty błędów formularza
    textEl.textContent = showError ? getDiscrepancyText(state, true) : '';
    if (box) box.hidden = !showError;
    // Podpowiedź o potrzebie uzupełnienia komentarza: pod wybranym przyciskiem oceny (tam, gdzie zapadła decyzja),
    // znika, gdy pokazuje się błąd
    if (hint) {
        hint.textContent = showHint ? getDiscrepancyText(state, false) : '';
        hint.hidden = !showHint;
        // Podpowiedź stoi bezpośrednio pod wybranym przyciskiem oceny
        const chosen = row.querySelector('input[type="radio"][name^="status-"]:checked');
        const chosenLabel = chosen && chosen.closest('label');
        if (showHint && chosenLabel && chosenLabel.nextElementSibling !== hint) chosenLabel.after(hint);
    }
    // Opis pola dla czytników: podpowiedź albo błąd, zależnie od tego, co jest widoczne
    if (state.commentEl && state.discrepancy) {
        const target = showError ? box : hint;
        if (target && target.id) state.commentEl.setAttribute('aria-describedby', target.id);
    }
}

/** Pokazuje albo zdejmuje błąd „brak powodu” przy wyborze „Nie dotyczy” (jak błąd uzasadnienia: po próbie podsumowania). */
function setNaReasonError(row, on) {
    const fs = row.querySelector('.na-reason');
    const err = row.querySelector('.na-reason-error');
    if (!fs || !err) return;
    if (on) {
        const other = row.querySelector('input[name^="na-reason-"][value="other"]:checked');
        err.innerHTML = `${DISCREPANCY_ICON}<span>Błąd: ${other ? 'Opisz inny powód.' : 'Wybierz powód oceny „Nie dotyczy”.'}</span>`;
        err.hidden = false;
        fs.setAttribute('aria-invalid', 'true');
    } else {
        err.hidden = true;
        err.textContent = '';
        fs.removeAttribute('aria-invalid');
    }
}

function validateNaReason(row) {
    const state = getRequirementAssessmentState(row);
    setNaReasonError(row, state.naReasonMissing);
    return state;
}

function announceAssessment(text) {
    const announcement = document.getElementById('generation-announcement');
    if (!announcement || !text) return;
    announcement.textContent = '';
    requestAnimationFrame(() => { announcement.textContent = text; });
}

/**
 * Oznacza pole komentarza jako błędne, gdy jest rozbieżność bez uzasadnienia
 * (wywoływane po opuszczeniu pola i przy generowaniu podsumowania).
 */
function validateRequirementJustification(row) {
    const state = getRequirementAssessmentState(row);
    if (!state.commentEl) return state;
    const invalid = state.discrepancy && !state.justified;
    if (invalid) state.commentEl.setAttribute('aria-invalid', 'true');
    else state.commentEl.removeAttribute('aria-invalid');
    setDiscrepancyText(row, state);
    return state;
}

/**
 * Odświeża blok propozycji, badge oceny, komunikat o rozbieżności i pole komentarza wymagania.
 * @param {HTMLElement} row - .requirement-row
 * @param {{announce?: boolean}} [opts] - announce: ogłoś zmianę rozbieżności czytnikom ekranu (tylko po działaniu użytkownika)
 */
function updateRequirementAssessmentUI(row, opts = {}) {
    updateTestGroups(row);
    const state = getRequirementAssessmentState(row);
    const { safeArticleId, proposal } = state;

    // 1. Propozycja z testów
    const summaryDiv = row.querySelector('.test-summary-assessment');
    if (summaryDiv) {
        if (!proposal) {
            summaryDiv.innerHTML = '';
        } else {
            const pluralTest = n => n === 1 ? 'test' : (n >= 2 && n <= 4) ? 'testy' : 'testów';
            const parts = [];
            if (proposal.failed > 0) parts.push(`${proposal.failed} ${pluralTest(proposal.failed)} niespełnione`);
            if (proposal.passed > 0) parts.push(`${proposal.passed} ${pluralTest(proposal.passed)} spełnione`);
            if (proposal.na     > 0) parts.push(`${proposal.na} ${pluralTest(proposal.na)} wykluczone`);
            summaryDiv.innerHTML =
                `<p>Proponowana ocena wymagania: <strong>${proposal.label}</strong></p>` +
                `<p>Sprawdzono ${proposal.evaluated} z ${proposal.total} ${pluralTest(proposal.total)}: ${parts.join(', ')}.</p>`;
        }
    }

    // 2. Badge wybranej oceny (tylko wizualny — stan odczytują czytniki z przycisków oceny)
    const badge = row.querySelector('.requirement-status-badge');
    if (badge) {
        badge.dataset.status = state.selected || 'none';
        badge.textContent = state.selectedLabel || 'Brak oceny';
    }

    // 3. Rozbieżność z propozycją
    const box = row.querySelector('.assessment-discrepancy');
    const wasDiscrepancy = box ? box.dataset.discrepancy === 'true' : false;
    if (box) box.dataset.discrepancy = state.discrepancy ? 'true' : 'false';

    // 3b. Powód „Nie dotyczy”: lista widoczna tylko przy tej ocenie; pole „inny powód” tylko przy wyborze „Inny powód”
    const naFs = row.querySelector('.na-reason');
    if (naFs) {
        const wasHidden = naFs.hidden;
        naFs.hidden = state.selected !== 'not-applicable';
        const otherChecked = !!row.querySelector(`input[name="na-reason-${safeArticleId}"][value="other"]:checked`);
        const otherBox = naFs.querySelector('.na-reason-other');
        if (otherBox) otherBox.hidden = !otherChecked;
        if (!state.naReasonMissing) setNaReasonError(row, false);
        if (opts.announce && wasHidden && !naFs.hidden) announceAssessment('Wybierz powód oceny „Nie dotyczy”.');
    }

    // 4. Pole komentarza: przy rozbieżności — uzasadnienie wymagane
    const commentEl = state.commentEl;
    const labelText = row.querySelector(`label[for="comment-${safeArticleId}"] .comment-label-text`);
    if (commentEl) {
        if (state.discrepancy) {
            commentEl.setAttribute('aria-required', 'true');
            if (labelText) labelText.textContent = 'Komentarz — uzasadnienie oceny (wymagane)';
            // Błąd znika, gdy pole uzupełniono; nowy błąd pokazujemy dopiero po opuszczeniu pola / przy podsumowaniu
            if (state.justified) commentEl.removeAttribute('aria-invalid');
        } else {
            commentEl.removeAttribute('aria-required');
            commentEl.removeAttribute('aria-describedby');
            commentEl.removeAttribute('aria-invalid');
            if (labelText) labelText.textContent = 'Komentarz';
        }
    }
    setDiscrepancyText(row, state);

    if (opts.announce) {
        if (state.discrepancy && !wasDiscrepancy) announceAssessment(getDiscrepancyText(state));
        else if (!state.discrepancy && wasDiscrepancy) announceAssessment('Wybrana ocena jest zgodna z proponowaną.');
    }
    return state;
}

// Zgodność wsteczna — dawna nazwa

/** Lista wymagań, których ocena różni się od proponowanej (z podanych wierszy). */
function getAssessmentDiscrepancies(activeRows) {
    const out = [];
    activeRows.forEach(row => {
        const state = getRequirementAssessmentState(row);
        if (!state.discrepancy) return;
        const article = row.querySelector('.requirement-id span[aria-hidden="true"]')?.textContent?.trim() || '';
        const requirementText = row.querySelector('.requirement-text')?.textContent?.trim() || '';
        out.push({
            label: `${article} - ${requirementText}`,
            article,
            targetId: row.id,
            selected: state.selectedLabel,
            proposed: state.proposal.label,
            justified: state.justified
        });
    });
    return out;
}

function getAssessmentSummaryData() {
    const rows = Array.from(document.querySelectorAll('.requirement-row'));
    
    // Sprawdź czy Art. 19 jest włączony
    const art19Switch = document.querySelector('input[role="switch"]');
    const isArt19Enabled = art19Switch ? art19Switch.checked : false;
    
    // Filtruj wiersze
    const activeRows = rows.filter(row => {
        const isInArt19Container = row.closest('[data-art19-container="true"]');
        if (isInArt19Container) {
            return isArt19Enabled;
        }
        return true;
    });
    
    let passedCount = 0;
    let failedCount = 0;
    let inapplicableCount = 0;
    let untestedCount = 0;
    const totalCount = activeRows.length;
    
    const failures = [];
    const passed = [];
    const untested = [];
    const inapplicable = [];
    const incompleteAssessments = []; // klauzule z ocenionymi testami ale bez oceny klauzuli
    const missingNaReasons = [];      // klauzule z oceną „Nie dotyczy” bez wybranego powodu

    activeRows.forEach((row, index) => {
        // Dodaj unikalne ID do każdego wiersza dla nawigacji, jeśli jeszcze nie ma
        if (!row.id) row.id = `req-row-${index}`;
        
        const article = row.querySelector('.requirement-id span[aria-hidden="true"]')?.textContent?.trim() || '';
        const requirementText = row.querySelector('.requirement-text')?.textContent?.trim() || '';
        const safeArticleId = article.replace(/[^a-z0-9]/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
        const comment = row.querySelector(`textarea[name="comment-${safeArticleId}"]`)?.value || '';
        const fullLabel = `${article} - ${requirementText}`;
        
        // Zbierz testy jednostkowe: wszystkie ocenione ORAZ te które mają komentarz
        const allTests = Array.from(row.querySelectorAll('.checklist-test-item[data-test-id]')).map(card => {
            const summary = card.querySelector('.checklist-test-summary');
            const testComment = card.querySelector('textarea')?.value || '';
            const checkedRadio = card.querySelector('input[type="radio"]:checked');
            const status = checkedRadio ? checkedRadio.value : null; // 'pass', 'fail', 'na' lub null
            
            // Zwróć test jeśli jest oceniony LUB ma komentarz
            if (status || testComment) {
                return { 
                    title: summary ? summary.textContent.trim() : '', 
                    comment: testComment,
                    status: status || 'na'
                };
            }
            return null;
        }).filter(t => t !== null);

        // Wyznacz kategorię na podstawie numeru artykułu z tekstu ("Art. 7 ust. ..." lub "Art 22 pkt ...")
        const artMatch = article.match(/Art\.?\s*(\d+)/);
        const artNum = artMatch ? parseInt(artMatch[1], 10) : 0;
        let itemCategory = '';
        // Art. 22 (usługi wsparcia) jest obowiązkiem podmiotu gospodarczego, nie wymaganiem dostępności:
        // art. 43 ustawy wymienia go wśród obowiązków podlegających kontroli (art. 22, 23, 24, …).
        if (artNum >= 7 && artNum <= 19) itemCategory = 'accessibility_requirements';
        else if ([22, 23, 24, 26, 32, 33].includes(artNum)) itemCategory = 'service_provider_obligations';

        // Obiekt pomocniczy dla linku i danych
        const itemData = { 
            label: fullLabel, 
            article: article,
            category: itemCategory,
            requirement: requirementText,
            comment: comment,
            failedTests: allTests,
            targetId: row.id,
            naReasonText: ''
        };
        
        const selectedRadio = row.querySelector(`input[type="radio"][name="status-${safeArticleId}"]:checked`);

        // Sprawdź czy wiersz ma ocenione testy jednostkowe ale brak oceny klauzuli
        const hasEvaluatedTests = row.querySelector(
            '.checklist-test-item input[type="radio"]:checked'
        ) !== null;
        if (!selectedRadio && hasEvaluatedTests) {
            incompleteAssessments.push({ label: fullLabel, article, targetId: row.id });
        }

        if (!selectedRadio) {
            untestedCount++;
            untested.push(itemData);
        } else {
            const val = selectedRadio.value;
            if (val === 'compliant') {
                passedCount++;
                passed.push(itemData);
            } else if (val === 'non-compliant') {
                failedCount++;
                failures.push(itemData);
            } else {
                const reason = getNaReason(row);
                itemData.naReasonText = reason ? reason.label : 'nie podano';
                if (!reason) missingNaReasons.push({ label: fullLabel, article, targetId: row.id });
                if (reason && reason.group === 'unchecked') {
                    // „Nie dotyczy” z powodem „niesprawdzone” to w praktyce brak oceny: nie może dać „oceny pełnej”
                    untestedCount++;
                    untested.push(itemData);
                } else {
                    inapplicableCount++;
                    inapplicable.push(itemData);
                }
            }
        }
    });

    // Ustal templateKey
    let templateKey = '';
    if (untestedCount === totalCount && totalCount > 0) {
        templateKey = 'no_assessment';
    } else if (totalCount === 0) {
        templateKey = 'no_assessment';
    } else if (passedCount === 0 && failedCount === 0 && inapplicableCount > 0) {
        templateKey = (untestedCount > 0) ? 'all_inapplicable_partial' : 'all_inapplicable';
    } else {
        const isFullAudit = (untestedCount === 0);
        if (isFullAudit) {
            templateKey = failedCount > 0 ? 'non_compliance_full' : 'full_compliance';
        } else {
            templateKey = failedCount > 0 ? 'partial_compliance_failed' : 'partial_compliance_passed';
        }
    }

    // Oceny inne niż proponowane na podstawie testów (uwaga 9)
    const discrepancies = getAssessmentDiscrepancies(activeRows);

    return {
        passed, failures, untested, inapplicable, incompleteAssessments, missingNaReasons, discrepancies,
        passedCount, failedCount, untestedCount, inapplicableCount, totalCount,
        templateKey, isArt19Enabled
    };
}

function generateDescriptiveSummary(isInitial = false, userInitiated = false) {
    const resultsArea = document.getElementById('resultsArea');
    const displayArea = document.getElementById('summary-display-area');
    
    if (!displayArea) return;

    // Jeśli to inicjalizacja, pokaż tylko pustą kartę z przyciskiem
    if (isInitial) {
        let emptyHtml = `
            <article class="summary-result-card">
                <header class="summary-header initial">
                    <h2>Podsumowanie oceny</h2>
                    <button id="btn-generate-summary" class="primary" onclick="generateDescriptiveSummary(false, true)">
                        <i data-lucide="file-text" aria-hidden="true"></i> Generuj podsumowanie
                    </button>
                </header>
            </article>
        `;
        displayArea.innerHTML = emptyHtml;
        if (typeof lucide !== 'undefined') lucide.createIcons();
        return;
    }

    const fullProductName = getFullProductNameWizard();
    // Przy generowaniu podsumowania pokaż błąd w polach z rozbieżnością bez uzasadnienia (uwaga 9)
    document.querySelectorAll('.requirement-row').forEach(row => { validateRequirementJustification(row); validateNaReason(row); });
    const summaryData = getAssessmentSummaryData();
    const { failures, passed, untested, inapplicable, incompleteAssessments, missingNaReasons, discrepancies, templateKey, untestedCount } = summaryData;

    const config = summaryTemplates.compliance_summaries[templateKey];
    const currentDate = new Date().toLocaleDateString('pl-PL');

    // Kolorystyka zależy od wyniku
    const inapplicableOnlyTemplate = templateKey === 'all_inapplicable' || templateKey === 'all_inapplicable_partial';
    const summaryState = (templateKey === 'no_assessment' || inapplicableOnlyTemplate) ? 'warning' : (summaryData.failedCount > 0 ? 'fail' : 'pass');

    // Dodaj informację o ocenie częściowej do statusu
    let displayStatus = config.status;
    if (templateKey !== 'no_assessment') {
        if (untestedCount > 0) {
            displayStatus += ' (ocena częściowa)';
        } else {
            displayStatus += ' (ocena pełna)';
        }
    }

    let html = `
        <article class="summary-result-card" data-state="${summaryState}">
            <header class="summary-header">
                <h2>Podsumowanie oceny</h2>
                <button id="btn-generate-summary" class="primary" onclick="generateDescriptiveSummary(false, true)">
                    <i data-lucide="refresh-cw" aria-hidden="true"></i> Aktualizuj podsumowanie
                </button>
            </header>

            <div class="summary-content-area">
                <h3 class="summary-status-title">
                    STATUS: ${displayStatus}
                </h3>
                
                <div class="summary-meta">
                    <div><strong>Data oceny:</strong> ${currentDate}</div>
                </div>

                ${incompleteAssessments.length > 0 ? `
                <div class="summary-incomplete-warning" role="alert">
                    <strong>Uwaga: brakująca ocena klauzuli</strong>
                    <p>Poniższe klauzule mają ocenione testy jednostkowe, ale nie wybrano dla nich oceny ogólnej. Uzupełnij ocenę, aby podsumowanie było kompletne.</p>
                    <ul>
                        ${incompleteAssessments.map(it => `
                        <li>
                            <a href="#${it.targetId}" onclick="event.preventDefault(); scrollToRequirement('${it.targetId}');">${W.escapeHtml(it.label)}</a>
                        </li>`).join('')}
                    </ul>
                </div>
                ` : ''}

                ${missingNaReasons.length > 0 ? `
                <div class="summary-incomplete-warning" role="alert">
                    <strong>Uwaga: brak powodu przy ocenie „Nie dotyczy”</strong>
                    <p>Dla poniższych klauzul wybrano „Nie dotyczy”, ale nie podano powodu. Uzupełnij powód, aby podsumowanie było kompletne.</p>
                    <ul>
                        ${missingNaReasons.map(it => `
                        <li>
                            <a href="#${it.targetId}" onclick="event.preventDefault(); scrollToRequirement('${it.targetId}');">${W.escapeHtml(it.label)}</a>
                        </li>`).join('')}
                    </ul>
                </div>
                ` : ''}


                <div class="summary-body">
                    ${(() => {
                        // Nazwa produktu pochodzi od użytkownika: wstawiamy ją dopiero po przetworzeniu
                        // markdownu i zawsze jako tekst (bez interpretowania znaczników HTML/markdown).
                        const PRODUCT_TOKEN = '@@PRODUCT_NAME@@';
                        let text = config.description.replace('{productName}', () => `**${PRODUCT_TOKEN}**`);
                        if (W.parseMarkdown) text = W.parseMarkdown(text);
                        return text.split(PRODUCT_TOKEN).join(W.escapeHtml(fullProductName));
                    })()}
                </div>
    `;

    // Sekcje zawartości

    if (config.meta) {
        html += `
            <div class="summary-meta" style="margin-top: 1.5rem; padding: 1rem; border: 1px dashed var(--muted-color); border-radius: 8px;">
                <div><strong>${config.meta.date_label}:</strong> ${currentDate}</div>
                <div><strong>${config.meta.scope_label}:</strong> ${config.meta.scope_value}</div>
            </div>
        `;
    }

    if (templateKey !== 'no_assessment') {
        const sections = config.sections || {};
        html += '<div class="summary-sections">';
        
        // Funkcja pomocnicza do budowania listy z linkami
        const discrepancyByTarget = new Map(discrepancies.map(d => [d.targetId, d]));
        const renderLinkList = (items, showFailedTests = false) => {
            return `<ul class="summary-link-list">${items.map(item => `
                <li>
                    <div class="summary-item-content">
                        <a href="#${item.targetId}" 
                           class="summary-anchor"
                           onclick="event.preventDefault(); scrollToRequirement('${item.targetId}');">
                            ${W.escapeHtml(item.label)}
                        </a>
                        ${(() => {
                            const d = discrepancyByTarget.get(item.targetId);
                            return d ? `<p class="summary-item-comment">Ocena inna niż proponowana na podstawie testów (proponowana: ${d.proposed})${d.justified ? '' : ' — <strong>brak uzasadnienia</strong>'}.</p>` : '';
                        })()}
                        ${item.naReasonText ? `<p class="summary-item-comment">Zaznaczono „Nie dotyczy”, powód: ${W.escapeHtml(item.naReasonText)}.</p>` : ''}
                        ${item.comment ? `<p class="summary-item-comment">Komentarz: ${W.escapeHtml(item.comment)}</p>` : ''}
                        ${showFailedTests && item.failedTests && item.failedTests.length > 0 ? `
                        ${(() => {
                            const failed = item.failedTests.filter(t => t.status === 'fail');
                            const passed = item.failedTests.filter(t => t.status === 'pass' && t.comment);
                            const na = item.failedTests.filter(t => t.status === 'na');
                            
                            let html = '';
                            if (failed.length > 0) {
                                html += `<p class="summary-failed-tests-label">Niespełnione testy jednostkowe:</p>
                                <ul class="summary-failed-tests">
                                    ${failed.map(t => `<li><strong>${W.escapeHtml(t.title)}</strong>${t.comment ? ` — ${W.escapeHtml(t.comment)}` : ''}</li>`).join('')}
                                </ul>`;
                            }
                            if (passed.length > 0) {
                                html += `<p class="summary-failed-tests-label">Spełnione testy jednostkowe (z komentarzem):</p>
                                <ul class="summary-failed-tests">
                                    ${passed.map(t => `<li><strong>${W.escapeHtml(t.title)}</strong>${t.comment ? ` — ${W.escapeHtml(t.comment)}` : ''}</li>`).join('')}
                                </ul>`;
                            }
                            if (na.length > 0) {
                                html += `<p class="summary-failed-tests-label">Wykluczone testy jednostkowe (z opisem przyczyny):</p>
                                <ul class="summary-failed-tests">
                                    ${na.map(t => `<li><strong>${W.escapeHtml(t.title)}</strong>${t.comment ? ` — ${W.escapeHtml(t.comment)}` : ''}</li>`).join('')}
                                </ul>`;
                            }
                            return html;
                        })()}` : ''}
                    </div>
                </li>`).join('')}</ul>`;
        };

        // Podział na dwie kategorie artykułów
        const filterByCat = (list, cat) => list.filter(item => item.category === cat);

        const renderCategorySection = (catTitle, catItems) => {
            const { failures: cF, passed: cP, inapplicable: cN, untested: cU } = catItems;
            if (cF.length + cP.length + cN.length + cU.length === 0) return '';
            let catHtml = `<h3 class="summary-category-header">${catTitle}</h3>`;
            if (cF.length > 0) {
                catHtml += `<h4>${sections.failures_label || 'Wykryte niezgodności:'}</h4>${renderLinkList(cF, true)}`;
            }
            if (cP.length > 0) {
                catHtml += `<h4>${sections.passed_label || 'Kryteria ocenione jako spełnione:'}</h4>${renderLinkList(cP, true)}`;
            }
            if (cN.length > 0) {
                catHtml += `<h4>${sections.inapplicable_label || 'Kryteria niemające zastosowania:'}</h4>${renderLinkList(cN, true)}`;
            }
            if (cU.length > 0) {
                catHtml += `<h4>${sections.untested_label || 'Kryteria niepoddane ocenie:'}</h4>${renderLinkList(cU, true)}`;
            }
            return catHtml;
        };

        html += renderCategorySection('Wymagania dostępności (Art. 7–19)', {
            failures: filterByCat(failures, 'accessibility_requirements'),
            passed: filterByCat(passed, 'accessibility_requirements'),
            inapplicable: filterByCat(inapplicable, 'accessibility_requirements'),
            untested: filterByCat(untested, 'accessibility_requirements')
        });
        html += renderCategorySection('Obowiązki informacyjne (Art. 22, 23, 24, 26, 32, 33)', {
            failures: filterByCat(failures, 'service_provider_obligations'),
            passed: filterByCat(passed, 'service_provider_obligations'),
            inapplicable: filterByCat(inapplicable, 'service_provider_obligations'),
            untested: filterByCat(untested, 'service_provider_obligations')
        });

        // Uwaga / Wnioski
        if (sections.note_label) {
            html += `<p style="margin-top:1rem;"><strong>${sections.note_label}</strong> ${sections.note_value}</p>`;
        }

        if (sections.conclusions_label) {
            html += `<h3>${sections.conclusions_label}</h3><p>${sections.conclusions_value}</p>`;
        }

        // Podstawa prawna na końcu podsumowania
        if (summaryTemplates && summaryTemplates.legal_basis) {
            html += `
                <p class="summary-legal-basis" style="margin-top: 2rem; padding-top: 1rem; border-top: 1px solid var(--muted-border-color); text-align: center;">
                    ${summaryTemplates.legal_basis}
                </p>
            `;
        }

        html += '</div>';
    }

    if (templateKey !== 'no_assessment') {
        html += `
            <footer style="margin-top: 2rem; display: flex; flex-wrap: wrap; gap: 1rem;">
                <button class="outline" onclick="downloadWizardSpreadsheet(true)">
                    <i data-lucide="file-spreadsheet" aria-hidden="true"></i> Pobierz podsumowanie w formacie Excel
                </button>
                <button class="outline" onclick="downloadSummaryODT()">
                    <i data-lucide="file-text" aria-hidden="true"></i> Pobierz podsumowanie w formacie ODT
                </button>
                <button class="outline" onclick="downloadWizardAssessment()">
                    <i data-lucide="save" aria-hidden="true"></i> Zapisz stan oceny w formacie JSON
                </button>
            </footer>
        `;
    }

    html += `</article>`;

    displayArea.innerHTML = html;

    // Po kliknięciu „Generuj/Aktualizuj podsumowanie” przechodzimy do pierwszego pola z błędem
    // (brak uzasadnienia oceny), zamiast do podsumowania — jak przy błędach formularza startowego.
    // (brak uzasadnienia oceny albo brak powodu „Nie dotyczy”), w kolejności na stronie
    const invalidFields = userInitiated
        ? Array.from(document.querySelectorAll('.requirement-row textarea[aria-invalid="true"], .requirement-row fieldset.na-reason[aria-invalid="true"]'))
            .filter(el => !el.closest('.hidden, [hidden]'))
        : [];
    if (invalidFields.length > 0) {
        const first = invalidFields[0];
        for (let d = first.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true;
        scrollToRequirement(first.id);
    } else {
        // Skok natychmiastowy, jak przy przejściach z panelu i z linków w podsumowaniu
        displayArea.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
    
    // Ogłoś dla czytników ekranu
    const announcement = document.getElementById('generation-announcement');
    if (announcement) {
        announcement.textContent = `Wygenerowano podsumowanie oceny. Status: ${displayStatus}` +
            (invalidFields.length > 0
                ? `. Do uzupełnienia: ${invalidFields.length}. Przejście do pierwszego z nich.`
                : '');
        // Wyczyść ogłoszenie po chwili, by można było wyzwolić je ponownie
        setTimeout(() => { if (announcement.textContent.includes('podsumowanie')) announcement.textContent = ""; }, 1000);
    }

    if (typeof lucide !== 'undefined') lucide.createIcons();
}

/**
 * Pomocnicza funkcja do usuwania polskich znaków i znaków specjalnych z nazw plików
 */
function slugifyWizard(text) {
    if (!text) return '';
    const mapping = {
        'ą': 'a', 'ć': 'c', 'ę': 'e', 'ł': 'l', 'ń': 'n', 'ó': 'o', 'ś': 's', 'ź': 'z', 'ż': 'z',
        'Ą': 'A', 'Ć': 'C', 'Ę': 'E', 'Ł': 'L', 'Ń': 'N', 'Ó': 'O', 'Ś': 'S', 'Ź': 'Z', 'Ż': 'Z'
    };
    let slug = text.toString().split('').map(char => mapping[char] || char).join('')
        .replace(/[^a-z0-9]/gi, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '')
        .toLowerCase();
    
    // Ogranicz długość slugu do 60 znaków dla kompatybilności z systemami plików
    if (slug.length > 60) {
        slug = slug.substring(0, 60);
    }
    
    return slug;
}

/**
 * Generuje ustandaryzowaną nazwę pliku
 */
function generateWizardFileName(extension) {
    const resultsArea = document.getElementById('resultsArea');
    const profileName = resultsArea?.getAttribute('data-product-name') || 'arkusz';
    const productName = document.getElementById('wizard-product-name')?.value || '';
    const date = new Date().toISOString().split('T')[0];

    const pProfile = slugifyWizard(profileName);
    // Obciąć długą nazwę produktu (max 50 znaków przed slugify) aby uniknąć zbyt długiej nazwy pliku
    let truncatedProductName = productName;
    if (truncatedProductName && truncatedProductName.length > 50) {
        // Spróbuj obciąć na pierwszej przecinku lub nawiasie, jeśli jest
        const commaIdx = truncatedProductName.indexOf(',');
        const parenIdx = truncatedProductName.indexOf('(');
        const cutIdx = commaIdx > 0 && commaIdx < 50 ? commaIdx : (parenIdx > 0 && parenIdx < 50 ? parenIdx : 50);
        truncatedProductName = truncatedProductName.substring(0, cutIdx).trim();
    }
    const pProduct = (truncatedProductName && truncatedProductName !== 'Produkt/Usługa' && truncatedProductName !== 'Produkt') ? slugifyWizard(truncatedProductName) : '';
    
    // Pliki JSON to wersje robocze (arkusz), Excel/ODT to raporty (podsumowanie)
    const prefix = (extension === 'json') ? 'arkusz' : 'podsumowanie';
    let base = `${prefix}_${pProfile}`;
    if (pProduct) base += `_${pProduct}`;
    
    return `${base}_${date}.${extension}`;
}

// Pomocnik do normalizacji ID
function normalizeId(rawId) {
    if (!rawId) return '';
    rawId = rawId.trim();
    if (rawId.startsWith('C.')) return rawId;
    // Mapuj "9.1.1.1" -> "C.9.1.1.1"
    if (/^\d/.test(rawId)) return 'C.' + rawId;
    return rawId;
}

/**
 * Generuje dokument ODT z podsumowaniem (używa JSZip)
 */
async function downloadSummaryODT() {
    if (typeof exportToODT !== 'function') {
        showToast('Funkcja eksportu do ODT nie jest dostępna. Sprawdź, czy załadowano exporter.js.', 'error');
        return;
    }

    const inputProductName = document.getElementById('wizard-product-name')?.value;
    const productName = (inputProductName && inputProductName !== 'Produkt' && inputProductName !== 'Produkt/Usługa') 
        ? inputProductName 
        : 'Nieokreślony';
    const productDesc = document.getElementById('wizard-product-desc')?.value || '';
    const auditor = document.getElementById('wizard-auditor-name')?.value || '';
    
    // Pobierz dane z DOM (aby odzwierciedlić aktualny stan zaznaczeń w Wizardzie)
    const rows = Array.from(document.querySelectorAll('.requirement-row'));
    
    // Obsługa przełącznika Art. 19
    const art19Switch = document.querySelector('input[role="switch"]');
    const isArt19Enabled = art19Switch ? art19Switch.checked : false;
    
    // Filtrowanie (tylko widoczne/aktywne wiersze)
    const activeRows = rows.filter(row => {
        const isInArt19Container = row.closest('[data-art19-container="true"]');
        if (isInArt19Container) return isArt19Enabled;
        return true;
    });

    const tests = [];
    const results = {};
    let passedCount = 0;
    let failedCount = 0;

    activeRows.forEach((row, index) => {
        let rawArticle = row.querySelector('.requirement-id span[aria-hidden="true"]')?.textContent?.trim() || '';
        const title = row.querySelector('.requirement-text')?.textContent?.trim() || '';
        const note = row.querySelector('textarea')?.value || '';
        
        // Upewnij się, że format ID pasuje do oczekiwań getAuditStats/exportToODT
        const id = normalizeId(rawArticle);

        // Dodajemy definicję testu
        tests.push({
            id: id,
            title: title,
            type: 'test'
        });

        // Sprawdzamy stan radio
        const selectedRadio = row.querySelector('input[type="radio"]:checked');
        let status = 'nt'; // domyślnie nietestowany
        if (selectedRadio) {
            const val = selectedRadio.value;
            // Mapuj wartości radio Wizarda na kody statusów wewnętrznych
            if (val === 'compliant') status = 'pass';
            else if (val === 'non-compliant') status = 'fail';
            else if (val === 'not-applicable') status = 'na';
        }

        results[id] = {
            status: status,
            note: note
        };
        
        if (status === 'pass') passedCount++;
        if (status === 'fail') failedCount++;
    });

    // Użyj logiki nazywania pliku z wizarda
    const targetFilename = generateWizardFileName('odt');

    // Konstruujemy obiekt stanu kompatybilny z summary.js/exporter.js
    // Custom Reports: Budujemy "customSections" aby ODT wyglądał identycznie jak Excel (Podsumowanie opisowe)

    const summaryData = getAssessmentSummaryData();
    const stats = window.utils.getAuditStats({ results: results, tests: tests });
    const templateKey = summaryData.templateKey || 'no_assessment';
    
    // Status Display String
    let displayStatus = 'BRAK DANYCH';
    if (templateKey !== 'no_assessment') {
        const config = summaryTemplates.compliance_summaries[templateKey];
        displayStatus = config.status;
        if (summaryData.untestedCount > 0) displayStatus += ' (ocena częściowa)';
        else displayStatus += ' (ocena pełna)';
    }

    // Metadane
    const resultsArea = document.getElementById('resultsArea');
    const selectedProductProfile = resultsArea?.getAttribute('data-product-name') || '';

    const customSections = [];

    // 1. Tytuł
    customSections.push({ type: 'title', level: 1, text: 'PODSUMOWANIE OCENY ZGODNOŚCI Z PAD' });
    customSections.push({ type: 'title', level: 2, text: `STATUS: ${displayStatus.toUpperCase()}` });

    // 2. Metadane (Key-Value)
    customSections.push({ type: 'KV', key: 'Data oceny:', value: new Date().toLocaleDateString('pl-PL') });
    customSections.push({ type: 'KV', key: 'Profil/Kategoria:', value: selectedProductProfile || '(nie podano)' });
    
    // Obsługa wyświetlania nazwy produktu (jeśli "Nieokreślony" to traktujemy jako brak)
    const displayProductName = (productName && productName !== 'Nieokreślony') ? productName : '(nie podano)';
    customSections.push({ type: 'KV', key: 'Przedmiot oceny:', value: displayProductName });
    
    customSections.push({ type: 'KV', key: 'Opis:', value: productDesc || '(nie podano)' });
    customSections.push({ type: 'KV', key: 'Osoba dokonująca oceny:', value: auditor || '(nie podano)' });
    customSections.push({ type: 'separator' });

    // Uwaga o brakujących ocenach
    if (summaryData.incompleteAssessments.length > 0) {
        customSections.push({ type: 'title', level: 3, text: '⚠️ Uwaga: Brakująca ocena klauzuli' });
        customSections.push({ type: 'list', items: summaryData.incompleteAssessments.map(item => ({ label: item.label })) });
    }
    if (summaryData.missingNaReasons.length > 0) {
        customSections.push({ type: 'title', level: 3, text: '⚠️ Uwaga: brak powodu przy ocenie „Nie dotyczy”' });
        customSections.push({ type: 'list', items: summaryData.missingNaReasons.map(item => ({ label: item.label })) });
    }

    // Oceny inne niż proponowane na podstawie testów (uwaga 9)
    const discrepancyById = new Map(summaryData.discrepancies.map(d => [d.targetId, d]));
    const discrepancyFlag = d => d
        ? `Ocena inna niż proponowana na podstawie testów (proponowana: ${d.proposed})${d.justified ? '' : ' — brak uzasadnienia'}.`
        : '';

    // 3. Tekst główny (z szablonu)
    let descText = 'Raport wygenerowany z Konfiguratora.';
    if (templateKey !== 'no_assessment') {
         const config = summaryTemplates.compliance_summaries[templateKey];
         const fullProductName = getFullProductNameWizard();
         descText = config.description.replace(/<[^>]*>/g, '').replace('{productName}', () => fullProductName);
    }
    customSections.push({ type: 'text', text: descText });
    customSections.push({ type: 'separator' });

    // 4. Listy (Niezgodności / Zgodności itp.)
    if (templateKey !== 'no_assessment') {
         const config = summaryTemplates.compliance_summaries[templateKey];
         const sections = config.sections || {};
         
         // Podział na dwie kategorie artykułów
         const naFlag = f => f.naReasonText ? `Zaznaczono „Nie dotyczy”, powód: ${f.naReasonText}.` : '';
         const joinFlags = (...a) => a.filter(Boolean).join(' ');
         const toItems = list => list.map(f => ({ label: f.label, flag: joinFlags(naFlag(f), discrepancyFlag(discrepancyById.get(f.targetId))), note: f.comment, tests: f.failedTests }));
         // Dla spełnionych kryteriów - tylko testy z komentarzem
         const toItemsWithCommentedTests = list => list.map(f => ({ 
             label: f.label, 
             flag: discrepancyFlag(discrepancyById.get(f.targetId)),
             note: f.comment, 
             tests: f.failedTests.filter(t => t.comment) 
         }));
         const fc = cat => summaryData.failures.filter(f => f.category === cat);
         const pc = cat => summaryData.passed.filter(f => f.category === cat);
         const nc = cat => summaryData.inapplicable.filter(f => f.category === cat);
         const uc = cat => summaryData.untested.filter(f => f.category === cat);

         const pushCategorySection = (catTitle, cF, cP, cN, cU) => {
             if (cF.length + cP.length + cN.length + cU.length === 0) return;
             customSections.push({ type: 'title', level: 2, text: catTitle });
             if (cF.length > 0) {
                 customSections.push({ type: 'title', level: 3, text: sections.failures_label || 'Wykryte niezgodności:' });
                 customSections.push({ type: 'list', items: toItems(cF) });
             }
             if (cP.length > 0) {
                 customSections.push({ type: 'title', level: 3, text: sections.passed_label || 'Kryteria ocenione jako spełnione:' });
                 customSections.push({ type: 'list', items: toItemsWithCommentedTests(cP) });
             }
             if (cN.length > 0) {
                 customSections.push({ type: 'title', level: 3, text: sections.inapplicable_label || 'Kryteria niemające zastosowania:' });
                 customSections.push({ type: 'list', items: toItems(cN) });
             }
             if (cU.length > 0) {
                 customSections.push({ type: 'title', level: 3, text: sections.untested_label || 'Kryteria niepoddane ocenie:' });
                 customSections.push({ type: 'list', items: toItems(cU) });
             }
         };

         pushCategorySection(
             'Wymagania dostępności',
             fc('accessibility_requirements'), pc('accessibility_requirements'),
             nc('accessibility_requirements'), uc('accessibility_requirements')
         );
         pushCategorySection(
             'Obowiązki producenta/usługodawcy',
             fc('service_provider_obligations'), pc('service_provider_obligations'),
             nc('service_provider_obligations'), uc('service_provider_obligations')
         );

         // Konkluzje (np. walidator)
         if (sections.conclusions_label) {
             customSections.push({ type: 'title', level: 3, text: sections.conclusions_label });
             customSections.push({ type: 'text', text: sections.conclusions_value });
         }
         
         // Notatka prawna
         if (sections.note_label) {
             customSections.push({ type: 'separator' });
             customSections.push({ type: 'text', text: `${sections.note_label} ${sections.note_value}` });
         }
    }

    // Stopka: Podstawa prawna (Zawsze dodawana dla wszystkich raportów poza no_assessment)
    if (templateKey !== 'no_assessment' && summaryTemplates && summaryTemplates.legal_basis) {
        customSections.push({ type: 'separator' });
        customSections.push({ type: 'text', text: summaryTemplates.legal_basis });
    }

    const state = {
        product: getFullProductNameWizard(),
        productDesc: productDesc,
        auditor: auditor,
        // Ustawiamy flagę, żeby exporter wiedział że ma renderować custom sections zamiast domyślnego układu
        customSections: customSections,
        tests: tests,
        results: results
    };

    console.log('Generowanie raportu ODT (Wizard), stan:', state);
    console.log('Docelowa nazwa pliku:', targetFilename);
    
    try {
        // Nazwa pliku przekazana jako 3. argument do exporter.js (filenameOverride)
        exportToODT(state, null, targetFilename);
    } catch (e) {
        console.error('Błąd generowania ODT:', e);
        showToast('Wystąpił błąd podczas generowania raportu ODT: ' + e.message, 'error');
    }
}

/**
 * Konfiguruje funkcję zapisu w Wizardzie.
 */
let isDownloadingWizard = false;

/**
 * Generuje arkusz Excel z wymaganiami do wypełnienia (ExcelJS)
 */
// blank: pusty arkusz do wypełnienia (bieżąca konfiguracja wymagań, bez ocen, komentarzy i podsumowania)
async function downloadWizardSpreadsheet(includeSummary = false, { blank = false } = {}) {
    if (blank) includeSummary = false;
    // Sprawdź, czy są dane do zapisania. Pobierz aktualne rzędy wymagań
    const requirementRows = document.querySelectorAll('.requirement-row');
    if (requirementRows.length === 0) {
        console.warn('Brak wymagań do eksportu do Excel.');
        showToast('Nie można wyeksportować: brak wygenerowanego arkusza oceny.', 'warning');
        
        // Komunikat dla screen readerów
        let liveRegion = document.getElementById('status-message');
        if (liveRegion) {
            liveRegion.innerText = 'Nie można wyeksportować: brak wygenerowanego arkusza oceny.';
        }
        
        return;
    }

    // Sprawdzenie czy ExcelJS jest dostępny
    if (typeof ExcelJS === 'undefined') {
        console.error('ExcelJS library is not loaded');
        let liveRegion = document.getElementById('status-message') || document.getElementById('a11y-live-region');
        if (!liveRegion) {
            liveRegion = document.createElement('div');
            liveRegion.id = 'status-message';
            liveRegion.className = 'sr-only';
            liveRegion.setAttribute('aria-live', 'polite');
            liveRegion.setAttribute('role', 'status');
            document.body.appendChild(liveRegion);
        }
        liveRegion.innerText = 'Błąd: Biblioteka ExcelJS nie została załadowana. Spróbuj odświeżyć stronę.';
        return;
    }

    const resultsArea = document.getElementById('resultsArea');
    const productName = document.getElementById('wizard-product-name')?.value || '';
    const productDesc = document.getElementById('wizard-product-desc')?.value || '';
    const auditor = document.getElementById('wizard-auditor-name')?.value || '';
    const selectedProductProfile = resultsArea.getAttribute('data-product-name') || '';
    const currentDate = new Date().toISOString().split('T')[0];

    // Utwórz workbook
    const workbook = new ExcelJS.Workbook();
    
    // Ustaw metadane dokumentu (Dostępność)
    const fullProductName = getFullProductNameWizard();
    const meshTitle = (fullProductName && fullProductName !== 'Profil nieokreślony') 
        ? `Raport z oceny zgodności ${fullProductName} - podsumowanie`
        : `Raport z oceny zgodności - podsumowanie`;

    workbook.creator = auditor || 'Narzędzie OZ-PAD';
    workbook.lastModifiedBy = auditor || 'Narzędzie OZ-PAD';
    workbook.created = new Date();
    workbook.modified = new Date();
    workbook.properties.date1904 = true;
    workbook.title = meshTitle;
    workbook.subject = 'Podsumowanie oceny zgodności z Polskim Aktem Dostępności';
    workbook.description = 'Dokument wygenerowany automatycznie przez Narzędzie OZ-PAD';

    // 4. Pobierz dane za pomocą nowej funkcji pomocniczej
    const summaryData = getAssessmentSummaryData();
    const rows = Array.from(document.querySelectorAll('.requirement-row')); // musimy przemapować wszystkie rzędy dla zapisu
    
    // --- ARKUSZ: PODSUMOWANIE (jeśli wybrano - teraz PIERWSZY) ---
    if (includeSummary && summaryData.templateKey !== 'no_assessment') {
        const summarySheet = workbook.addWorksheet('Podsumowanie opisowe');
        summarySheet.columns = [{ width: 120 }];
        
        const config = summaryTemplates.compliance_summaries[summaryData.templateKey];
        const displayDate = new Date().toLocaleDateString('pl-PL');
        
        let displayStatus = config.status;
        if (summaryData.untestedCount > 0) displayStatus += ' (ocena częściowa)';
        else displayStatus += ' (ocena pełna)';

        const addSummaryTitle = (text, size = 14) => {
            const r = summarySheet.addRow([text]);
            r.getCell(1).font = { bold: true, size: size };
            summarySheet.addRow([]); // Pusta linia po nagłówku
        };

        const addSummaryText = (label, value) => {
            const rowValue = value ? `${label} ${value}` : label;
            const r = summarySheet.addRow([rowValue]);
            r.getCell(1).alignment = { wrapText: true };
            
            // Pogrub wartości gdy obecna jest etykieta (etykieta — normalny, wartość — pogrubiona)
            if (label && value) {
                // ExcelJS Rich Text (sformatowany tekst)
                r.getCell(1).value = {
                    richText: [
                        { text: label + ' ' },
                        { font: { bold: true }, text: value }
                    ]
                };
            }
        };

        addSummaryTitle('PODSUMOWANIE OCENY ZGODNOŚCI Z PAD', 16);
        summarySheet.addRow([]); // Odstęp przed statusem
        addSummaryTitle(`STATUS: ${displayStatus.toUpperCase()}`, 14);
        summarySheet.addRow([]); // Odstęp po statusie
        
        // Zmieniona kolejność metadanych
        addSummaryText('Data oceny:', displayDate);
        addSummaryText('Profil/Kategoria:', selectedProductProfile || '(nie podano)');
        
        const displayProductName = (productName && productName !== 'Nieokreślony') ? productName : '(nie podano)';
        addSummaryText('Przedmiot oceny:', displayProductName);
        
        addSummaryText('Opis:', productDesc || '(nie podano)');
        addSummaryText('Osoba oceniająca:', auditor || '(nie podano)');
        
        summarySheet.addRow([]); // Separator po metadanych
        
        // Uwaga o brakujących ocenach
        if (summaryData.incompleteAssessments.length > 0) {
            const warningTitle = summarySheet.addRow(['⚠️ Uwaga: Brakująca ocena klauzuli']);
            warningTitle.getCell(1).font = { bold: true, size: 11, color: { argb: 'FFFF6600' } }; // Pomarańczowy
            
            summaryData.incompleteAssessments.forEach(item => {
                const r = summarySheet.addRow([`• ${item.label}`]);
                r.getCell(1).alignment = { wrapText: true };
            });
            summarySheet.addRow([]); // Separator po ostrzeżeniu
        }
        if (summaryData.missingNaReasons.length > 0) {
            const warningTitle = summarySheet.addRow(['⚠️ Uwaga: brak powodu przy ocenie „Nie dotyczy”']);
            warningTitle.getCell(1).font = { bold: true, size: 11, color: { argb: 'FFFF6600' } };
            summaryData.missingNaReasons.forEach(item => {
                const r = summarySheet.addRow([`• ${item.label}`]);
                r.getCell(1).alignment = { wrapText: true };
            });
            summarySheet.addRow([]);
        }

        const discrepancyById = new Map(summaryData.discrepancies.map(d => [d.targetId, d]));
        
        const fullProductName = getFullProductNameWizard();
        const descText = config.description.replace(/<[^>]*>/g, '').replace('{productName}', () => fullProductName);
        // Dodaj description jako zwykły tekst
        const descRow = summarySheet.addRow([descText]);
        descRow.getCell(1).alignment = { wrapText: true };
        summarySheet.addRow([]); // Separator

        // Helper do dodawania listy z komentarzami i testami
        const addListItems = (items) => {
             items.forEach(item => {
                const r = summarySheet.addRow([`• ${item.label}`]);
                r.getCell(1).alignment = { wrapText: true };
                if (item.naReasonText) {
                    const rn = summarySheet.addRow([`Zaznaczono „Nie dotyczy”, powód: ${item.naReasonText}.`]);
                    rn.getCell(1).font = { size: 10 };
                    rn.getCell(1).alignment = { wrapText: true, indent: 2 };
                }
                const disc = discrepancyById.get(item.targetId);
                if (disc) {
                    const rd = summarySheet.addRow([`Ocena inna niż proponowana na podstawie testów (proponowana: ${disc.proposed})${disc.justified ? '' : ' — brak uzasadnienia'}.`]);
                    rd.getCell(1).font = { size: 10 };
                    rd.getCell(1).alignment = { wrapText: true, indent: 2 };
                }
                if (item.comment) {
                    // Komentarz w nowej linii, wcięty
                    const rc = summarySheet.addRow([`Komentarz: ${item.comment}`]);
                    // Standardowy kolor, bez kursywy, wcięcie
                    rc.getCell(1).font = { size: 10 }; 
                    rc.getCell(1).alignment = { wrapText: true, indent: 2 }; 
                }
                // Testy jednostkowe - podzielone na grupy wg statusu
                if (item.failedTests && item.failedTests.length > 0) {
                    const failed = item.failedTests.filter(t => t.status === 'fail');
                    const passed = item.failedTests.filter(t => t.status === 'pass' && t.comment);
                    const na = item.failedTests.filter(t => t.status === 'na');
                    
                    // Niespełnione
                    if (failed.length > 0) {
                        const rt = summarySheet.addRow(['Niespełnione testy jednostkowe:']);
                        rt.getCell(1).font = { size: 10, bold: true };
                        rt.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F5F5' } };
                        rt.getCell(1).alignment = { wrapText: true, indent: 1 };
                        
                        failed.forEach(test => {
                            let testLabel = `  ↳ ${test.title}`;
                            if (test.comment) testLabel += ` — ${test.comment}`;
                            const rtt = summarySheet.addRow([testLabel]);
                            rtt.getCell(1).font = { size: 9 };
                            rtt.getCell(1).alignment = { wrapText: true };
                            rtt.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F5F5' } };
                        });
                    }
                    
                    // Spełnione z komentarzem
                    if (passed.length > 0) {
                        const rt = summarySheet.addRow(['Spełnione testy jednostkowe (z komentarzem):']);
                        rt.getCell(1).font = { size: 10, bold: true };
                        rt.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F5F5' } };
                        rt.getCell(1).alignment = { wrapText: true, indent: 1 };
                        
                        passed.forEach(test => {
                            let testLabel = `  ↳ ${test.title}`;
                            if (test.comment) testLabel += ` — ${test.comment}`;
                            const rtt = summarySheet.addRow([testLabel]);
                            rtt.getCell(1).font = { size: 9 };
                            rtt.getCell(1).alignment = { wrapText: true };
                            rtt.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F5F5' } };
                        });
                    }
                    
                    // Nie dotyczy z komentarzem
                    if (na.length > 0) {
                        const rt = summarySheet.addRow(['Wykluczone testy jednostkowe (z opisem przyczyny):']);
                        rt.getCell(1).font = { size: 10, bold: true };
                        rt.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F5F5' } };
                        rt.getCell(1).alignment = { wrapText: true, indent: 1 };
                        
                        na.forEach(test => {
                            let testLabel = `  ↳ ${test.title}`;
                            if (test.comment) testLabel += ` — ${test.comment}`;
                            const rtt = summarySheet.addRow([testLabel]);
                            rtt.getCell(1).font = { size: 9 };
                            rtt.getCell(1).alignment = { wrapText: true };
                            rtt.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F5F5' } };
                        });
                    }
                }
            });
            summarySheet.addRow([]); // Odstęp po sekcji
        };

        const sections = config.sections || {};

        // Podział na dwie kategorie artykułów
        const filterByCat = (list, cat) => list.filter(item => item.category === cat);

        const addCategorySection = (catTitle, cF, cP, cN, cU) => {
            if (cF.length + cP.length + cN.length + cU.length === 0) return;
            
            addSummaryTitle(catTitle, 12);
            
            if (cF.length > 0) {
                addSummaryTitle(sections.failures_label || 'Wykryte niezgodności:', 11);
                addListItems(cF);
            }
            if (cP.length > 0) {
                addSummaryTitle(sections.passed_label || 'Kryteria ocenione jako spełnione:', 11);
                addListItems(cP);
            }
            if (cN.length > 0) {
                addSummaryTitle(sections.inapplicable_label || 'Kryteria niemające zastosowania:', 11);
                addListItems(cN);
            }
            if (cU.length > 0) {
                addSummaryTitle(sections.untested_label || 'Kryteria niepoddane ocenie:', 11);
                addListItems(cU);
            }
        };

        // Wymagania dostępności
        addCategorySection(
            'Wymagania dostępności',
            filterByCat(summaryData.failures, 'accessibility_requirements'),
            filterByCat(summaryData.passed, 'accessibility_requirements'),
            filterByCat(summaryData.inapplicable, 'accessibility_requirements'),
            filterByCat(summaryData.untested, 'accessibility_requirements')
        );

        // Obowiązki producenta/usługodawcy
        addCategorySection(
            'Obowiązki producenta/usługodawcy',
            filterByCat(summaryData.failures, 'service_provider_obligations'),
            filterByCat(summaryData.passed, 'service_provider_obligations'),
            filterByCat(summaryData.inapplicable, 'service_provider_obligations'),
            filterByCat(summaryData.untested, 'service_provider_obligations')
        );

        // Wnioski
        if (sections.conclusions_label) {
            addSummaryTitle(sections.conclusions_label, 12);
            const r = summarySheet.addRow([sections.conclusions_value]);
            r.getCell(1).alignment = { wrapText: true };
            summarySheet.addRow([]);
        }
        
        // Notatka prawna
        if (sections.note_label) {
             summarySheet.addRow([]);
             addSummaryText(sections.note_label, sections.note_value);
        }

        // Stopka: Podstawa prawna
        if (summaryTemplates && summaryTemplates.legal_basis) {
            summarySheet.addRow([]);
            summarySheet.addRow([]);
            const footerRow = summarySheet.addRow([summaryTemplates.legal_basis]);
            // Formatowanie spójne z ODT (standardowy font)
            footerRow.getCell(1).font = { size: 10 };
            footerRow.getCell(1).alignment = { wrapText: true, horizontal: 'center' };
        }
    }

    // --- ARKUSZ: OCENA SZCZEGÓŁOWA (teraz DRUGI, lub pierwszy jeśli brak summary) ---
    const worksheet = workbook.addWorksheet('Ocena szczegółowa');

    // Konfiguracja kolumn
    worksheet.columns = [
        { key: 'article', width: 22 },
        { key: 'requirement', width: 75 },
        { key: 'status', width: 25 },
        { key: 'proposed', width: 28 },
        { key: 'comment', width: 55 }
    ];

    // 1. Nagłówek główny
    const titleCell = worksheet.getCell('A1');
    titleCell.value = 'ARKUSZ OCENY ZGODNOŚCI Z PAD';
    worksheet.mergeCells('A1:E1');
    titleCell.font = { bold: true, size: 16 };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: false };
    worksheet.getRow(1).height = 35;

    worksheet.addRow([]); // Pusty wiersz (wiersz 2)

    // 2. Metadane
    const metaData = [
        ['Profil oceny:', selectedProductProfile],
        ['Nazwa produktu/usługi:', productName || '(nie podano)'],
        ['Opis/Wersja/URL:', productDesc || '(nie podano)'],
        ['Osoba dokonująca oceny:', auditor || '(nie podano)'],
        ['Data wypełnienia:', blank ? '' : currentDate]
    ];

    metaData.forEach((data, index) => {
        const row = worksheet.addRow(data);
        row.getCell(1).font = { bold: true };
        row.getCell(1).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
        row.getCell(2).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
    });

    worksheet.addRow([]); // Pusty wiersz

    // 3. Nagłówek tabeli (Kolumny)
    const headerRow = worksheet.addRow(['Artykuł', 'Wymaganie', 'Ocena spełnienia', 'Ocena proponowana (na podstawie testów)', 'Komentarz']);
    headerRow.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF4472C4' }
        };
        cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        cell.border = {
            top: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
            right: { style: 'thin' }
        };
    });
    headerRow.height = 30;

    const standardRowsData = [];
    const art19RowsData = [];
    const art19Description = "Jeżeli produkt albo usługa posiadają funkcje lub właściwości, które nie są objęte wymaganiami dostępności określonymi w art. 7–18, podmiot gospodarczy stosuje do nich odpowiednie kryteria funkcjonalne. Kryteria funkcjonalne mogą być stosowane zamiast jednego wymagania dostępności albo większej liczby wymagań dostępności określonych w art. 7–18, o ile zastosowanie tych kryteriów funkcjonalnych prowadzi do równoważnej albo większej dostępności produktu albo usługi dla osób ze szczególnymi potrzebami.";

    // Pobierz wszystkie wiersze (nie tylko aktywne), aby arkusz był kompletny, 
    // lub tylko aktywne jeśli tak wynika z kontekstu. 
    // Zwykle Excel powinien zawierać to co widzi użytkownik.
    rows.forEach((rowEl) => {
        const isInArt19Container = rowEl.closest('[data-art19-container="true"]');
        if (isInArt19Container && !summaryData.isArt19Enabled) return;

        const article = rowEl.querySelector('.requirement-id span[aria-hidden="true"]')?.textContent?.trim() || '';
        const requirementText = rowEl.querySelector('.requirement-text')?.textContent?.trim() || '';

        // Użyj właściwych nazw pól (nie querySelector('input[type=radio]:checked'), bo też łapie testy jednostkowe)
        const safeArticleId = article.replace(/[^a-z0-9]/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
        const selectedStatusEl = blank ? null : rowEl.querySelector(`input[type="radio"][name="status-${safeArticleId}"]:checked`);
        let currentStatus = 'Wybierz...';
        if (selectedStatusEl) {
            const val = selectedStatusEl.value;
            if (val === 'compliant') currentStatus = 'Spełnione';
            else if (val === 'non-compliant') currentStatus = 'Niespełnione';
            else if (val === 'not-applicable') currentStatus = 'Nie dotyczy';
        }

        // Użyj właściwego selektora dla komentarza klauzuli (nie pierwszej textarea w DOM)
        let currentComment = blank ? '' : (rowEl.querySelector(`textarea[name="comment-${safeArticleId}"]`)?.value || '');
        if (!blank && currentStatus === 'Nie dotyczy') {
            const naR = getNaReason(rowEl);
            currentComment = `Powód „Nie dotyczy”: ${naR ? naR.label : 'nie podano'}.` + (currentComment ? `\n${currentComment}` : '');
        }

        // Zbierz testy jednostkowe z tej klauzuli
        const testCards = Array.from(rowEl.querySelectorAll('.checklist-test-item[data-test-id]'));
        const unitTests = testCards.map(card => {
            const testDataId = card.getAttribute('data-test-id');
            const safeTestId = testDataId.replace(/[^a-z0-9]/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
            const testTitle = card.querySelector('.checklist-test-summary')?.textContent?.trim() || '';
            const testRadio = blank ? null : card.querySelector(`input[name="test-status-${safeTestId}"]:checked`);
            let testStatus = 'Wybierz...';
            if (testRadio) {
                if (testRadio.value === 'pass') testStatus = 'Spełnione';
                else if (testRadio.value === 'fail') testStatus = 'Niespełnione';
                else if (testRadio.value === 'na') testStatus = 'Nie dotyczy';
            }
            const testComment = blank ? '' : (card.querySelector(`textarea[name="test-comment-${safeTestId}"]`)?.value || '');
            return { testDataId, testTitle, testStatus, testComment };
        });

        // Ocena proponowana na podstawie testów i rozbieżność z wybraną oceną (uwaga 9)
        const assessState = blank ? { proposal: null, discrepancy: false } : getRequirementAssessmentState(rowEl);
        let proposedText = assessState.proposal ? assessState.proposal.label : '';
        if (assessState.discrepancy) {
            proposedText += `\nInna niż wybrana ocena${assessState.justified ? '' : ' — brak uzasadnienia'}`;
        }

        const rowData = { article, requirementText, currentStatus, proposedText, discrepancy: assessState.discrepancy, currentComment, unitTests };

        if (article.includes('Art. 19')) {
            art19RowsData.push(rowData);
        } else {
            standardRowsData.push(rowData);
        }
    });

    // Funkcja pomocnicza do dodawania i formatowania wierszy danych (z testami jednostkowymi)
    const addDataRows = (ws, dataArray) => {
        dataArray.forEach(rowData => {
            const { article, requirementText, currentStatus, proposedText, discrepancy, currentComment, unitTests } = rowData;
            const newRow = ws.addRow([article, requirementText, currentStatus, proposedText, currentComment]);

            newRow.getCell(1).alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
            newRow.getCell(2).alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
            newRow.getCell(3).alignment = { vertical: 'top', horizontal: 'center', wrapText: true };
            newRow.getCell(4).alignment = { vertical: 'top', horizontal: 'center', wrapText: true };
            newRow.getCell(5).alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
            if (discrepancy) {
                newRow.getCell(4).font = { bold: true, color: { argb: 'FFB45309' } };
                newRow.getCell(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF4DC' } };
            }

            newRow.eachCell((cell) => {
                cell.border = {
                    top: { style: 'thin' },
                    left: { style: 'thin' },
                    bottom: { style: 'thin' },
                    right: { style: 'thin' }
                };
            });

            newRow.getCell(3).dataValidation = {
                type: 'list',
                allowBlank: true,
                formulae: ['"Wybierz...,Spełnione,Niespełnione,Nie dotyczy"'],
                showErrorMessage: true,
                errorTitle: 'Nieprawidłowa wartość',
                error: 'Wybierz wartość z listy: Spełnione, Niespełnione lub Nie dotyczy'
            };

            // Testy jednostkowe – wiersze wcięte pod klauzulą
            if (unitTests && unitTests.length > 0) {
                unitTests.forEach(test => {
                    const testRow = ws.addRow(['', `  ↳ ${test.testTitle}`, test.testStatus, '', test.testComment]);
                    testRow.getCell(1).alignment = { vertical: 'top', horizontal: 'left' };
                    testRow.getCell(2).alignment = { vertical: 'top', horizontal: 'left', wrapText: true, indent: 2 };
                    testRow.getCell(3).alignment = { vertical: 'top', horizontal: 'center', wrapText: true };
                    testRow.getCell(5).alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
                    testRow.getCell(2).font = { size: 9 };
                    testRow.getCell(3).font = { size: 9 };
                    testRow.getCell(5).font = { size: 9 };
                    testRow.eachCell((cell) => {
                        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F5F5' } };
                        cell.border = {
                            top: { style: 'hair' },
                            left: { style: 'thin' },
                            bottom: { style: 'hair' },
                            right: { style: 'thin' }
                        };
                    });
                    // Dodaj walidację danych dla kolumny oceny testu
                    testRow.getCell(3).dataValidation = {
                        type: 'list',
                        allowBlank: true,
                        formulae: ['"Wybierz...,Spełnione,Niespełnione,Nie dotyczy"'],
                        showErrorMessage: true,
                        errorTitle: 'Nieprawidłowa wartość',
                        error: 'Wybierz wartość z listy: Spełnione, Niespełnione lub Nie dotyczy'
                    };
                });
            }
        });
    };

    // Dodaj wiersze standardowe
    addDataRows(worksheet, standardRowsData);

    // 5. Sekcja Art. 19
    if (art19RowsData.length > 0) {
        worksheet.addRow([]); // Odstęp

        
        // Opis Art. 19
        const descRow = worksheet.addRow([art19Description]);
        const currentRowNum = descRow.number;
        worksheet.mergeCells(`A${currentRowNum}:E${currentRowNum}`);
        descRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
        descRow.getCell(1).font = { italic: true, color: { argb: 'FF555555' } };
        descRow.height = 60;

        // Nagłówek tabeli dla Art. 19
        const art19Header = worksheet.addRow(['Artykuł', 'Wymaganie', 'Ocena spełnienia', 'Ocena proponowana (na podstawie testów)', 'Komentarz']);
        art19Header.eachCell((cell) => {
            cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF777777' }
            };
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
            cell.border = {
                top: { style: 'thin' },
                left: { style: 'thin' },
                bottom: { style: 'thin' },
                right: { style: 'thin' }
            };
        });
        art19Header.height = 25;

        // Dodaj wiersze Art. 19
        addDataRows(worksheet, art19RowsData);
    }

    // Zamrożenie nagłówka
    worksheet.views = [{ state: 'frozen', xSplit: 0, ySplit: 9 }];

    // --- ARKUSZ 2: PODSUMOWANIE (jeśli wybrano) ---
    // Kod ten został przeniesiony na początek funkcji, aby arkusz podsumowania był pierwszy.
    // Usunięto zduplikowany blok kodu.

    // Generowanie i pobieranie pliku
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = blank ? generateWizardFileName('xlsx').replace(/\.xlsx$/, '_do-wypelnienia.xlsx') : generateWizardFileName('xlsx');
    document.body.appendChild(anchor);
    anchor.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(anchor);

    // Feedback
    let liveRegion = document.getElementById('status-message') || document.getElementById('a11y-live-region');
    if (liveRegion) {
        liveRegion.innerText = blank ? 'Pobrano pusty arkusz oceny w formacie Excel.'
            : 'Pobrano arkusz oceny w formacie Excel' + (includeSummary ? ' z podsumowaniem.' : '.');
    }
}

/**
 * Buduje raport EARL (JSON-LD) z aktualnego stanu arkusza w DOM.
 * Nie ma skutków ubocznych (nic nie pobiera ani nie wyświetla), więc nadaje się
 * zarówno do zapisu pliku, jak i do autozapisu.
 * @returns {object|null} Obiekt EARL lub null, gdy arkusz nie został wygenerowany.
 */
function buildAssessmentEARL() {
    const rows = document.querySelectorAll('.requirement-row');
    if (rows.length === 0) return null;

    // Zbierz dane produktu
    const productName = document.getElementById('wizard-product-name')?.value || '';
    const productDesc = document.getElementById('wizard-product-desc')?.value || '';
    const auditor = document.getElementById('wizard-auditor-name')?.value || '';

    // EARL Context
    const context = {
        "earl": "http://www.w3.org/ns/earl#",
        "dct": "http://purl.org/dc/terms/",
        "foaf": "http://xmlns.com/foaf/0.1/",
        "sch": "http://schema.org/",
        "xsd": "http://www.w3.org/2001/XMLSchema#",
        "eaa": "https://github.com/ka-er-zet/eaa-pfron#"
    };

    // Assertor (Narzędzie)
    const toolAssertor = {
        "@id": "_:toolAssertor",
        "@type": ["earl:Software", "earl:Assertor"],
        "dct:title": "Konfigurator Arkusza EAA",
        "dct:description": "Narzędzie do tworzenia arkuszy oceny dostępności cyfrowej wg EN 301 549",
        "dct:hasVersion": self.APP_VERSION
    };

    // Human Assertor (jeśli podany)
    let mainAssertor = toolAssertor;
    const graph = [toolAssertor];

    if (auditor) {
        const humanAssertor = {
            "@id": "_:humanAssertor",
            "@type": ["foaf:Person", "earl:Assertor"],
            "foaf:name": auditor
        };

        mainAssertor = {
            "@id": "_:compoundAssertor",
            "@type": "earl:Assertor",
            "earl:mainAssertor": { "@id": "_:humanAssertor" },
            "dct:description": "Ocena przeprowadzona przez człowieka przy użyciu narzędzia"
        };

        graph.push(humanAssertor);
        graph.push(mainAssertor);
    }

    // Test Subject (Produkt)
    const art19Switch = document.querySelector('input[role="switch"]');
    const isArt19Enabled = art19Switch ? art19Switch.checked : false;
    const selectedProduct = document.getElementById('resultsArea')?.getAttribute('data-selected-product') || '';

    const testSubject = {
        "@id": "_:subject",
        "@type": ["earl:TestSubject", "sch:Product"],
        "dct:title": productName || "Nieznany produkt",
        "dct:description": productDesc || '',
        "dct:date": new Date().toISOString(),
        // Identyfikator oceny: łączy plik JSON z jego kopią roboczą w przeglądarce (session.js)
        "eaa:assessmentId": (window.Session && Session.currentId && Session.currentId()) || undefined,
        "eaa:art19Enabled": isArt19Enabled,
        "eaa:productCategory": selectedProduct
    };
    graph.push(testSubject);

    // Assertions z ocen wymagań
    document.querySelectorAll('.requirement-row').forEach((row) => {
        const articleEl = row.querySelector('.requirement-id span[aria-hidden="true"]');
        if (!articleEl) return;

        const article = articleEl.textContent;
        const requirementText = row.querySelector('.requirement-text')?.textContent || '';
        
        // Obliczyć safeArticleId tak samo jak w generateAssessmentRows()
        const safeArticleId = article.replace(/[^a-z0-9]/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
        
        // Szukaj radio buttons dla tego wymagania
        const radios = row.querySelectorAll(`input[name="status-${safeArticleId}"]`);
        const textarea = row.querySelector(`textarea[name="comment-${safeArticleId}"]`);

        let status = null;
        let outcome = 'earl:untested';

        radios.forEach(radio => {
            if (radio.checked) {
                status = radio.value;
                if (status === 'compliant') outcome = 'earl:passed';
                else if (status === 'non-compliant') outcome = 'earl:failed';
                else if (status === 'not-applicable') outcome = 'earl:inapplicable';
            }
        });

        const assertion = {
            "@type": "earl:Assertion",
            "earl:assertedBy": { "@id": auditor ? "_:compoundAssertor" : "_:toolAssertor" },
            "earl:subject": { "@id": "_:subject" },
            "earl:test": {
                "@type": "earl:TestCriterion",
                "dct:title": requirementText,
                "dct:identifier": article
            },
            "earl:result": {
                "@type": "earl:TestResult",
                "earl:outcome": { "@id": outcome },
                "dct:description": textarea?.value || '',
                "dct:date": new Date().toISOString()
            },
            "earl:mode": { "@id": "earl:manual" }
        };
        // Powód „Nie dotyczy” (tylko przy tej ocenie; dla „inny powód” także opis)
        if (status === 'not-applicable') {
            const naReason = getNaReason(row);
            if (naReason) {
                assertion["earl:result"]["eaa:naReason"] = naReason.id;
                if (naReason.text) assertion["earl:result"]["eaa:naReasonText"] = naReason.text;
            }
        }

        graph.push(assertion);
    });

    // Assertions z testów (Jak sprawdzić?)
    document.querySelectorAll('.checklist-test-item[data-test-id]').forEach((card) => {
        const testDataId = card.dataset.testId;
        // Konwertuj "U.7.1.1.a--test--0" → "U.7.1.1.a#test-0" dla identyfikatora EARL
        const earlTestId = testDataId.replace(/--test--(\d+)$/, '#test-$1');
        const safeTestId = testDataId.replace(/[^a-z0-9]/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');

        const radios = card.querySelectorAll(`input[name="test-status-${safeTestId}"]`);
        const textarea = card.querySelector(`textarea[name="test-comment-${safeTestId}"]`);

        let testOutcome = 'earl:untested';
        radios.forEach(radio => {
            if (radio.checked) {
                if (radio.value === 'pass') testOutcome = 'earl:passed';
                else if (radio.value === 'fail') testOutcome = 'earl:failed';
                else if (radio.value === 'na') testOutcome = 'earl:inapplicable';
            }
        });

        const testAssertion = {
            "@type": "earl:Assertion",
            "earl:assertedBy": { "@id": auditor ? "_:compoundAssertor" : "_:toolAssertor" },
            "earl:subject": { "@id": "_:subject" },
            "earl:test": {
                "@type": "earl:TestCriterion",
                "dct:identifier": earlTestId
            },
            "earl:result": {
                "@type": "earl:TestResult",
                "earl:outcome": { "@id": testOutcome },
                "dct:description": textarea?.value || '',
                "dct:date": new Date().toISOString()
            },
            "earl:mode": { "@id": "earl:manual" }
        };

        graph.push(testAssertion);
    });

    // Wygeneruj EARL JSON-LD
    const earlReport = {
        "@context": context,
        "@graph": graph
    };
    return earlReport;
}

/**
 * Zbiera dane z formularza wizard'a i pobiera je jako JSON w formacie EARL
 */
function downloadWizardAssessment() {
    const earlReport = buildAssessmentEARL();
    if (!earlReport) {
        console.warn('Brak wymagań do zapisania.');
        showToast('Nie można zapisać: brak wygenerowanego arkusza oceny.', 'warning');
        
        // Komunikat dla screen readerów
        let liveRegion = document.getElementById('status-message');
        if (liveRegion) {
            liveRegion.innerText = 'Nie można zapisać: brak wygenerowanego arkusza oceny.';
        }
        
        return;
    }

    // Pobierz jako JSON
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(earlReport, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", generateWizardFileName('json'));

    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();

    // Plik zapisany: nie ma już niezapisanych zmian, kopia robocza w przeglądarce jest zbędna
    if (window.Session) Session.markSaved();

    // Feedback
    let liveRegion = document.getElementById('status-message') || document.getElementById('a11y-live-region');
    if (!liveRegion) {
        liveRegion = document.createElement('div');
        liveRegion.id = 'status-message';
        liveRegion.className = 'sr-only';
        liveRegion.setAttribute('aria-live', 'polite');
        liveRegion.setAttribute('role', 'status');
        document.body.appendChild(liveRegion);
    }
    liveRegion.innerText = 'Zapisano wersję roboczą oceny w pliku JSON.';
}

/**
 * Przywraca stan oceny z obiektu EARL (kreator + arkusz + oceny + podsumowanie).
 * Rzuca wyjątek, gdy dane są nieprawidłowe. Nie przewija strony i nie ogłasza nic czytnikom ekranu.
 * @param {object} data Obiekt EARL (zawartość pliku JSON zapisanego przez aplikację).
 */
/** Prawda w trakcie restoreAssessment: formularz generowania arkusza nie wymaga wtedy nazwy, opisu i osoby. */
let restoringAssessment = false;

function restoreAssessment(data) {
    const setupSection = document.getElementById('setup-section');
    if (setupSection) setupSection.classList.remove('hidden');

    // Sprawdzamy czy to format EARL (generowany przez Konfigurator)
    const graph = data['@graph'] || [];
    
    // 1. Znajdź TestSubject aby pobrać kategorię produktu i podstawowe info
    const subject = graph.find(it => it['@type'] && it['@type'].includes('earl:TestSubject'));
    const productCategory = subject?.['eaa:productCategory'] || '';
    const productName = subject?.['dct:title'] || '';
    const productDesc = subject?.['dct:description'] || '';
    const isArt19Enabled = subject?.['eaa:art19Enabled'] || false;

    // 2. Znajdź Assertor aby pobrać nazwisko osoby
    const humanAssertor = graph.find(it => it['@type'] && it['@type'].includes('foaf:Person'));
    const auditorName = humanAssertor?.['foaf:name'] || '';

    // 3. Wybierz odpowiedni radio button kategorii
    if (productCategory) {
        const radio = document.querySelector(`input[name="product_choice"][value="${productCategory}"]`);
        if (radio) {
            radio.checked = true;
        }
    }

    // 4. Wypełnij pola tekstowe
    if (document.getElementById('wizard-product-name')) {
        document.getElementById('wizard-product-name').value = (productName === 'Nieznany produkt') ? '' : productName;
    }
    if (document.getElementById('wizard-product-desc')) document.getElementById('wizard-product-desc').value = productDesc;
    if (document.getElementById('wizard-auditor-name')) document.getElementById('wizard-auditor-name').value = auditorName;

    // 5. Wywołaj submit formularza aby wygenerować wiersze wymagań
    const form = document.getElementById('auditForm');
    if (form) {
        // Wywołujemy onsubmit bezpośrednio — dispatchEvent nie zawsze wyzwala onsubmit z atrybutu elementu
        // Przy przywracaniu pomijamy walidację pól tekstowych (nazwa, opis, osoba): kopia lub plik bez nazwy
        // (np. z wcześniejszej wersji) musi dać się otworzyć. Wymagane pola obowiązują tylko przy nowym arkuszu.
        if (typeof form.onsubmit === 'function') {
            restoringAssessment = true;
            try { form.onsubmit(new Event('submit')); } finally { restoringAssessment = false; }
        }
    }

    // 6. Obsłuż przełącznik Art. 19 jeśli był włączony
    if (isArt19Enabled) {
        // Szukamy switcha (jest generowany dynamicznie w kroku 5)
        const art19Switch = document.querySelector('input[role="switch"]');
        if (art19Switch && !art19Switch.checked) {
            art19Switch.click(); // To wyzwoli całą logikę przełączania
        }
    }

    // 7. Wypełnianie wyników
    const assertions = graph.filter(it => it['@type'] === 'earl:Assertion');
    assertions.forEach(assertion => {
        const articleId = assertion['earl:test']?.['dct:identifier'];
        const outcome = assertion['earl:result']?.['earl:outcome']?.['@id'];
        const comment = assertion['earl:result']?.['dct:description'] || '';

        if (!articleId) return;

        // Asercje kart testów mają "#test-N" w identyfikatorze
        if (articleId.includes('#test-')) {
            // Konwertuj "U.7.1.1.a#test-0" → "U.7.1.1.a--test--0" → safeTestId
            const testDataId = articleId.replace(/#test-(\d+)$/, '--test--$1');
            const safeTestId = testDataId.replace(/[^a-z0-9]/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');

            let testVal = '';
            if (outcome === 'earl:passed') testVal = 'pass';
            else if (outcome === 'earl:failed') testVal = 'fail';
            else if (outcome === 'earl:inapplicable') testVal = 'na';

            if (testVal) {
                const radio = document.querySelector(`input[name="test-status-${safeTestId}"][value="${testVal}"]`);
                if (radio) {
                    radio.checked = true;
                    // Wyzwól aktualizację stanu wizualnego i otwórz kartę
                    const card = radio.closest('.checklist-test-item');
                    if (card) {
                        card.classList.remove('is-pass', 'is-fail', 'is-na');
                        card.classList.add('is-' + testVal);
                        card.open = true;
                        const grp = card.closest('details.test-group');
                        if (grp) grp.open = true;
                    }
                }
            }

            const testTextarea = document.querySelector(`textarea[name="test-comment-${safeTestId}"]`);
            if (testTextarea) testTextarea.value = comment;
            return;
        }

        // Regular requirement-row assertion
        {
            // Obliczyć safeArticleId tak samo jak w generateAssessmentRows()
            const safeArticleId = articleId.replace(/[^a-z0-9]/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
            
            // Mapowanie EARL outcome na wartości radio
            let val = '';
            if (outcome === 'earl:passed') val = 'compliant';
            else if (outcome === 'earl:failed') val = 'non-compliant';
            else if (outcome === 'earl:inapplicable') val = 'not-applicable';

            if (val) {
                const radio = document.querySelector(`input[name="status-${safeArticleId}"][value="${val}"]`);
                if (radio) radio.checked = true;
            }

            const textarea = document.querySelector(`textarea[name="comment-${safeArticleId}"]`);
            if (textarea) textarea.value = comment;

            // Powód „Nie dotyczy” (starsze pliki go nie mają — wtedy zostaje niewybrany)
            const reasonId = assertion['earl:result']?.['eaa:naReason'];
            if (val === 'not-applicable' && reasonId) {
                const rr = document.querySelector(`input[name="na-reason-${safeArticleId}"][value="${CSS.escape(String(reasonId))}"]`);
                if (rr) rr.checked = true;
                const rt = document.querySelector(`input[name="na-reason-text-${safeArticleId}"]`);
                if (rt) rt.value = assertion['earl:result']?.['eaa:naReasonText'] || '';
            }
        }
    });

    // 8. Odśwież propozycje, badge i rozbieżności wymagań, potem podsumowanie
    document.querySelectorAll('.requirement-row').forEach(row => updateRequirementAssessmentUI(row));
    generateDescriptiveSummary();
}

/**
 * Przewija do wczytanego arkusza i ustawia fokus na jego nagłówku
 * (po wczytaniu pliku JSON lub przywróceniu kopii roboczej).
 */
function scrollToLoadedAssessment() {
    setTimeout(() => {
        const resultsHeader = document.getElementById('selectedProductName');
        if (resultsHeader) {
            const header = document.querySelector('.app-header');
            const headerOffset = header ? header.getBoundingClientRect().height : 0;
            const top = resultsHeader.getBoundingClientRect().top + window.pageYOffset - headerOffset - 20;
            window.scrollTo({ top, behavior: 'smooth' });
            resultsHeader.focus({ preventScroll: true });
        }
    }, 150);
}

/**
 * Po wczytaniu pliku JSON przenosi do pierwszego wymagania bez oceny (uwaga PFRON 7 z listopada 2026),
 * żeby nie szukać, gdzie praca się skończyła. Gdy nic nie jest ocenione albo wszystko jest ocenione,
 * zostaje dotychczasowe zachowanie (początek arkusza). Zwraca opis miejsca albo '' (brak skoku).
 * Wymagania Art. 19 liczą się tylko przy włączonym przełączniku — jak w postępie i podsumowaniu.
 */
function scrollToFirstUnrated() {
    const art19Switch = document.querySelector('#resultsArea input[role="switch"]');
    const art19On = art19Switch ? art19Switch.checked : false;
    const rows = Array.from(document.querySelectorAll('#resultsArea .requirement-row'))
        .filter((r) => art19On || !r.closest('[data-art19-container="true"]'));
    const rated = (r) => !!r.querySelector('input[type="radio"][name^="status-"]:checked');
    const done = rows.filter(rated).length;
    const target = rows.find((r) => !rated(r));
    if (!target || done === 0) { scrollToLoadedAssessment(); return ''; }

    const article = target.querySelector('.requirement-id span[aria-hidden="true"]');
    const where = article ? article.textContent.trim() : '';
    setTimeout(() => {
        for (let d = target.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true;
        const header = document.querySelector('.app-header');
        const headerOffset = header && getComputedStyle(header).position !== 'relative' ? header.getBoundingClientRect().height : 0;
        const top = target.getBoundingClientRect().top + window.pageYOffset - headerOffset - 20;
        window.scrollTo({ top, behavior: 'auto' });
        const first = target.querySelector('input[type="radio"][name^="status-"]');
        if (first) first.focus({ preventScroll: true });
    }, 150);
    return `Przeniesiono do pierwszego nieocenionego wymagania${where ? ': ' + where : ''} (oceniono ${done} z ${rows.length}).`;
}

/**
 * Obsługuje wczytywanie pliku JSON ze stanem oceny
 */
async function handleWizardFileLoad(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const data = JSON.parse(e.target.result);

            const replaced = window.Session
                ? await Session.replaceWith(data, 'Wczytanie pliku zastąpi bieżący arkusz.')
                : (restoreAssessment(data), true);
            if (!replaced) return;

            // 'draft' = otwarto kopię roboczą i przeniesiono już do ostatnio edytowanego pola
            // Plik JSON (w odróżnieniu od kopii roboczej) nie pamięta pozycji, więc skaczemy do pierwszego nieocenionego wymagania
            const jumped = replaced !== 'draft' ? scrollToFirstUnrated() : '';

            // Powiadomienie
            let liveRegion = document.getElementById('status-message') || document.getElementById('a11y-live-region');
            if (liveRegion) {
                liveRegion.innerText = ('Wczytano stan oceny z pliku JSON. ' + jumped).trim();
            }

        } catch (err) {
            console.error('Błąd podczas wczytywania pliku:', err);
            
            // Komunikat dla screen readerów
            let liveRegion = document.getElementById('status-message');
            if (liveRegion) {
                liveRegion.innerText = 'Błąd podczas wczytywania pliku: ' + err.message;
            }
            
            // Przyjazne komunikaty błędów dla typowych problemów
            let userMsg = 'Wystąpił błąd podczas wczytywania pliku.';
            if (err instanceof SyntaxError) {
                if (err.message.includes('%PDF')) {
                    userMsg = 'Nieprawidłowy format pliku. Proszę wybrać plik JSON zapisany przez aplikację, nie PDF.';
                } else {
                    userMsg = 'Plik nie jest prawidłowym plikiem JSON. Upewnij się, że został zapisany przez aplikację OZ-PAD.';
                }
            } else if (err.message) {
                userMsg = 'Błąd wczytywania: ' + err.message;
            }
            
            showToast(userMsg, 'error');
        }
    };
    reader.readAsText(file);
    // Zresetuj input, aby umożliwić ponowne wczytanie tego samego pliku
    event.target.value = '';
}

function setupWizardSave() {
    if (wizardSaveBound) return;
    wizardSaveBound = true;

    // Zapis, wczytanie i eksport są w panelu nawigacji (js/nav-panel.js)
    const fileInput = document.getElementById('wizard-file-input');

    if (fileInput) {
        fileInput.addEventListener('change', handleWizardFileLoad);
    }

    // Kafelek na stronie startowej: druga droga do słownika (WCAG 2.4.5); fokus wraca na kafelek
    const heroGlossary = document.getElementById('hero-open-glossary');
    if (heroGlossary) {
        heroGlossary.addEventListener('click', (e) => {
            e.preventDefault();
            showGlossary(heroGlossary);
        });
    }

    // Obsługa Ctrl+S / Cmd+S (zapis) i Ctrl+O (wczytaj)
    document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 's') {
            e.preventDefault();
            if (isDownloadingWizard) return;
            isDownloadingWizard = true;
            downloadWizardAssessment();
            setTimeout(() => isDownloadingWizard = false, 1000);
        } else if ((e.ctrlKey || e.metaKey) && e.key === 'o') {
            e.preventDefault();
            if (fileInput) fileInput.click();
        }
    });
}

/**
 * Renderuje interaktywną kartę testu (fieldset) dla pojedynczego obiektu testu.
 * @param {string} clauseId - ID klauzuli nadrzędnej (np. "U.7.1.1.a").
 * @param {{type:string, title:string, description?:string}} testObj - Obiekt testu.
 * @param {number} testIndex - Indeks (od 0) tego testu w tablicy checklisty.
 */
function renderTestCard(clauseId, testObj, testIndex) {
    const testDataId = `${clauseId}--test--${testIndex}`;
    const safeTestId = testDataId.replace(/[^a-z0-9]/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    const title = (W.fixOrphans ? W.fixOrphans(testObj.title || '') : (testObj.title || ''));
    let descHtml = '';
    if (testObj.description) {
        let d = testObj.description;
        if (W.fixOrphans) d = W.fixOrphans(d);
        if (W.parseMarkdown) d = W.parseMarkdown(d);
        descHtml = `<div class="test-description">${d}</div>`;
    }
    return `<details class="checklist-test-item" data-test-id="${testDataId}">
        <summary class="checklist-test-summary">${title}</summary>
        ${descHtml}
        <fieldset class="checklist-test-controls" aria-label="Ocena testu: ${title}">
            <legend class="sr-only">Ocena testu: ${title}</legend>
            <div class="test-options-row">
                <label><input type="radio" name="test-status-${safeTestId}" value="pass"> Spełnione</label>
                <label><input type="radio" name="test-status-${safeTestId}" value="fail"> Niespełnione</label>
                <label><input type="radio" name="test-status-${safeTestId}" value="na"> Nie dotyczy</label>
            </div>
            <label for="test-comment-${safeTestId}">Komentarz do testu</label>
            <textarea id="test-comment-${safeTestId}" name="test-comment-${safeTestId}" aria-label="Komentarz do testu: ${title}"></textarea>
        </fieldset>
    </details>`;
}

/** Początek grupy testów (np. wytyczna WCAG): zwijany blok z licznikiem ocenionych testów (uzupełnia go updateTestGroups). */
function renderTestGroupStart(group, total) {
    const name = escapeHtml(group);
    return `<details class="test-group" data-total="${total}">
        <summary class="test-group-summary"><span class="test-group-title">${name}</span><span class="test-group-progress">ocenione 0 z ${total}</span></summary>
        <div class="test-group-body">`;
}

/** Pasek nad listą testów: postęp ogólny, filtr (wszystkie, bez oceny, niespełnione) i zwijanie grup. */
function renderTestToolbar(clauseId, total) {
    const safe = String(clauseId).replace(/[^a-z0-9]/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    return `<div class="test-toolbar">
        <p class="test-toolbar-progress" data-total="${total}">Ocenione 0 z ${total} testów</p>
        <fieldset class="test-filter">
            <legend>Pokaż testy</legend>
            <label><input type="radio" name="test-filter-${safe}" value="all" checked> Wszystkie</label>
            <label><input type="radio" name="test-filter-${safe}" value="unrated"> Bez oceny</label>
            <label><input type="radio" name="test-filter-${safe}" value="pass"> Spełnione</label>
            <label><input type="radio" name="test-filter-${safe}" value="fail"> Niespełnione</label>
            <label><input type="radio" name="test-filter-${safe}" value="na"> Nie dotyczy</label>
        </fieldset>
        <button type="button" class="outline secondary test-groups-toggle" data-state="closed">Rozwiń grupy</button>
    </div>`;
}

/** Odświeża liczniki grup i postęp ogólny w obrębie wymagania (wywoływane przy zmianie oceny testu i po wczytaniu arkusza). */
function updateTestGroups(row) {
    if (!row) return;
    const pl = n => n === 1 ? 'test' : (n >= 2 && n <= 4) ? 'testy' : 'testów';
    row.querySelectorAll('.test-group').forEach(group => {
        const cards = Array.from(group.querySelectorAll('.checklist-test-item[data-test-id]'));
        const done = cards.filter(c => c.querySelector('input[type="radio"]:checked')).length;
        const failed = cards.filter(c => c.querySelector('input[value="fail"]:checked')).length;
        const el = group.querySelector('.test-group-progress');
        if (el) el.textContent = `ocenione ${done} z ${cards.length}` + (failed ? `, niespełnione ${failed}` : '');
        group.classList.toggle('has-fail', failed > 0);
        group.classList.toggle('is-complete', done === cards.length && cards.length > 0);
    });
    const bar = row.querySelector('.test-toolbar-progress');
    if (bar) {
        const all = Array.from(row.querySelectorAll('.checklist-test-item[data-test-id]'));
        const done = all.filter(c => c.querySelector('input[type="radio"]:checked')).length;
        const failed = all.filter(c => c.querySelector('input[value="fail"]:checked')).length;
        bar.textContent = `Ocenione ${done} z ${all.length} ${pl(all.length)}` + (failed ? `, niespełnione ${failed}` : '');
    }
}

/** Stosuje filtr listy testów; grupy bez widocznych testów są ukrywane. */
function applyTestFilter(container) {
    const value = container.querySelector('.test-filter input:checked')?.value || 'all';
    container.querySelectorAll('.checklist-test-item[data-test-id]').forEach(card => {
        const checked = card.querySelector('input[type="radio"]:checked');
        const show = value === 'all' || (value === 'unrated' ? !checked : (checked && checked.value === value));
        card.hidden = !show;
    });
    container.querySelectorAll('.test-group').forEach(g => {
        g.hidden = !Array.from(g.querySelectorAll('.checklist-test-item[data-test-id]')).some(c => !c.hidden);
        if (value !== 'all' && !g.hidden) g.open = true;
    });
}
document.addEventListener('change', (e) => {
    if (!e.target.matches || !e.target.matches('.test-filter input')) return;
    const container = e.target.closest('.detailed-checklist-container');
    if (!container) return;
    applyTestFilter(container);
    const live = document.getElementById('status-message');
    if (live) {
        const shown = container.querySelectorAll('.checklist-test-item[data-test-id]:not([hidden])').length;
        live.textContent = `Widoczne testy: ${shown}.`;
    }
});
document.addEventListener('click', (e) => {
    const btn = e.target.closest && e.target.closest('.test-groups-toggle');
    if (!btn) return;
    const container = btn.closest('.detailed-checklist-container');
    if (!container) return;
    const open = btn.dataset.state !== 'open';
    container.querySelectorAll('.test-group').forEach(g => { g.open = open; });
    btn.dataset.state = open ? 'open' : 'closed';
    btn.textContent = open ? 'Zwiń grupy' : 'Rozwiń grupy';
});

function collapsibleInterpretation(kind, safeArticleId, label, article, bodyHtml) {
    return disclosureSection({ kind, key: safeArticleId, label, sr: `dla ${expandLegal(article)}`, bodyHtml });
}

function populateRadioList() {
    const fieldset = document.getElementById('productFieldset');
    const container = fieldset.querySelector('fieldset') || fieldset;
    
    // Usuń stare radio-buttony, zachowaj legend i komunikat o błędzie
    const oldRadios = container.querySelectorAll('label.product-radio-card');
    oldRadios.forEach(label => label.remove());
    
    // Filtruj produkty, by zapewnić spójną kolejność
    const entries = Object.entries(productDictionary)
        .filter(([key, name]) => name && name.trim())
        // Produkt 'default' zawsze pierwszy, reszta alfabetycznie po nazwie
        .sort((a, b) => {
            if (a[0] === 'default') return -1;
            if (b[0] === 'default') return 1;
            return a[1].localeCompare(b[1], undefined, { numeric: true });
        });

    entries.forEach(([key, name], idx) => {
        // Label pełni rolę karty-kontenera dla dostępności i obszaru kliknięcia
        const card = document.createElement('label');
        card.className = 'product-radio-card';
        
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'product_choice';
        input.value = key;
        input.id = `prod-${idx}`;
        
        input.addEventListener('change', () => {
            const errorEl = document.getElementById('product-selection-error');
            const productFieldset = document.getElementById('productFieldset');
            errorEl.classList.add('hidden');
            errorEl.style.display = 'none';
            productFieldset.removeAttribute('aria-invalid');
            productFieldset.removeAttribute('aria-describedby');
        });
        
        const span = document.createElement('span');
        span.textContent = name;
        
        card.appendChild(input);
        card.appendChild(span);
        fieldset.appendChild(card);
    });
    
    if (typeof lucide !== 'undefined') {
        lucide.createIcons();
    }
    
    // Dodaj nasłuchiwacze ukrywające błędy, gdy użytkownik zacznie wpisywać
    const productNameInput = document.getElementById('wizard-product-name');
    const productDescInput = document.getElementById('wizard-product-desc');
    const auditorInput = document.getElementById('wizard-auditor-name');
    
    const productNameError = document.getElementById('product-name-error');
    const productDescError = document.getElementById('product-desc-error');
    const auditorError = document.getElementById('auditor-name-error');
    
    if (productNameInput && productNameError) {
        productNameInput.addEventListener('input', () => {
            if (productNameInput.value.trim()) {
                productNameError.classList.add('hidden');
                productNameError.style.display = 'none';
                productNameInput.removeAttribute('aria-invalid');
                productNameInput.removeAttribute('aria-describedby');
            }
        });
    }
    
    if (productDescInput && productDescError) {
        productDescInput.addEventListener('input', () => {
            if (productDescInput.value.trim()) {
                productDescError.classList.add('hidden');
                productDescError.style.display = 'none';
                productDescInput.removeAttribute('aria-invalid');
                productDescInput.removeAttribute('aria-describedby');
            }
        });
    }
    
    if (auditorInput && auditorError) {
        auditorInput.addEventListener('input', () => {
            if (auditorInput.value.trim()) {
                auditorError.classList.add('hidden');
                auditorError.style.display = 'none';
                auditorInput.removeAttribute('aria-invalid');
                auditorInput.removeAttribute('aria-describedby');
            }
        });
    }
}

document.getElementById('auditForm').onsubmit = (e) => {
    e.preventDefault();
    const selectedRadio = document.querySelector('input[name="product_choice"]:checked');
    const errorEl = document.getElementById('product-selection-error');
    const firstFieldset = document.querySelector('form fieldset');
    const resultsArea = document.getElementById('resultsArea');
    
    if (!selectedRadio) {
        if (resultsArea) resultsArea.classList.add('hidden');
        
        // Pokaż komunikat błędu i oznacz grupę
        errorEl.classList.remove('hidden');
        errorEl.style.display = 'flex';
        firstFieldset.setAttribute('aria-invalid', 'true');
        firstFieldset.setAttribute('aria-describedby', 'product-selection-error');
        
        // Przewiń do elementu błędu (z uwzględnieniem stałego nagłówka) i ustaw fokus
        const header = document.querySelector('.app-header');
        const headerHeight = header ? header.getBoundingClientRect().height : 0;
        const targetTop = window.pageYOffset + errorEl.getBoundingClientRect().top - headerHeight - 20;
        
        window.scrollTo({ top: targetTop, behavior: 'smooth' });

        // Upewnij się, że element błędu może odebrać fokus, by czytnik ekranu ogłosił go raz
        errorEl.setAttribute('tabindex', '-1');
        errorEl.focus();

        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
        return;
    }
    
    errorEl.classList.add('hidden');
    errorEl.style.display = 'none';
    firstFieldset.removeAttribute('aria-invalid');
    firstFieldset.removeAttribute('aria-describedby');
    
    // Walidacja wymaganych pól
    const productNameInput = document.getElementById('wizard-product-name');
    const productDescInput = document.getElementById('wizard-product-desc');
    const auditorInput = document.getElementById('wizard-auditor-name');
    
    const productNameError = document.getElementById('product-name-error');
    const productDescError = document.getElementById('product-desc-error');
    const auditorError = document.getElementById('auditor-name-error');
    
    const productName = productNameInput?.value?.trim() || '';
    const productDesc = productDescInput?.value?.trim() || '';
    const auditor = auditorInput?.value?.trim() || '';
    
    let hasErrors = false;
    const header = document.querySelector('.app-header');
    const headerHeight = header ? header.getBoundingClientRect().height : 0;
    
    // Sprawdź nazwę produktu (przy przywracaniu kopii lub pliku pola tekstowe nie są wymagane)
    if (!productName && !restoringAssessment) {
        hasErrors = true;
        productNameError.classList.remove('hidden');
        productNameError.style.display = 'flex';
        productNameInput.setAttribute('aria-invalid', 'true');
        productNameInput.setAttribute('aria-describedby', 'product-name-error');
    } else {
        productNameError.classList.add('hidden');
        productNameError.style.display = 'none';
        productNameInput.removeAttribute('aria-invalid');
        productNameInput.removeAttribute('aria-describedby');
    }
    
    // Sprawdź opis produktu
    if (!productDesc && !restoringAssessment) {
        hasErrors = true;
        productDescError.classList.remove('hidden');
        productDescError.style.display = 'flex';
        productDescInput.setAttribute('aria-invalid', 'true');
        productDescInput.setAttribute('aria-describedby', 'product-desc-error');
    } else {
        productDescError.classList.add('hidden');
        productDescError.style.display = 'none';
        productDescInput.removeAttribute('aria-invalid');
        productDescInput.removeAttribute('aria-describedby');
    }
    
    // Sprawdź imię i nazwisko oceniającego
    if (!auditor && !restoringAssessment) {
        hasErrors = true;
        auditorError.classList.remove('hidden');
        auditorError.style.display = 'flex';
        auditorInput.setAttribute('aria-invalid', 'true');
        auditorInput.setAttribute('aria-describedby', 'auditor-name-error');
    } else {
        auditorError.classList.add('hidden');
        auditorError.style.display = 'none';
        auditorInput.removeAttribute('aria-invalid');
        auditorInput.removeAttribute('aria-describedby');
    }
    
    if (hasErrors) {
        if (resultsArea) resultsArea.classList.add('hidden');
        
        // Określ, które pole ma błąd (pierwsze z błędem)
        let firstInputWithError = null;
        if (!productName) {
            firstInputWithError = productNameInput;
        } else if (!productDesc) {
            firstInputWithError = productDescInput;
        } else if (!auditor) {
            firstInputWithError = auditorInput;
        }
        
        const targetTop = window.pageYOffset + firstInputWithError.getBoundingClientRect().top - headerHeight - 20;
        window.scrollTo({ top: targetTop, behavior: 'smooth' });
        
        // Ustaw fokus na polu (nie na komunikacie błędu)
        firstInputWithError.focus();
        
        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
        return;
    }
    
    const selectedProduct = selectedRadio.value;
    const productFullName = productDictionary[selectedProduct] || selectedProduct;

    const resultsContent = document.getElementById('resultsContent');
    resultsContent.innerHTML = `
        <div id="requirementsList"></div>
    `;
    
    const list = document.getElementById('requirementsList');
    const selectedNameDisplay = document.getElementById('selectedProductName');
    document.getElementById('selectedProductValue').textContent = productFullName;
    
    if (resultsArea) {
        resultsArea.classList.remove('hidden');
        resultsArea.setAttribute('data-selected-product', selectedProduct);
    }

    // Aktualizuj tytuł strony po odświeżeniu raportu
    setPageTitle(`Arkusz oceny: ${productFullName}`);
    if (resultsArea) resultsArea.setAttribute('data-product-name', productFullName);
    
    let currentCategory = '';
    let art19Container = null; // Track Art. 19 container for requirements
    
    matrixData.forEach(item => {
        let productClausesRaw = item.product_mappings[selectedProduct];
        
        const isProductDefault = selectedProduct === 'default';
        const isArt19 = item.article && item.article.includes('Art. 19');
        
        // W nowym modelu productClausesRaw jest null jeśli produkt nie jest przypisany.
        // Pusty ciąg znaków ("") oznacza przypisanie tylko klauzuli legal_id.
        if (isProductDefault || productClausesRaw !== null) {
            const cleanCategory = item.category.trim();
            if (cleanCategory !== currentCategory) {
                const h3 = document.createElement('h2');   // pod h1 z nazwą produktu
                h3.className = 'category-header';
                h3.innerHTML = `<span aria-hidden="true">${cleanCategory}</span><span class="sr-only">${expandLegal(cleanCategory)}</span>`;
                list.appendChild(h3);
                
                // Dodaj opis z przełącznikiem dla Art. 19 jeśli wymagany
                if (item.description || isArt19) {
                    const descDiv = document.createElement('div');
                    descDiv.className = 'category-description';
                    let statusAnnouncement = null; // Declare here so it's available for use later
                    
                    if (item.description) {
                        const descText = document.createElement('p');
                        descText.textContent = item.description;
                        descDiv.appendChild(descText);
                    }
                    
                    // Dodaj przełącznik toggle dla Art. 19 wewnątrz opisu
                    if (isArt19) {
                        const switchId = `art19-switch-${Math.random().toString(36).substr(2, 9)}`;
                        const label = document.createElement('label');
                        label.className = 'art19-switch-label';
                        label.setAttribute('for', switchId);
                        
                        const checkbox = document.createElement('input');
                        checkbox.type = 'checkbox';
                        checkbox.id = switchId;
                        checkbox.setAttribute('role', 'switch');
                        // Używamy natywnego stanu checked; aria-checked jest implicitnie mapowane z 'checked' dla role="switch" na input[type="checkbox"]
                        
                        const labelText = document.createElement('span');
                        labelText.textContent = 'Skontroluj wymagania artykułu 19';
                        
                        label.appendChild(checkbox);
                        label.appendChild(labelText);
                        descDiv.appendChild(label);
                        
                        // Utwórz kontener dla wymagań Art. 19 (PO opisie, nie wewnątrz)
                        art19Container = document.createElement('div');
                        art19Container.className = 'art19-requirements-container';
                        art19Container.style.display = 'none';
                        art19Container.setAttribute('data-art19-container', 'true');
                        
                        // Utwórz ogłoszenie statusu dla czytników ekranu
                        statusAnnouncement = document.createElement('div');
                        statusAnnouncement.setAttribute('role', 'status');
                        statusAnnouncement.setAttribute('aria-live', 'polite');
                        statusAnnouncement.setAttribute('aria-atomic', 'true');
                        statusAnnouncement.className = 'sr-only';
                        statusAnnouncement.dataset.art19Status = switchId;
                        
                        // Zachowaj referencję na checkbox, by była dostępna w obsłudze zdarzeń
                        checkbox.dataset.art19ContainerId = switchId;
                        
                        // Toggle handler
                        checkbox.addEventListener('change', (e) => {
                            const container = list.querySelector(`[data-art19-container="true"]`);
                            const status = list.querySelector(`[data-art19-status="${switchId}"]`);
                            if (container && status) {
                                if (e.target.checked) {
                                    container.style.display = 'block';
                                    status.textContent = 'Załadowano listę wymagań dla artykułu 19';
                                } else {
                                    container.style.display = 'none';
                                    status.textContent = 'Ukryto listę wymagań dla artykułu 19';
                                }
                            }
                        });
                    }
                    
                    list.appendChild(descDiv);
                    
                    // Dodaj ogłoszenie statusu i kontener po opisie (dla Art. 19)
                    if (isArt19 && art19Container && statusAnnouncement) {
                        list.appendChild(statusAnnouncement);
                        list.appendChild(art19Container);
                    }
                }
                
                currentCategory = cleanCategory;
            }

            // Pomocnik do renderowania list w bieżącym zakresie
            const renderBlocksFromDictionary = (arr, clauseId = '') => {
                if (!arr || arr.length === 0) return '';

                // Rozdziel łańcuchy i obiekty testowe; obiekty testowe renderuj jako interaktywne karty
                const parts = [];
                let stringBuf = [];
                let testItemIndex = 0;

                // Grupy testów (pole „group”, np. wytyczna WCAG): kolejne testy o tej samej grupie trafiają do jednego bloku z licznikiem
                const groupTotals = {};
                arr.forEach(it => { if (it && typeof it === 'object' && it.type === 'test' && it.group) groupTotals[it.group] = (groupTotals[it.group] || 0) + 1; });
                const groupNames = Object.keys(groupTotals);
                let openGroup = null;
                const closeGroup = () => { if (openGroup !== null) { parts.push('</div></details>'); openGroup = null; } };
                if (groupNames.length > 1) {
                    const total = groupNames.reduce((n, g) => n + groupTotals[g], 0);
                    parts.push(renderTestToolbar(clauseId, total));
                }

                const flushStrings = () => {
                    if (stringBuf.length === 0) return;
                    closeGroup();
                    let content = stringBuf.join('\n');
                    if (W.fixOrphans) content = W.fixOrphans(content);
                    if (W.parseMarkdown) content = W.parseMarkdown(content);
                    const trimmed = content.trim();
                    if (trimmed && !trimmed.startsWith('<h') && !trimmed.startsWith('<ul') && !trimmed.startsWith('<ol') && !trimmed.startsWith('<p')) {
                        parts.push(`<p>${content}</p>`);
                    } else {
                        parts.push(content);
                    }
                    stringBuf = [];
                };

                arr.forEach((item, idx) => {
                    if (item && typeof item === 'object' && item.type === 'test') {
                        flushStrings();
                        if ((item.group || null) !== openGroup) closeGroup();
                        if (item.group && openGroup === null) {
                            parts.push(renderTestGroupStart(item.group, groupTotals[item.group]));
                            openGroup = item.group;
                        }
                        parts.push(renderTestCard(clauseId, item, testItemIndex));
                        testItemIndex++;
                    } else {
                        stringBuf.push(String(item));
                    }
                });
                flushStrings();
                closeGroup();

                return parts.join('\n');
            };

            const article = document.createElement('article');
            article.className = 'requirement-row';
            article.tabIndex = -1;
            article.setAttribute('aria-label', `Wymaganie: ${item.article} — ${item.requirement}`);
            const safeArticleId = item.article.replace(/[^a-z0-9]/gi, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
            
            if (isProductDefault && (!productClausesRaw || !productClausesRaw.trim())) {
                // Agregacja wszystkich klauzul z product_mappings jako fallback
                const allClauses = Object.values(item.product_mappings || {})
                    .join(';')
                    .split(';')
                    .map(c => c.trim())
                    .filter(Boolean);
                productClausesRaw = [...new Set(allClauses)].join('; ');
            }

            const clauses = (productClausesRaw || '').split(';').map(c => c.trim()).filter(c => c);
            
            // Automatycznie dodaj klauzulę prawną z m.legal_id jeśli istnieje
            if (item.legal_id && !clauses.includes(item.legal_id)) {
                clauses.unshift(item.legal_id);
            }

            const legalIds = [...new Set(clauses.filter(c => c.startsWith('U.') || c.startsWith('A')))];
            const cClauses = clauses.filter(c => c.startsWith('C.') && dictionaryData[c]);

            // Renderowanie "Jak to rozumieć?" (procedury)
            const procedureHtml = legalIds.map(id => {
                const data = dictionaryData[id.trim()];
                if (!data || !data.procedure || data.procedure.length === 0) return '';
                return renderBlocksFromDictionary(data.procedure);
            }).join('').trim();

            // Renderowanie "Jak sprawdzić?" (checklisty)
            const checklistHtml = legalIds.map(id => {
                const data = dictionaryData[id.trim()];
                if (!data || !data.checklist || data.checklist.length === 0) return '';
                
                return `
                <div class="detailed-checklist-container">
                    ${renderBlocksFromDictionary(data.checklist, id.trim())}
                </div>`;
            }).join('').trim();

            // Renderowanie warunków wstępnych
            const preconditionsHtml = legalIds.map(id => {
                const data = dictionaryData[id.trim()];
                if (!data || !data.preconditions || data.preconditions.length === 0) return '';
                return renderBlocksFromDictionary(data.preconditions);
            }).join('').trim();

            const cHtml = renderRelatedClauses(cClauses);

            article.innerHTML = `
                <h3 class="requirement-id">
                    <span aria-hidden="true">${item.article}</span>
                    <span class="sr-only">${expandLegal(item.article)}</span>
                </h3>
                
                <p class="requirement-text">${W.parseMarkdown ? W.parseMarkdown(item.requirement) : item.requirement}</p>
                
                ${preconditionsHtml ? collapsibleInterpretation('preconditions', safeArticleId, 'Warunki wstępne', item.article, preconditionsHtml) : ''}
                
                ${procedureHtml ? collapsibleInterpretation('procedure', safeArticleId, 'Jak to rozumieć?', item.article, procedureHtml) : ''}

                ${cHtml ? collapsibleInterpretation('norm', safeArticleId, 'Powiązane klauzule EN 301 549', item.article, cHtml) : ''}

                ${checklistHtml ? disclosureSection({ kind: 'how-to-test', key: safeArticleId, label: 'Jak sprawdzić?', sr: `dla ${expandLegal(item.article)}`, bodyHtml: checklistHtml, open: true }) : ''}


                <section class="assessment-section">
                    <fieldset aria-describedby="test-summary-${safeArticleId}">
                        <legend class="assessment-legend"><span>Ocena spełnienia wymagania dla ${item.article}</span><span class="requirement-status-badge" data-status="none" aria-hidden="true">Brak oceny</span></legend>
                        <div class="test-summary-assessment" id="test-summary-${safeArticleId}"></div>
                        
                        <label for="status-compliant-${safeArticleId}">
                            <input type="radio" id="status-compliant-${safeArticleId}" name="status-${safeArticleId}" value="compliant">
                            Spełnione
                        </label>
                        
                        <label for="status-non-compliant-${safeArticleId}">
                            <input type="radio" id="status-non-compliant-${safeArticleId}" name="status-${safeArticleId}" value="non-compliant">
                            Niespełnione
                        </label>
                        
                        <label for="status-na-${safeArticleId}">
                            <input type="radio" id="status-na-${safeArticleId}" name="status-${safeArticleId}" value="not-applicable">
                            Nie dotyczy
                        </label>

                        <p class="assessment-hint" id="hint-${safeArticleId}" hidden></p>
                    </fieldset>

                    <fieldset class="na-reason" id="na-reason-${safeArticleId}" tabindex="-1" hidden aria-describedby="na-reason-error-${safeArticleId}">
                        <legend>Powód oceny „Nie dotyczy” (wymagany)<span class="sr-only"> dla ${item.article}</span></legend>
                        <p class="na-reason-error" id="na-reason-error-${safeArticleId}" hidden></p>
                        ${NA_REASONS.map(r => `
                        <label for="na-reason-${r.id}-${safeArticleId}">
                            <input type="radio" id="na-reason-${r.id}-${safeArticleId}" name="na-reason-${safeArticleId}" value="${r.id}">
                            ${r.label}
                        </label>`).join('')}
                        <div class="na-reason-other" hidden>
                            <label for="na-reason-text-${safeArticleId}">Opisz powód</label>
                            <input type="text" id="na-reason-text-${safeArticleId}" name="na-reason-text-${safeArticleId}" autocomplete="off">
                        </div>
                    </fieldset>

                    <label for="comment-${safeArticleId}"><span class="comment-label-text">Komentarz</span></label>
                    <textarea id="comment-${safeArticleId}" name="comment-${safeArticleId}"></textarea>

                    <div class="assessment-discrepancy" id="discrepancy-${safeArticleId}" hidden>
                        ${DISCREPANCY_ICON}
                        <span class="assessment-discrepancy-text"></span>
                    </div>
                </section>
            `;
            
            // Dla Art. 19 dodaj do kontenera, w pozostałych przypadkach do listy
            const targetContainer = isArt19 && art19Container ? art19Container : list;
            targetContainer.appendChild(article);
            
            // Oznacz linki otwierające się w nowej karcie (wizualnie CSS + tekst dla SR)
            indicateNewTabLinks(article);
            // Upewnij się, że przyciski clause-tag w dynamicznie generowanym article są wzbogacone
            try { enhanceClauseTagsWizard(article); } catch (e) { /* ignore */ }
        }
    });
    
    document.getElementById('resultsArea').classList.remove('hidden');
    
    // Event delegation: aktualizuj podsumowanie testów przy każdej zmianie oceny testu
    list.addEventListener('change', (e) => {
        if (e.target.type === 'radio' && e.target.name &&
            (e.target.name.startsWith('test-status-') || e.target.name.startsWith('status-') || e.target.name.startsWith('na-reason-'))) {
            const row = e.target.closest('.requirement-row');
            if (row) updateRequirementAssessmentUI(row, { announce: true });
        }
    });
    // Opis „innego powodu”: błąd znika po wpisaniu
    list.addEventListener('input', (e) => {
        if (e.target.matches && e.target.matches('input[name^="na-reason-text-"]')) {
            const row = e.target.closest('.requirement-row');
            if (row) updateRequirementAssessmentUI(row);
        }
    });
    // Uzasadnienie oceny: błąd po opuszczeniu pustego pola, zdjęcie błędu po uzupełnieniu
    list.addEventListener('focusout', (e) => {
        if (e.target.matches && e.target.matches('.assessment-section textarea[name^="comment-"]')) {
            const row = e.target.closest('.requirement-row');
            if (row && e.target.getAttribute('aria-required') === 'true') validateRequirementJustification(row);
        }
    });
    list.addEventListener('input', (e) => {
        if (e.target.matches && e.target.matches('.assessment-section textarea[name^="comment-"]') &&
            e.target.getAttribute('aria-invalid') === 'true' && e.target.value.trim() !== '') {
            const row = e.target.closest('.requirement-row');
            if (row) validateRequirementJustification(row);
        }
    });
    
    // Ogłoś zakończenie generowania technologiom wspomagającym
    const announcement = document.getElementById('generation-announcement');
    announcement.textContent = "Wygenerowano arkusz dla: " + productFullName;
    
    // Zawsze generuj pustą kartę podsumowania na starcie
    generateDescriptiveSummary(true);

    // Przenieś fokus i przewiń do nagłówka wyników
    setTimeout(() => {
        // Uwzględnij wysokość stałego nagłówka, by tytuł nie znikał za nim
        const header = document.querySelector('.app-header');
        const headerOffset = header ? header.getBoundingClientRect().height : 0;
        const top = selectedNameDisplay.getBoundingClientRect().top + window.pageYOffset - headerOffset - 8;
        window.scrollTo({ top, behavior: 'smooth' });
        // Ustaw fokus po przewinęciu; preventScroll zapobiega skokowi
        // (nie odbieramy fokusu, jeśli użytkownik w międzyczasie sam go przeniósł, np. zwinął panel)
        setTimeout(() => {
            const ae = document.activeElement;
            if (!ae || ae === document.body || ae.closest('#setup-section')) selectedNameDisplay.focus({ preventScroll: true });
        }, 100);
        // Wyczyść ogłoszenie po odczytaniu, by można było wyzwolić ponownie
        setTimeout(() => { announcement.textContent = ""; }, 800);
    }, 50);
};

(async () => {
    try {
        const [mapping, summaries] = await Promise.all([loadMapping(), loadJson('summaries.json'), commonReady]);
        productDictionary = mapping.products;
        summaryTemplates = summaries;

        populateRadioList();
        // Przycisk zawsze aktywny — walidacja odbywa się przy submicie
        document.getElementById('generateBtn').disabled = false;

        setupWizardSave();
        setupSummaryButton();
        setupHero();
        // Kopia robocza: obsługa niezapisanych zmian i przywracania (pyta użytkownika)
        if (window.Session) Session.init();
    } catch (err) {
        console.error('Błąd podczas inicjalizacji:', err);
    }
})();
