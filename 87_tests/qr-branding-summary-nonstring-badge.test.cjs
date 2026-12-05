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

function loadBrandingSummarySandbox(badgeTextValue) {
    const sandbox = vm.createContext({
        logoEnabled: { checked: false },
        uploadedLogo: null,
        useBadge: { checked: true },
        badgeText: { value: badgeTextValue },
        brandingSummary: { textContent: '' },
    });
    vm.runInContext(
        section('function updateBrandingSummary() {', 'function updateEccNote() {'),
        sandbox,
    );
    return sandbox;
}

test('updateBrandingSummary handles null, undefined, or non-string badgeText.value without throwing TypeError', () => {
    for (const badValue of [null, undefined, 12345, {}]) {
        const sandbox = loadBrandingSummarySandbox(badValue);
        sandbox.updateBrandingSummary();
        assert.equal(sandbox.brandingSummary.textContent, 'Badge "QR"', String(badValue));
    }
});

test('updateBrandingSummary falls back to Badge "QR" for whitespace-only badgeText.value', () => {
    const sandbox = loadBrandingSummarySandbox('   ');
    sandbox.updateBrandingSummary();
    assert.equal(sandbox.brandingSummary.textContent, 'Badge "QR"');
});

test('updateBrandingSummary happy path trims and uppercases valid badgeText.value', () => {
    const sandbox = loadBrandingSummarySandbox('  varga  ');
    sandbox.updateBrandingSummary();
    assert.equal(sandbox.brandingSummary.textContent, 'Badge "VARGA"');
});
