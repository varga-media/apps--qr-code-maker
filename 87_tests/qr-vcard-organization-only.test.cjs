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

function loadVCard(fields = {}) {
    const field = value => ({ value });
    const sandbox = vm.createContext({
        qrTextEncoder: new TextEncoder(),
        vcardFirst: field(''),
        vcardLast: field(''),
        vcardOrg: field(''),
        vcardPhone: field(''),
        vcardEmail: field(''),
        vcardUrl: field(''),
        ...Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, field(value)])),
    });
    vm.runInContext(source.slice(start, end), sandbox);
    return sandbox;
}

test('vCard permits an organization as the sole contact identity', () => {
    const result = loadVCard({ vcardOrg: 'Example GmbH' }).getVCardInput();
    assert.ok(result.payload, result.hint);
    assert.match(result.payload, /ORG:Example GmbH/);
    assert.match(result.payload, /FN:Example GmbH/);
});

test('vCard still rejects a contact with no name, organization, phone, or email', () => {
    const result = loadVCard().getVCardInput();
    assert.equal(result.payload, null);
});

test('vCard keeps the existing named contact output', () => {
    const result = loadVCard({ vcardFirst: 'Ada', vcardLast: 'Lovelace', vcardOrg: 'Analytical Engines' }).getVCardInput();
    assert.equal(result.payload, 'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Lovelace;Ada;;;\r\nFN:Ada Lovelace\r\nORG:Analytical Engines\r\nEND:VCARD\r\n');
});
