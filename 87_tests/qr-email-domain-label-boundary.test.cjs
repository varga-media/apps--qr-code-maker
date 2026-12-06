const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const start = source.indexOf('// --- Input Sanitization ---');
const end = source.indexOf('// --- File Upload Validation ---', start);
const inputStart = source.indexOf('// --- QR Code Input Extraction ---');
const inputEnd = source.indexOf('// --- QR Code Rendering ---', inputStart);
const sandbox = vm.createContext({
    emailTo: { value: 'alice@-example.com' }, emailSubject: { value: '' }, emailBody: { value: '' },
    vcardFirst: { value: 'Ada' }, vcardLast: { value: 'Lovelace' }, vcardOrg: { value: '' },
    vcardPhone: { value: '' }, vcardEmail: { value: 'ada@example-.com' }, vcardUrl: { value: '' },
});
vm.runInContext(source.slice(start, end) + source.slice(inputStart, inputEnd), sandbox);

test('email builders reject domain labels beginning or ending with a hyphen, while accepting valid addresses', () => {
    assert.equal(sandbox.getEmailInput().payload, null);
    sandbox.emailTo.value = 'alice@example.com';
    assert.equal(sandbox.getEmailInput().payload, 'mailto:alice%40example.com');
    assert.equal(sandbox.getVCardInput().payload, null);
    sandbox.vcardEmail.value = 'ada@example.com';
    assert.match(sandbox.getVCardInput().payload, /EMAIL:ada@example\.com/);
});
