const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const start = source.indexOf('// --- Input Sanitization ---');
const end = source.indexOf('// --- File Upload Validation ---', start);
const sandbox = vm.createContext({});
vm.runInContext(source.slice(start, end), sandbox);

test('HTTP URL validation accepts valid ports with leading zeroes and keeps invalid boundaries rejected', () => {
    assert.equal(sandbox.isValidHttpUrl('https://example.com:00080/path'), true);
    assert.equal(sandbox.isValidHttpUrl('http://example.com:443'), true);
    assert.equal(sandbox.isValidHttpUrl('http://example.com:00000'), false);
    assert.equal(sandbox.isValidHttpUrl('http://example.com:65536'), false);
    assert.equal(sandbox.isValidHttpUrl('http://example.com:'), false);
    assert.equal(sandbox.isValidHttpUrl(null), false);
});
