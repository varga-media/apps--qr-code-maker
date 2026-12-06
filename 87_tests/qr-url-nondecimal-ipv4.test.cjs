const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const start = source.indexOf('function isValidIpv6Literal(');
const end = source.indexOf('function hasValidLogoDimensions(', start);
assert.notEqual(start, -1);
assert.notEqual(end, -1);
const sandbox = vm.createContext({ URL, CONTROL_CHAR_RE: /[\x00-\x1f\x7f-\x9f\u2028\u2029]/ });
vm.runInContext(source.slice(start, end), sandbox);

test('isValidHttpUrl rejects non-decimal IPv4 spellings normalized by browsers', () => {
    assert.equal(new URL('https://0x7f.1/').hostname, '127.0.0.1');
    assert.equal(sandbox.isValidHttpUrl('https://0x7f.1/'), false);
    assert.equal(sandbox.isValidHttpUrl('https://0177.1/'), false);
    assert.equal(sandbox.isValidHttpUrl('https://example.1/'), false);
    assert.equal(sandbox.isValidHttpUrl('https://example.com/'), true);
    assert.equal(sandbox.isValidHttpUrl('https://127.0.0.1/'), true);
});
