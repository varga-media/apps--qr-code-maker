const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const start = source.indexOf('// --- Input Sanitization ---');
const middle = source.indexOf('// --- File Upload Validation ---', start);
const inputStart = source.indexOf('// --- QR Code Input Extraction ---');
const inputEnd = source.indexOf('// --- QR Code Rendering ---', inputStart);

function build(password) {
    const sandbox = vm.createContext({
        TextEncoder,
        qrTextEncoder: new TextEncoder(),
        wifiSsid: { value: 'Office' },
        wifiPassword: { value: password },
        wifiSecurity: { value: 'WEP' },
        wifiHidden: { checked: false },
    });
    vm.runInContext(source.slice(start, middle) + source.slice(inputStart, inputEnd), sandbox);
    return sandbox.getWifiInput();
}

test('oversized WEP keys report the byte limit while valid WEP keys remain accepted', () => {
    const oversized = build('x'.repeat(65));
    assert.equal(oversized.payload, null);
    assert.match(oversized.hint, /64 UTF-8-Bytes/);
    assert.equal(build('abcde').payload, 'WIFI:T:WEP;S:Office;P:abcde;H:false;;');
});
