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
    vcardPhone: { value: '' }, vcardEmail: { value: '' }, vcardUrl: { value: 'https://example.com/%ZZ' }
});
vm.runInContext(source.slice(start, end) + source.slice(inputStart, inputEnd), sandbox);

test('HTTP URL parser rejects malformed percent escapes while preserving encoded URLs', () => {
    assert.equal(sandbox.isValidHttpUrl('https://example.com/%ZZ'), false);
    assert.equal(sandbox.isValidHttpUrl('https://example.com/%2F?q=%20'), true);
    assert.equal(sandbox.getVCardInput().payload, null);
    sandbox.vcardUrl.value = 'https://example.com/%2F?q=%20';
    assert.match(sandbox.getVCardInput().payload, /URL:https:\/\/example\.com\/%2F\?q=%20/);
});
