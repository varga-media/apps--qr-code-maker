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

function loadScanCheckSandbox() {
    const sandbox = vm.createContext({
        Math,
        Number,
        Object,
        ECC_CAPACITY: { L: 7, M: 15, Q: 25, H: 30 },
    });
    vm.runInContext(
        [
            section('function hasValidLogoDimensions(', 'function normalizeHexColor('),
            section('function getCenterDecoration(', 'function cellIntersectsRect('),
            section('function hexToRgb(', 'function buildEps('),
            section('function relativeLuminance(', '// --- Live Rendering ---'),
        ].join('\n'),
        sandbox,
    );
    return sandbox;
}

test('runScanCheck handles null, undefined, and non-object options without throwing TypeError', () => {
    const sandbox = loadScanCheckSandbox();
    for (const invalidOptions of [null, undefined, 'invalid', 42]) {
        const warnings = sandbox.runScanCheck(100, invalidOptions, 'M', 25);
        assert.ok(Array.isArray(warnings));
        assert.equal(warnings.length, 1);
        assert.match(warnings[0], /Kontrast ist gering/);
    }

    const largePayloadWarnings = sandbox.runScanCheck(1200, null, 'M', 25);
    assert.equal(largePayloadWarnings.length, 2);
    assert.match(largePayloadWarnings[1], /Sehr viele Daten/);
});

test('runScanCheck preserves valid options behavior for contrast, gradient, transparent background, and decoration', () => {
    const sandbox = loadScanCheckSandbox();

    const clean = sandbox.runScanCheck(100, {
        fgColor: '#111827',
        bgColor: '#ffffff',
        transparentBackground: false,
        useGradient: false,
        logo: null,
        useBadge: false,
        outputSize: 512,
        quietZone: 4,
    }, 'M', 25);
    assert.deepEqual(Array.from(clean), []);

    const transparentGradient = sandbox.runScanCheck(100, {
        fgColor: '#111827',
        bgColor: '#000000',
        transparentBackground: true,
        useGradient: true,
        gradientColor: '#1e3a8a',
        logo: null,
        useBadge: false,
        outputSize: 512,
        quietZone: 4,
    }, 'M', 25);
    assert.deepEqual(Array.from(transparentGradient), []);

    const logoCoverageWarning = sandbox.runScanCheck(100, {
        fgColor: '#111827',
        bgColor: '#ffffff',
        transparentBackground: false,
        useGradient: false,
        logo: { naturalWidth: 200, naturalHeight: 200 },
        useBadge: false,
        logoSize: 0.35,
        outputSize: 512,
        quietZone: 4,
    }, 'L', 25);
    assert.equal(logoCoverageWarning.length, 1);
    assert.match(logoCoverageWarning[0], /Logo verdeckt viel Flaeche/);
});
