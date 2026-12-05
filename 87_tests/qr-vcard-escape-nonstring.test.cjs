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

function loadVCardSandbox(fields = {}) {
    const field = value => ({ value });
    const sandbox = vm.createContext({
        qrTextEncoder: new TextEncoder(),
        vcardFirst: field('Ada'),
        vcardLast: field('Lovelace'),
        vcardOrg: field(''),
        vcardPhone: field(''),
        vcardEmail: field(''),
        vcardUrl: field(''),
        ...fields,
    });
    vm.runInContext(
        section('// --- Input Sanitization ---', '// --- File Upload Validation ---') +
        section('function getVCardInput(', 'function getPaypalInput('),
        sandbox,
    );
    return sandbox;
}

test('escapeVCardField returns empty string for non-string values instead of stringifying null or undefined', () => {
    const sandbox = loadVCardSandbox();
    for (const nonString of [null, undefined, 123, false, {}]) {
        assert.equal(sandbox.escapeVCardField(nonString), '', String(nonString));
    }
});

test('getVCardInput omits nullish field values instead of emitting literal null or undefined in N/FN', () => {
    const sandbox = loadVCardSandbox({
        vcardFirst: { value: undefined },
        vcardLast: { value: null },
        vcardOrg: { value: null },
        vcardPhone: { value: '+43 660 1234567' },
        vcardEmail: { value: '' },
        vcardUrl: { value: '' },
    });
    const res = sandbox.getVCardInput();
    assert.equal(
        res.payload,
        'BEGIN:VCARD\r\nVERSION:3.0\r\nN:;;;;\r\nFN:+43 660 1234567\r\nTEL:+43 660 1234567\r\nEND:VCARD\r\n',
    );
});

test('escapeVCardField and getVCardInput happy path escape separators and format valid contacts', () => {
    const sandbox = loadVCardSandbox({
        vcardFirst: { value: 'Ada' },
        vcardLast: { value: 'Lovelace' },
        vcardOrg: { value: 'Analytical, Engines; Ltd' },
        vcardPhone: { value: '+43 660 1234567' },
        vcardEmail: { value: 'ada@example.com' },
        vcardUrl: { value: 'https://example.com' },
    });
    assert.equal(sandbox.escapeVCardField('A;B,C\\D'), 'A\\;B\\,C\\\\D');
    assert.equal(
        sandbox.getVCardInput().payload,
        'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Lovelace;Ada;;;\r\nFN:Ada Lovelace\r\nORG:Analytical\\, Engines\\; Ltd\r\nTEL:+43 660 1234567\r\nEMAIL:ada@example.com\r\nURL:https://example.com\r\nEND:VCARD\r\n',
    );
});
