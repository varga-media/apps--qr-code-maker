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

function loadWifiSandbox(opts = {}) {
    const ssid = 'ssid' in opts ? opts.ssid : 'StudioNet';
    const security = 'security' in opts ? opts.security : 'WPA';
    const password = 'password' in opts ? opts.password : 'secret123';
    const hidden = 'hidden' in opts ? opts.hidden : false;
    const sandbox = vm.createContext({
        TextEncoder,
        WIFI_SECURITY_MODES: new Set(['WPA', 'WEP', 'nopass']),
        WPA_PASSPHRASE_BYTE_LIMIT: 63,
        qrTextEncoder: new TextEncoder(),
        wifiSsid: { value: ssid },
        wifiSecurity: { value: security },
        wifiPassword: { value: password },
        wifiHidden: { checked: hidden },
    });
    vm.runInContext(
        section('// --- Input Sanitization ---', '// --- File Upload Validation ---') +
        section('function getWifiInput(', 'function getEmailInput('),
        sandbox,
    );
    return sandbox;
}

test('getWifiInput rejects non-string wifiSsid instead of stringifying objects or numbers', () => {
    for (const badSsid of [null, undefined, 123, {}]) {
        const sandbox = loadWifiSandbox({ ssid: badSsid, password: 'secret123' });
        const res = sandbox.getWifiInput();
        assert.equal(res.payload, null, String(badSsid));
        assert.match(res.hint, /SSID/);
    }
});

test('getWifiInput rejects non-string wifiPassword instead of stringifying objects or numbers', () => {
    for (const badPassword of [null, undefined, 123, {}]) {
        const sandbox = loadWifiSandbox({ ssid: 'StudioNet', security: 'WPA', password: badPassword });
        const res = sandbox.getWifiInput();
        assert.equal(res.payload, null, String(badPassword));
        assert.match(res.hint, /Passwort/);
    }
});

test('getWifiInput happy path encodes valid SSID and password', () => {
    const sandbox = loadWifiSandbox({
        ssid: 'Studio;Net',
        security: 'WPA',
        password: 'pass:word',
        hidden: true,
    });
    const res = sandbox.getWifiInput();
    assert.equal(res.payload, 'WIFI:T:WPA;S:Studio\\;Net;P:pass\\:word;H:true;;');
});
