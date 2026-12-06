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

test('IPv6 compression accepts a single omitted group before an IPv4 tail', () => {
    assert.equal(sandbox.isValidIpv6Literal('1:2:3:4:5::192.0.2.1'), true);
    assert.equal(sandbox.isValidHttpUrl('https://[1:2:3:4:5::192.0.2.1]/'), true);
    assert.equal(sandbox.isValidIpv6Literal('1:2:3:4:5:6::192.0.2.1'), false);
    assert.equal(sandbox.isValidIpv6Literal('1:2:3:4:5:6:7::192.0.2.1'), false);
});
