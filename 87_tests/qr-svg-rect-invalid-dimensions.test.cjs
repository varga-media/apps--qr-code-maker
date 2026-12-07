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

test('svgRect returns empty string for negative, zero, and non-finite width or height', () => {
    const sandbox = loadSandbox();
    for (const badDim of [-5, 0, NaN, undefined, null, Infinity, -Infinity]) {
        assert.equal(
            sandbox.svgRect(10, 20, badDim, 12, 2, '#111827'),
            '',
            `svgRect should return empty string for width=${String(badDim)}`,
        );
        assert.equal(
            sandbox.svgRect(10, 20, 12, badDim, 2, '#111827'),
            '',
            `svgRect should return empty string for height=${String(badDim)}`,
        );
    }
});

test('svgRect preserves valid positive dimensions identically', () => {
    const sandbox = loadSandbox();
    assert.equal(
        sandbox.svgRect(10, 20, 30, 40, 0, '#111827'),
        '<rect x="10" y="20" width="30" height="40" fill="#111827"/>',
    );
    assert.equal(
        sandbox.svgRect(10, 20, 30, 40, 5, '#111827'),
        '<rect x="10" y="20" width="30" height="40" rx="5" ry="5" fill="#111827"/>',
    );
});
