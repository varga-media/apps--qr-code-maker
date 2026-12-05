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

function loadVCardSandbox(overrides = {}) {
    const val = (k, fallback) => (k in overrides ? overrides[k] : fallback);
    const sandbox = vm.createContext({
        vcardFirst: { value: val('first', 'Max') },
        vcardLast: { value: val('last', 'Mustermann') },
        vcardOrg: { value: val('org', '') },
        vcardPhone: { value: val('phone', '+43 660 1234567') },
        vcardEmail: { value: val('email', 'max@example.com') },
        vcardUrl: { value: val('url', 'https://example.com') },
    });
    vm.runInContext(
        section('// --- Input Sanitization ---', '// --- File Upload Validation ---') +
        section('function getVCardInput(', 'function getPaypalInput('),
        sandbox,
    );
    return sandbox;
}

test('getVCardInput ignores non-string vcardEmail values instead of throwing or failing validation', () => {
    for (const badEmail of [null, undefined, 123, {}, Object.create(null)]) {
        const sandbox = loadVCardSandbox({ email: badEmail });
        const res = sandbox.getVCardInput();
        assert.ok(typeof res.payload === 'string', `Expected payload for non-string vcardEmail (${typeof badEmail})`);
        assert.match(res.payload, /^BEGIN:VCARD/);
        assert.doesNotMatch(res.payload, /^EMAIL:/m);
    }
});

test('getVCardInput happy path trims and includes valid vcardEmail', () => {
    const sandbox = loadVCardSandbox({ email: '  max@varga.media  ' });
    const res = sandbox.getVCardInput();
    assert.match(res.payload, /EMAIL:max@varga\.media\r\n/);
});
