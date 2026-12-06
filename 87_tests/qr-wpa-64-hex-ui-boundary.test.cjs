const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const start = script.indexOf('// --- Input Sanitization ---');
const end = script.indexOf('// --- QR Code Rendering ---', start);
const sandbox = vm.createContext({
    qrTextEncoder: new TextEncoder(),
    wifiSsid: { value: 'Office' },
    wifiPassword: { value: '' },
    wifiSecurity: { value: 'WPA' },
    wifiHidden: { checked: false },
});
vm.runInContext(script.slice(start, end), sandbox);

test('WPA password field allows a 64-hex PSK while the validator still enforces passphrase boundaries', () => {
    const match = html.match(/<input[^>]*id="wifiPassword"[^>]*maxlength="(\d+)"/);
    assert.ok(match, 'wifiPassword input with maxlength must exist');
    assert.equal(Number(match[1]), 64);
    sandbox.wifiPassword.value = 'a'.repeat(64);
    assert.equal(sandbox.getWifiInput().payload, `WIFI:T:WPA;S:Office;P:${'a'.repeat(64)};H:false;;`);
    sandbox.wifiPassword.value = 'a'.repeat(63);
    assert.equal(sandbox.getWifiInput().payload, `WIFI:T:WPA;S:Office;P:${'a'.repeat(63)};H:false;;`);
    sandbox.wifiPassword.value = 'a'.repeat(65);
    assert.equal(sandbox.getWifiInput().payload, null);
});
