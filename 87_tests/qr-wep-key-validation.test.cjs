const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const sanitizationStart = source.indexOf('// --- Input Sanitization ---');
const sanitizationEnd = source.indexOf('// --- File Upload Validation ---', sanitizationStart);
const wifiStart = source.indexOf('function getWifiInput(');
const wifiEnd = source.indexOf('function getEmailInput(', wifiStart);
assert.notEqual(sanitizationStart, -1);
assert.notEqual(sanitizationEnd, -1);
assert.notEqual(wifiStart, -1);
assert.notEqual(wifiEnd, -1);

function getWifiInput(password) {
    const sandbox = vm.createContext({
        TextEncoder,
        qrTextEncoder: new TextEncoder(),
        wifiSsid: { value: 'Studio' },
        wifiPassword: { value: password },
        wifiSecurity: { value: 'WEP' },
        wifiHidden: { checked: false },
    });
    vm.runInContext(source.slice(sanitizationStart, sanitizationEnd) + '\n' + source.slice(wifiStart, wifiEnd), sandbox);
    return sandbox.getWifiInput();
}

test('getWifiInput rejects WEP keys that cannot be used by supported WEP clients', () => {
    for (const password of ['x', '123456', 'not-hex-10', 'pässw', '']) {
        const result = getWifiInput(password);
        assert.equal(result.payload, null, password);
        assert.match(result.hint, /WEP|Passwort/);
    }
});

test('getWifiInput keeps supported WEP key formats unchanged', () => {
    for (const password of ['abcde', 'abcdefghijklm', '0123456789', '0123456789abcdef0123456789', 'a;b:c']) {
        const escaped = password.replace(/[\\;,:\"]/g, '\\$&');
        assert.equal(getWifiInput(password).payload, `WIFI:T:WEP;S:Studio;P:${escaped};H:false;;`);
    }
});
