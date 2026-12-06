const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const start = source.indexOf('function isValidPhoneSyntax(');
const end = source.indexOf('function getPhoneInput(', start);
assert.notEqual(start, -1);
assert.notEqual(end, -1);
const sandbox = vm.createContext({});
vm.runInContext(source.slice(start, end), sandbox);

test('phone syntax rejects nested parentheses while preserving ordinary grouped numbers', () => {
    assert.equal(sandbox.isValidPhoneSyntax('+43 ((660)) 1234567'), false);
    assert.equal(sandbox.isValidPhoneSyntax('+43 (660 1234567'), false);
    assert.equal(sandbox.isValidPhoneSyntax(''), false);
    assert.equal(sandbox.isValidPhoneSyntax('+43 (660) 1234567'), true);
    assert.equal(sandbox.isValidPhoneSyntax('+436601234567'), true);
});
