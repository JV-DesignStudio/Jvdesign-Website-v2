/* Downloads hub search + filters (A3351). */
(function () {
    'use strict';

    var search = document.getElementById('dlSearch');
    var formatSel = document.getElementById('dlFormat');
    var countEl = document.getElementById('dlCount');
    var empty = document.getElementById('dlEmpty');
    var clearBtn = document.getElementById('dlClear');
    var chips = Array.prototype.slice.call(document.querySelectorAll('.dl-chip-filter'));
    var cards = Array.prototype.slice.call(document.querySelectorAll('.dl-card'));
    var sections = Array.prototype.slice.call(document.querySelectorAll('.dl-section'));
    var subgroups = Array.prototype.slice.call(document.querySelectorAll('.dl-subgroup'));

    if (!search || !cards.length) return;

    var activeCat = 'all';
    var activeFormat = 'all';

    function apply() {
        var q = search.value.trim().toLowerCase();
        var shown = 0;

        cards.forEach(function (card) {
            var okCat = activeCat === 'all' || card.getAttribute('data-cat') === activeCat;
            var okFormat = activeFormat === 'all' || card.getAttribute('data-format') === activeFormat;
            var okQuery = !q || (card.getAttribute('data-search') || '').indexOf(q) !== -1;
            var show = okCat && okFormat && okQuery;
            card.hidden = !show;
            if (show) shown++;
        });

        subgroups.forEach(function (group) {
            group.hidden = !group.querySelector('.dl-card:not([hidden])');
        });
        sections.forEach(function (section) {
            section.hidden = !section.querySelector('.dl-card:not([hidden])');
        });

        if (countEl) countEl.textContent = String(shown);
        if (empty) empty.hidden = shown !== 0;
    }

    function setCat(cat) {
        activeCat = cat;
        chips.forEach(function (chip) {
            var on = chip.getAttribute('data-cat') === cat;
            chip.classList.toggle('is-active', on);
            chip.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
    }

    chips.forEach(function (chip) {
        chip.addEventListener('click', function () {
            setCat(chip.getAttribute('data-cat') || 'all');
            apply();
        });
    });

    if (formatSel) {
        formatSel.addEventListener('change', function () {
            activeFormat = formatSel.value || 'all';
            apply();
        });
    }

    search.addEventListener('input', apply);

    if (clearBtn) {
        clearBtn.addEventListener('click', function () {
            search.value = '';
            activeFormat = 'all';
            if (formatSel) formatSel.value = 'all';
            setCat('all');
            apply();
            search.focus();
        });
    }

    apply();
})();
