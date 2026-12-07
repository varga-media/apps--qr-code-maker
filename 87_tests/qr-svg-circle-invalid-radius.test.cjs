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
        [
            section('function trimNumber(', 'function svgRect('),
            section('function svgCircle(', 'function svgModule('),
        ].join('\n'),
        sandbox,
    );
    return sandbox;
}

test('svgCircle returns empty string for negative, zero, and non-finite radii', () => {
    const sandbox = loadSandbox();
    for (const badRadius of [-5, 0, NaN, undefined, null, Infinity, -Infinity]) {
        assert.equal(
            sandbox.svgCircle(10, 20, badRadius, '#111827'),
            '',
            `svgCircle should return empty string for radius=${String(badRadius)}`,
        );
    }
});

test('svgCircle preserves valid positive radii identically', () => {
    const sandbox = loadSandbox();
    assert.equal(
        sandbox.svgCircle(15, 25, 8, '#111827'),
        '<circle cx="15" cy="25" r="8" fill="#111827"/>',
    );
});
