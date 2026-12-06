const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const start = source.indexOf('function wellFormedText(');
const end = source.indexOf('function getPaypalInput(', start);
assert.ok(start >= 0 && end > start);
const field = value => ({ value });
function getVCard(phone) {
    const sandbox = vm.createContext({
        vcardFirst: field('Ada'), vcardLast: field('Lovelace'), vcardOrg: field(''),
        vcardPhone: field(phone), vcardEmail: field(''), vcardUrl: field(''),
    });
    vm.runInContext(source.slice(start, end), sandbox);
    return sandbox.getVCardInput();
}

test('vCard rejects empty phone parenthesis groups and preserves valid numbers', () => {
    assert.equal(getVCard('+43 () 660 1234567').payload, null);
    assert.equal(getVCard('+43 (   ) 660 1234567').payload, null);
    assert.equal(getVCard('').payload,
        'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Lovelace;Ada;;;\r\nFN:Ada Lovelace\r\nEND:VCARD\r\n');
    assert.equal(getVCard('+43 (660) 1234567').payload,
        'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Lovelace;Ada;;;\r\nFN:Ada Lovelace\r\nTEL:+43 (660) 1234567\r\nEND:VCARD\r\n');
});
