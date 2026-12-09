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
            section('function trimNumber(', 'function svgCircle('),
        ].join('\n'),
        sandbox,
    );
    return sandbox;
}

test('svgRect returns empty string for non-finite x or y coordinates', () => {
    const sandbox = loadSandbox();
    for (const badCoord of [NaN, undefined, null, Infinity, -Infinity, '10']) {
        assert.equal(
            sandbox.svgRect(badCoord, 20, 12, 12, 2, '#111827'),
            '',
            `svgRect should return empty string for x=${String(badCoord)}`,
        );
        assert.equal(
            sandbox.svgRect(10, badCoord, 12, 12, 2, '#111827'),
            '',
            `svgRect should return empty string for y=${String(badCoord)}`,
        );
    }
});

test('svgRect preserves valid finite coordinates and positive dimensions identically', () => {
    const sandbox = loadSandbox();
    assert.equal(
        sandbox.svgRect(0, 0, 30, 40, 0, '#111827'),
        '<rect x="0" y="0" width="30" height="40" fill="#111827"/>',
    );
    assert.equal(
        sandbox.svgRect(15.5, 25.25, 30, 40, 5, '#111827'),
        '<rect x="15.5" y="25.25" width="30" height="40" rx="5" ry="5" fill="#111827"/>',
    );
});
