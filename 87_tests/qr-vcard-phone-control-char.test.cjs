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
        vcardFirst: { value: 'Ada' },
        vcardLast: { value: 'Lovelace' },
        vcardOrg: { value: '' },
        vcardPhone: { value: phone },
        vcardEmail: { value: '' },
        vcardUrl: { value: '' },
    });
    vm.runInContext(
        section('// --- Input Sanitization ---', '// --- File Upload Validation ---') +
        section('function getVCardInput(', 'function getPaypalInput('),
        sandbox,
    );
    return sandbox;
}

test('getVCardInput rejects phone numbers containing control characters', () => {
    for (const phone of ['+43 660\x001234567', '\x00', '+43\t660 1234567']) {
        const result = loadVCardSandbox(phone).getVCardInput();
        assert.equal(result.payload, null);
        assert.equal(result.hint, 'Gib eine gueltige Telefonnummer fuer die vCard ein.');
    }
});

test('getVCardInput preserves valid formatted phone numbers and optional empty phone', () => {
    const valid = loadVCardSandbox('  +43 (660) 123-4567  ').getVCardInput();
    assert.match(valid.payload, /TEL:\+43 \(660\) 123-4567\r\n/);

    const empty = loadVCardSandbox('').getVCardInput();
    assert.match(empty.payload, /^BEGIN:VCARD\r\n/);
    assert.doesNotMatch(empty.payload, /^TEL:/m);
});
