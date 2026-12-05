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

function loadLinkSandbox(qrTextValue) {
    const sandbox = vm.createContext({
        currentTab: 'link',
        qrText: { value: qrTextValue },
        plainText: { value: '' },
        customPayload: { value: '' },
    });
    vm.runInContext(
        section('// --- Input Sanitization ---', '// --- File Upload Validation ---') +
        section('// --- QR Code Input Extraction ---', '// --- QR Code Rendering ---'),
        sandbox,
    );
    return sandbox;
}

test('getInputResult handles null, undefined, or non-string qrText.value without throwing TypeError', () => {
    for (const badValue of [null, undefined, 12345, {}]) {
        const sandbox = loadLinkSandbox(badValue);
        const res = sandbox.getInputResult();
        assert.equal(res.payload, null, String(badValue));
        assert.equal(res.hint, 'Gib eine URL oder einen Text ein.');
    }
});

test('getInputResult happy path trims valid link URL on link tab', () => {
    const sandbox = loadLinkSandbox('  https://varga.media  ');
    const res = sandbox.getInputResult();
    assert.equal(res.payload, 'https://varga.media');
});
