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

function loadRenderOptionsSandbox(badgeTextValue) {
    const sandbox = vm.createContext({
        fgColor: { value: '#111827' },
        bgColor: { value: '#ffffff' },
        colorMode: 'solid',
        gradientColor: { value: '#6c5ce7' },
        gradientType: { value: 'linear' },
        qrStyle: { value: 'squares' },
        finderStyle: { value: 'square' },
        pixelSize: { value: '512' },
        quietZone: { value: '4' },
        moduleScale: { value: '92' },
        logoEnabled: { checked: false },
        uploadedLogo: null,
        logoSize: { value: '20' },
        useBadge: { checked: true },
        badgeText: { value: badgeTextValue },
    });
    vm.runInContext(
        section('// --- Input Sanitization ---', '// --- File Upload Validation ---') +
        section('function getRenderOptions() {', 'function roundedRectPath('),
        sandbox,
    );
    return sandbox;
}

test('getRenderOptions handles null, undefined, or non-string badgeText.value without throwing TypeError', () => {
    for (const badValue of [null, undefined, 12345, {}]) {
        const sandbox = loadRenderOptionsSandbox(badValue);
        const opts = sandbox.getRenderOptions();
        assert.equal(opts.badgeText, 'QR', String(badValue));
    }
});

test('getRenderOptions falls back to QR for whitespace-only badgeText.value', () => {
    const sandbox = loadRenderOptionsSandbox('   ');
    const opts = sandbox.getRenderOptions();
    assert.equal(opts.badgeText, 'QR');
});

test('getRenderOptions happy path trims and slices valid badgeText.value to 6 chars', () => {
    const sandbox = loadRenderOptionsSandbox('  HELLO_WORLD  ');
    const opts = sandbox.getRenderOptions();
    assert.equal(opts.badgeText, 'HELLO_');
});
