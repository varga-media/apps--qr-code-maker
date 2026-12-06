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
    vcardFirst: { value: 'Ada' }, vcardLast: { value: 'Lovelace' }, vcardOrg: { value: '' },
    vcardPhone: { value: '' }, vcardEmail: { value: '' }, vcardUrl: { value: 'https://[::ffff:192.0.2.1]/' },
});
vm.runInContext(source.slice(start, end) + source.slice(inputStart, inputEnd), sandbox);

test('IPv6 literals with a valid IPv4 tail are accepted, malformed tails are rejected', () => {
    assert.equal(sandbox.isValidIpv6Literal('192.0.2.1'), false);
    assert.equal(sandbox.isValidIpv6Literal('::ffff:192.0.2.1'), true);
    assert.equal(sandbox.isValidIpv6Literal('2001:db8::192.0.2.1'), true);
    assert.equal(sandbox.isValidIpv6Literal('::ffff:192.0.2.256'), false);
    assert.equal(sandbox.isValidIpv6Literal('::ffff:192.0.2'), false);
});

test('IPv6 compression must omit at least one group', () => {
    assert.equal(sandbox.isValidIpv6Literal('1:2:3:4:5:6:7::'), true);
    assert.equal(sandbox.isValidIpv6Literal('1:2:3:4:5:6:7:8::'), false);
    assert.equal(sandbox.isValidHttpUrl('https://[1:2:3:4:5:6:7::]/'), true);
    assert.equal(sandbox.isValidHttpUrl('https://[1:2:3:4:5:6:7:8::]/'), false);
    sandbox.vcardUrl.value = 'https://[1:2:3:4:5:6:7::]/';
    assert.match(sandbox.getVCardInput().payload, /URL:https:\/\/\[1:2:3:4:5:6:7::\]\//);
    sandbox.vcardUrl.value = 'https://[1:2:3:4:5:6:7:8::]/';
    assert.equal(sandbox.getVCardInput().payload, null);
    sandbox.vcardUrl.value = 'https://[::ffff:192.0.2.1]/';
    assert.equal(sandbox.isValidIpv6Literal('1:2:3:4:5::8'), true);
    assert.equal(sandbox.isValidHttpUrl('https://[1:2:3:4:5::8]/'), true);
});

test('IPv4-tail IPv6 URL remains valid alongside ordinary IPv6 and DNS URLs', () => {
    assert.equal(sandbox.isValidHttpUrl('https://[::ffff:192.0.2.1]:8443/path'), true);
    assert.equal(sandbox.isValidHttpUrl('https://[2001:db8::1]:8443/path'), true);
    assert.equal(sandbox.isValidHttpUrl('https://example.com/path'), true);
});

test('vCard builder accepts a valid IPv4-tail IPv6 URL', () => {
    assert.match(sandbox.getVCardInput().payload, /URL:https:\/\/\[::ffff:192\.0\.2\.1\]\//);
    sandbox.vcardUrl.value = 'https://[::ffff:192.0.2.256]/';
    assert.equal(sandbox.getVCardInput().payload, null);
});
