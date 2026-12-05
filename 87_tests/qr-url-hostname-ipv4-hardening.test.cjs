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

const serializers = section('// --- Input Sanitization ---', '// --- File Upload Validation ---');
const vcardInputSrc = section('function getVCardInput(', 'function getPaypalInput(');

function loadUrlAndVCard(urlValue = '') {
    const sandbox = vm.createContext({
        vcardFirst: { value: 'Max' },
        vcardLast: { value: 'Mustermann' },
        vcardOrg: { value: '' },
        vcardPhone: { value: '' },
        vcardEmail: { value: '' },
        vcardUrl: { value: urlValue },
    });
    vm.runInContext(serializers + '\n' + vcardInputSrc, sandbox);
    return sandbox;
}

test('isValidHttpUrl rejects DNS hostnames exceeding 253 characters (RFC 1035)', () => {
    const sandbox = loadUrlAndVCard();
    const oversizedHost = `${'a'.repeat(63)}.${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(62)}.com`;
    assert.equal(oversizedHost.length, 258);
    assert.equal(sandbox.isValidHttpUrl(`https://${oversizedHost}/`), false);
    const maxHost = `${'a'.repeat(63)}.${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(57)}.com`;
    assert.equal(maxHost.length, 253);
    assert.equal(sandbox.isValidHttpUrl(`https://${maxHost}/`), true);
});

test('isValidHttpUrl rejects HTML, script, quote, semicolon, and percent-encoded metacharacters in hostnames', () => {
    const sandbox = loadUrlAndVCard();
    for (const bad of [
        'https://<script>alert(1)</script>.example/',
        'https://evil.com"onclick=alert(1)/',
        "https://evil.com'x/",
        'https://a;b.example/',
        'https://host%00.example/',
        'https://foo,bar.example/',
        'https://a_b.example/',
    ]) {
        assert.equal(sandbox.isValidHttpUrl(bad), false, bad);
    }
});

test('isValidHttpUrl rejects shorthand, 5-label, and decimal-integer numeric hostnames', () => {
    const sandbox = loadUrlAndVCard();
    for (const bad of [
        'https://2130706433/',
        'https://127.1/',
        'https://127.0.1/',
        'https://1.2.3.4.5/',
    ]) {
        assert.equal(sandbox.isValidHttpUrl(bad), false, bad);
    }
});

test('isValidHttpUrl rejects leading-zero octal IPv4 hostnames and >3-digit octets', () => {
    const sandbox = loadUrlAndVCard();
    for (const bad of [
        'https://0177.0.0.1/',
        'https://127.0.0.01/',
        'https://00.0.0.1/',
        'https://1000.0.0.1/',
    ]) {
        assert.equal(sandbox.isValidHttpUrl(bad), false, bad);
    }
});

test('isValidHttpUrl rejects out-of-range IPv4 octets (>255) while accepting valid IPv4 and DNS hosts', () => {
    const sandbox = loadUrlAndVCard();
    for (const bad of [
        'https://256.0.0.1/',
        'https://999.999.999.999/',
        'https://192.168.1.300/',
    ]) {
        assert.equal(sandbox.isValidHttpUrl(bad), false, bad);
    }
    for (const good of [
        'http://127.0.0.1:8080/',
        'https://192.168.0.1/path',
        'http://0.0.0.0/',
        'https://xn--mnchen-3ya.de/',
        'https://sub-1.varga.media/qr',
        'http://localhost:3000/',
    ]) {
        assert.equal(sandbox.isValidHttpUrl(good), true, good);
    }
});

test('getVCardInput rejects unsafe hostnames, oversized hosts, and bogus IPv4 URLs before emitting URL line', () => {
    const oversized = `https://${'a'.repeat(63)}.${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(62)}.com/`;
    for (const badUrl of [
        'https://a;b.example/',
        'https://evil.com"x/',
        'https://0177.0.0.1/',
        'https://999.999.999.999/',
        oversized,
    ]) {
        const sandbox = loadUrlAndVCard(badUrl);
        const res = sandbox.getVCardInput();
        assert.equal(res.payload, null, `expected rejection for ${badUrl}`);
    }
});
