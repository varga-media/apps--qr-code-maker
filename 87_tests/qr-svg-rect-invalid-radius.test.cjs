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
        section('function trimNumber(', 'function svgCircle('),
        sandbox,
    );
    return sandbox;
}

test('svgRect treats negative and non-finite radii as 0 instead of rounding with Infinity', () => {
    const sandbox = loadSandbox();
    for (const badRadius of [-10, NaN, undefined, null, Infinity, -Infinity]) {
        assert.equal(
            sandbox.svgRect(10, 20, 30, 40, badRadius, '#111827'),
            '<rect x="10" y="20" width="30" height="40" fill="#111827"/>',
            `svgRect should omit rx/ry for radius=${String(badRadius)}`,
        );
    }
});

test('svgRect preserves valid positive radii and clamps oversized finite radii to half the shorter side', () => {
    const sandbox = loadSandbox();
    assert.equal(
        sandbox.svgRect(10, 20, 30, 40, 0, '#111827'),
        '<rect x="10" y="20" width="30" height="40" fill="#111827"/>',
    );
    assert.equal(
        sandbox.svgRect(10, 20, 30, 40, 5, '#111827'),
        '<rect x="10" y="20" width="30" height="40" rx="5" ry="5" fill="#111827"/>',
    );
    assert.equal(
        sandbox.svgRect(10, 20, 30, 40, 50, '#111827'),
        '<rect x="10" y="20" width="30" height="40" rx="15" ry="15" fill="#111827"/>',
    );
});
