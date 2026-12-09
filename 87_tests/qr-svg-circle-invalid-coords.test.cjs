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

test('svgCircle returns empty string for non-finite cx or cy coordinates', () => {
    const sandbox = loadSandbox();
    for (const badCoord of [NaN, undefined, null, Infinity, -Infinity, '10']) {
        assert.equal(
            sandbox.svgCircle(badCoord, 20, 8, '#111827'),
            '',
            `svgCircle should return empty string for cx=${String(badCoord)}`,
        );
        assert.equal(
            sandbox.svgCircle(10, badCoord, 8, '#111827'),
            '',
            `svgCircle should return empty string for cy=${String(badCoord)}`,
        );
    }
});

test('svgCircle preserves valid finite coordinates and positive radius identically', () => {
    const sandbox = loadSandbox();
    assert.equal(
        sandbox.svgCircle(0, 0, 5, '#111827'),
        '<circle cx="0" cy="0" r="5" fill="#111827"/>',
    );
    assert.equal(
        sandbox.svgCircle(15.5, 25.25, 8, '#111827'),
        '<circle cx="15.5" cy="25.25" r="8" fill="#111827"/>',
    );
});
