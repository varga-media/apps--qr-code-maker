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

function loadSandbox() {
    const sandbox = vm.createContext({});
    vm.runInContext(
        section('function readNumber(', 'function escapeWifiField(') +
        section('function trimNumber(', 'function svgFinder('),
        sandbox,
    );
    return sandbox;
}

test('svgModule handles null, undefined, primitive, or missing moduleScale options without throwing TypeError', () => {
    const sandbox = loadSandbox();
    const expected = '<rect x="10.4" y="20.4" width="9.2" height="9.2" fill="#111827"/>';
    for (const badOptions of [null, undefined, 'dots', 42, {}, { moduleScale: Number.NaN }]) {
        assert.equal(
            sandbox.svgModule(10, 20, 10, badOptions, '#111827'),
            expected,
            String(badOptions),
        );
    }
});

test('svgModule preserves valid square, dots, rounded, and classy styles with valid moduleScale', () => {
    const sandbox = loadSandbox();

    assert.equal(
        sandbox.svgModule(0, 0, 10, { qrStyle: 'square', moduleScale: 0.8 }, '#000000'),
        '<rect x="1" y="1" width="8" height="8" fill="#000000"/>',
    );
    assert.equal(
        sandbox.svgModule(0, 0, 10, { qrStyle: 'dots', moduleScale: 1 }, '#000000'),
        '<circle cx="5" cy="5" r="5" fill="#000000"/>',
    );
    assert.equal(
        sandbox.svgModule(0, 0, 10, { qrStyle: 'rounded', moduleScale: 0.9 }, '#000000'),
        '<rect x="0.5" y="0.5" width="9" height="9" rx="2.52" ry="2.52" fill="#000000"/>',
    );
    assert.equal(
        sandbox.svgModule(0, 0, 10, { qrStyle: 'classy', moduleScale: 0.9 }, '#000000'),
        '<rect x="0.5" y="0.5" width="9" height="9" rx="4.32" ry="4.32" fill="#000000"/>',
    );
});
