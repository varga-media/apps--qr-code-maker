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
    vcardFirst: { value: 'Ada' }, vcardLast: { value: '' }, vcardOrg: { value: '' },
    vcardPhone: { value: '' }, vcardEmail: { value: '' },
    vcardUrl: { value: 'https://example.com./profile' }
});
vm.runInContext(source.slice(start, end) + source.slice(inputStart, inputEnd), sandbox);

test('vCard accepts a valid absolute URL with a DNS root dot and preserves it', () => {
    const result = sandbox.getVCardInput();
    assert.equal(result.payload, 'BEGIN:VCARD\r\nVERSION:3.0\r\nN:;Ada;;;\r\nFN:Ada\r\nURL:https://example.com./profile\r\nEND:VCARD\r\n');
});

test('vCard still accepts ordinary valid URLs and rejects malformed hosts', () => {
    sandbox.vcardUrl.value = 'https://example.com/profile';
    assert.match(sandbox.getVCardInput().payload, /URL:https:\/\/example\.com\/profile/);
    sandbox.vcardUrl.value = 'https://example..com/profile';
    assert.equal(sandbox.getVCardInput().payload, null);
});

test('DNS length boundary allows 253 hostname bytes plus root dot but rejects 254', () => {
    const labels = [63, 63, 63, 61].map((length, index) => String.fromCharCode(97 + index).repeat(length));
    sandbox.vcardUrl.value = `https://${labels.join('.')}.`;
    assert.ok(sandbox.getVCardInput().payload);

    labels[3] = 'z'.repeat(62);
    sandbox.vcardUrl.value = `https://${labels.join('.')}.`;
    assert.equal(sandbox.getVCardInput().payload, null);
});
