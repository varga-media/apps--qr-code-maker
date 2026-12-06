const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const start = source.indexOf('function wellFormedText(');
const end = source.indexOf('function hasValidLogoDimensions(', start);
assert.notEqual(start, -1);
assert.notEqual(end, -1);
const sandbox = vm.createContext({ URL });
vm.runInContext(source.slice(start, end), sandbox);

test('isValidHttpUrl rejects ports with leading zeroes while accepting canonical valid ports', () => {
    assert.equal(sandbox.isValidHttpUrl('https://example.com:00080'), false);
    assert.equal(sandbox.isValidHttpUrl('https://example.com:80'), true);
    assert.equal(sandbox.isValidHttpUrl('https://example.com'), true);
});
