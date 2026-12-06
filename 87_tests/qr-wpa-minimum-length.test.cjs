const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
function section(startMarker, endMarker) {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker, start + startMarker.length);
    assert.notEqual(start, -1, `Missing start marker: ${startMarker}`);
    assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
    return source.slice(start, end);
}
function getWifiInput(password, security = 'WPA') {
    const sandbox = vm.createContext({
        CONTROL_CHAR_RE: /[\x00-\x1f\x7f-\x9f\u2028\u2029]/,
        WIFI_SECURITY_MODES: new Set(['WPA', 'WEP', 'nopass']),
        WPA_PASSPHRASE_BYTE_LIMIT: 63,
        qrTextEncoder: new TextEncoder(),
        wifiSsid: { value: 'StudioNet' },
        wifiPassword: { value: password },
        wifiSecurity: { value: security },
        wifiHidden: { checked: false },
    });
    vm.runInContext(section('function wellFormedText(', 'function isValidIpv6Literal(')
        + section('function escapeWifiField(', 'function escapeVCardField(')
        + section('function getWifiInput(', 'function getEmailInput('), sandbox);
    return sandbox.getWifiInput();
}

test('WPA passphrases need 8 to 63 UTF-8 bytes; empty and valid boundaries stay unchanged', () => {
    for (const password of ['short', 'a界界']) {
        const result = getWifiInput(password);
        assert.equal(result.payload, null, password);
        assert.match(result.hint, /8 UTF-8-Bytes/);
    }
    assert.equal(getWifiInput('').payload, null);
    assert.match(getWifiInput('').hint, /Passwort/);
    assert.equal(getWifiInput('12345678').payload, 'WIFI:T:WPA;S:StudioNet;P:12345678;H:false;;');
    assert.equal(getWifiInput('界界aa').payload, 'WIFI:T:WPA;S:StudioNet;P:界界aa;H:false;;');
    assert.equal(getWifiInput('x'.repeat(63)).payload, `WIFI:T:WPA;S:StudioNet;P:${'x'.repeat(63)};H:false;;`);
    assert.equal(getWifiInput('abcde', 'WEP').payload, 'WIFI:T:WEP;S:StudioNet;P:abcde;H:false;;');
    assert.equal(getWifiInput('x', 'nopass').payload, 'WIFI:T:nopass;S:StudioNet;H:false;;');
});
