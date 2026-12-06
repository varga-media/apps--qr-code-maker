const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const scriptSource = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');

function section(startMarker, endMarker) {
    const start = scriptSource.indexOf(startMarker);
    const end = scriptSource.indexOf(endMarker, start + startMarker.length);
    assert.notEqual(start, -1, `Missing start marker: ${startMarker}`);
    assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
    return scriptSource.slice(start, end);
}

function loadIpv6Sandbox() {
    const sandbox = vm.createContext({});
    vm.runInContext(
        section('// --- Input Sanitization ---', '// --- File Upload Validation ---'),
        sandbox,
    );
    return sandbox;
}

test('isValidIpv6Literal returns false for non-string and empty inputs without throwing TypeError', () => {
    const sandbox = loadIpv6Sandbox();
    for (const badHost of [null, undefined, '', 123, true, {}, ['::1']]) {
        assert.equal(sandbox.isValidIpv6Literal(badHost), false, String(badHost));
    }
});

test('isValidIpv6Literal accepts valid IPv6 literals and rejects malformed ones', () => {
    const sandbox = loadIpv6Sandbox();
    assert.equal(sandbox.isValidIpv6Literal('::1'), true);
    assert.equal(sandbox.isValidIpv6Literal('2001:db8::8a2e:370:7334'), true);
    assert.equal(sandbox.isValidIpv6Literal('2001:0db8:85a3:0000:0000:8a2e:0370:7334'), true);
    assert.equal(sandbox.isValidIpv6Literal('2001:::1'), false);
    assert.equal(sandbox.isValidIpv6Literal('2001::db8::1'), false);
    assert.equal(sandbox.isValidHttpUrl('https://[2001:db8::1]:8443/path'), true);
});
