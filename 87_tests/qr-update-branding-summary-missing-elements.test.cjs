const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const scriptSource = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');

function section(startMarker, endMarker) {
    const start = scriptSource.indexOf(startMarker);
    const end = scriptSource.indexOf(endMarker, start + startMarker.length);
    assert.notEqual(start, -1, `Missing start marker: ${startMarker}`);
    assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
    return scriptSource.slice(start, end);
}

function loadUpdateBrandingSummary(brandingSummary, logoEnabled, uploadedLogo, useBadge, badgeText) {
    const sandbox = vm.createContext({ brandingSummary, logoEnabled, uploadedLogo, useBadge, badgeText });
    vm.runInContext(
        section('function updateBrandingSummary(', 'function updateEccNote('),
        sandbox,
    );
    return sandbox.updateBrandingSummary;
}

test('updateBrandingSummary handles missing DOM elements without throwing', () => {
    const cases = [
        [null, null, null, null, null, null],
        [undefined, undefined, null, undefined, undefined, null],
        [null, { checked: true }, { src: 'logo' }, { checked: false }, { value: 'QR' }, null],
        [{ textContent: '' }, null, { src: 'logo' }, { checked: false }, { value: 'QR' }, 'Aus'],
        [{ textContent: '' }, { checked: false }, null, null, { value: 'QR' }, 'Aus'],
        [{ textContent: '' }, { checked: false }, null, { checked: true }, null, 'Badge "QR"'],
    ];

    for (const [brandingSummary, logoEnabled, uploadedLogo, useBadge, badgeText, expected] of cases) {
        const updateBrandingSummary = loadUpdateBrandingSummary(
            brandingSummary,
            logoEnabled,
            uploadedLogo,
            useBadge,
            badgeText,
        );
        assert.doesNotThrow(() => {
            updateBrandingSummary();
        });
        if (brandingSummary) {
            assert.equal(brandingSummary.textContent, expected);
        }
    }
});

test('updateBrandingSummary preserves valid logo, badge, and off states', () => {
    const summary = { textContent: '' };

    const updateLogo = loadUpdateBrandingSummary(summary, { checked: true }, { src: 'logo' }, { checked: true }, { value: 'LINK' });
    updateLogo();
    assert.equal(summary.textContent, 'Logo aktiv');

    const updateBadge = loadUpdateBrandingSummary(summary, { checked: false }, null, { checked: true }, { value: '  link  ' });
    updateBadge();
    assert.equal(summary.textContent, 'Badge "LINK"');

    const updateBadgeFallback = loadUpdateBrandingSummary(summary, { checked: false }, null, { checked: true }, { value: '   ' });
    updateBadgeFallback();
    assert.equal(summary.textContent, 'Badge "QR"');

    const updateOff = loadUpdateBrandingSummary(summary, { checked: false }, null, { checked: false }, { value: 'LINK' });
    updateOff();
    assert.equal(summary.textContent, 'Aus');
});
