const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const scriptSource = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
function section(startMarker, endMarker) {
    const start = scriptSource.indexOf(startMarker);
    const end = scriptSource.indexOf(endMarker, start + startMarker.length);
    assert.notEqual(start, -1);
    assert.notEqual(end, -1);
    return scriptSource.slice(start, end);
}

function loadVCardSandbox(phone) {
    const sandbox = vm.createContext({
        vcardFirst: { value: 'Ada' }, vcardLast: { value: 'Lovelace' },
        vcardOrg: { value: '' }, vcardPhone: { value: phone },
        vcardEmail: { value: '' }, vcardUrl: { value: '' },
    });
    vm.runInContext(
        section('// --- Input Sanitization ---', '// --- File Upload Validation ---') +
        section('function getVCardInput(', 'function getPaypalInput('),
        sandbox,
    );
    return sandbox;
}

test('getVCardInput rejects a phone containing an unpaired UTF-16 surrogate', () => {
    const result = loadVCardSandbox('+43 660 12\uD800').getVCardInput();
    assert.equal(result.payload, null);
    assert.match(result.hint, /Telefonnummer/);
});

test('getVCardInput preserves a valid phone number', () => {
    const result = loadVCardSandbox('+43 660 1234567').getVCardInput();
    assert.match(result.payload, /TEL:\+43 660 1234567\r\n/);
});

test('getVCardInput keeps empty or non-string optional phone fields optional', () => {
    for (const phone of ['', null, undefined, 123]) {
        const result = loadVCardSandbox(phone).getVCardInput();
        assert.match(result.payload, /^BEGIN:VCARD\r\n/);
        assert.doesNotMatch(result.payload, /^TEL:/m);
    }
});
