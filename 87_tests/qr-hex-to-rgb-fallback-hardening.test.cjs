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

function loadHexToRgbSandbox() {
    const sandbox = vm.createContext({});
    vm.runInContext(
        section('function hexToRgb(', 'function buildEps('),
        sandbox,
    );
    return sandbox;
}

test('hexToRgb handles null, non-string, empty, or malformed fallback without throwing or returning NaN', () => {
    const { hexToRgb } = loadHexToRgbSandbox();
    for (const badFallback of [null, 123, {}, '', 'not-a-color', '#12']) {
        const rgb = hexToRgb('invalid', badFallback);
        assert.deepEqual({ ...rgb }, { r: 0, g: 0, b: 0 }, `fallback=${String(badFallback)}`);
    }
});

test('hexToRgb preserves valid hex and valid fallback behavior', () => {
    const { hexToRgb } = loadHexToRgbSandbox();
    assert.deepEqual({ ...hexToRgb('#ff8000') }, { r: 1, g: 128 / 255, b: 0 });
    assert.deepEqual({ ...hexToRgb('  #0f8  ') }, { r: 0, g: 1, b: 0x88 / 255 });
    assert.deepEqual({ ...hexToRgb(null, '  #fff  ') }, { r: 1, g: 1, b: 1 });
    assert.deepEqual({ ...hexToRgb(undefined) }, { r: 0, g: 0, b: 0 });
});
