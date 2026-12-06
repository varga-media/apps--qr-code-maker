const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const serializersStart = source.indexOf('// --- Input Sanitization ---');
const serializersEnd = source.indexOf('// --- File Upload Validation ---', serializersStart);
const emailStart = source.indexOf('function getEmailInput(');
const emailEnd = source.indexOf('function isValidPhoneSyntax(', emailStart);
assert.notEqual(serializersStart, -1, 'serializer source start exists');
assert.notEqual(serializersEnd, -1, 'serializer source end exists');
assert.notEqual(emailStart, -1, 'email builder source start exists');
assert.notEqual(emailEnd, -1, 'email builder source end exists');

function loadEmailBuilder(address) {
    const sandbox = vm.createContext({
        emailTo: { value: address },
        emailSubject: { value: '' },
        emailBody: { value: '' },
        encodeURIComponent,
    });
    vm.runInContext(source.slice(serializersStart, serializersEnd) + source.slice(emailStart, emailEnd), sandbox);
    return sandbox;
}

test('getEmailInput rejects local parts with leading, trailing, or consecutive dots', () => {
    for (const address of ['.alice@example.com', 'alice.@example.com', 'ali..ce@example.com']) {
        assert.equal(loadEmailBuilder(address).getEmailInput().payload, null, address);
    }
});

test('getEmailInput still encodes valid dotted and plus-addressed local parts', () => {
    assert.equal(
        loadEmailBuilder('alice.smith+qr@example.com').getEmailInput().payload,
        'mailto:alice.smith%2Bqr%40example.com',
    );
});
