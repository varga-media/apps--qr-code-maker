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
        section('function isFinderZone(', 'function drawModule('),
        sandbox,
    );
    return sandbox;
}

test('isFinderZone returns false for out-of-bounds coordinates and invalid moduleCount', () => {
    const { isFinderZone } = loadSandbox();
    assert.equal(isFinderZone(-1, 0, 21), false);
    assert.equal(isFinderZone(0, -1, 21), false);
    assert.equal(isFinderZone(-1, -1, 21), false);
    assert.equal(isFinderZone(0, 21, 21), false);
    assert.equal(isFinderZone(21, 0, 21), false);
    assert.equal(isFinderZone(0, 0, 0), false);
    assert.equal(isFinderZone(0, 0, 10), false);
    assert.equal(isFinderZone(0, 0, -21), false);
    assert.equal(isFinderZone(0, 0, NaN), false);
    assert.equal(isFinderZone(0, 0, null), false);
    assert.equal(isFinderZone(0, 0, undefined), false);
    assert.equal(isFinderZone(1.5, 0, 21), false);
    assert.equal(isFinderZone(0, 1.5, 21), false);
    assert.equal(isFinderZone(0, 0, 21.5), false);
});

test('isFinderZone preserves valid finder and non-finder coordinates identically', () => {
    const { isFinderZone } = loadSandbox();
    // Top-left finder (0..6, 0..6)
    assert.equal(isFinderZone(0, 0, 21), true);
    assert.equal(isFinderZone(6, 6, 21), true);
    // Top-right finder (0..6, 14..20)
    assert.equal(isFinderZone(0, 14, 21), true);
    assert.equal(isFinderZone(6, 20, 21), true);
    // Bottom-left finder (14..20, 0..6)
    assert.equal(isFinderZone(14, 0, 21), true);
    assert.equal(isFinderZone(20, 6, 21), true);
    // Bottom-right corner is NOT a finder
    assert.equal(isFinderZone(14, 14, 21), false);
    assert.equal(isFinderZone(20, 20, 21), false);
    // Center and separator cells are NOT finders
    assert.equal(isFinderZone(7, 7, 21), false);
    assert.equal(isFinderZone(10, 10, 21), false);
    assert.equal(isFinderZone(0, 7, 21), false);
    assert.equal(isFinderZone(7, 0, 21), false);
});
