const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const start = source.indexOf('// --- Input Sanitization ---');
const end = source.indexOf('// --- QR Code Rendering ---', start);
assert.notEqual(start, -1);
assert.notEqual(end, -1);
const builders = source.slice(start, end);

function loadWifi(password) {
    const sandbox = vm.createContext({
        qrTextEncoder: new TextEncoder(),
        wifiSsid: { value: 'Office' },
        wifiPassword: { value: password },
        wifiSecurity: { value: 'WPA' },
        wifiHidden: { checked: false },
    });
    vm.runInContext(builders, sandbox);
    return sandbox.getWifiInput();
}

test('getWifiInput accepts a valid 64-hex-character WPA PSK', () => {
    const password = 'a'.repeat(64);
    const result = loadWifi(password);
    assert.equal(result.payload, `WIFI:T:WPA;S:Office;P:${password};H:false;;`);
    assert.equal(result.hint, undefined);
});

test('getWifiInput keeps WPA passphrase boundaries and invalid 64-character values', () => {
    assert.equal(loadWifi('a'.repeat(63)).payload, `WIFI:T:WPA;S:Office;P:${'a'.repeat(63)};H:false;;`);
    assert.equal(loadWifi('g'.repeat(64)).payload, null);
    assert.equal(loadWifi('a'.repeat(65)).payload, null);
});
