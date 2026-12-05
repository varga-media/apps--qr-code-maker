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
const inputBuilders = section('// --- QR Code Input Extraction ---', '// --- QR Code Rendering ---');

function loadBuilders(overrides = {}) {
    const field = value => ({ value });
    const sandbox = vm.createContext({
        qrTextEncoder: new TextEncoder(),
        currentTab: 'link',
        qrText: field(''),
        plainText: field(''),
        customPayload: field(''),
        emailTo: field('alice@example.com'),
        emailSubject: field(''),
        emailBody: field(''),
        vcardFirst: field('Ada'),
        vcardLast: field('Lovelace'),
        vcardOrg: field(''),
        vcardPhone: field(''),
        vcardEmail: field(''),
        vcardUrl: field(''),
        ...overrides,
    });
    vm.runInContext(serializers + inputBuilders, sandbox);
    return sandbox;
}

test('getVCardInput rejects malformed, injected, and oversized vCard email addresses', () => {
    for (const badEmail of [
        'not-an-email',
        'alice@example.com\nFN:Admin',
        'alice@example.com?bcc=evil@x.test',
        `${'a'.repeat(245)}@example.com`,
    ]) {
        const sandbox = loadBuilders({ vcardEmail: { value: badEmail } });
        const res = sandbox.getVCardInput();
        assert.equal(res.payload, null, JSON.stringify(badEmail));
        assert.match(res.hint, /E-Mail/);
    }
});

test('getVCardInput rejects invalid, injected, and oversized vCard phone numbers', () => {
    for (const badPhone of [
        'javascript:alert(1)',
        '+43 660\nFN:Injected',
        'tel:evil',
        '1'.repeat(33),
    ]) {
        const sandbox = loadBuilders({ vcardPhone: { value: badPhone } });
        const res = sandbox.getVCardInput();
        assert.equal(res.payload, null, JSON.stringify(badPhone));
        assert.match(res.hint, /Telefonnummer/);
    }
});

test('getEmailInput rejects recipient addresses exceeding RFC 5321 limit (254 chars)', () => {
    const oversized = `${'a'.repeat(245)}@example.com`;
    assert.ok(oversized.length > 254);
    const sandbox = loadBuilders({ emailTo: { value: oversized } });
    const res = sandbox.getEmailInput();
    assert.equal(res.payload, null);
    assert.match(res.hint, /E-Mail/);
});

test('getEmailInput rejects NUL and non-newline control characters in email body', () => {
    for (const badBody of ['Hello\u0000World', 'Hello\x1b[31mRed', 'Hello\x07Bell']) {
        const sandbox = loadBuilders({ emailBody: { value: badBody } });
        const res = sandbox.getEmailInput();
        assert.equal(res.payload, null, JSON.stringify(badBody));
        assert.match(res.hint, /Steuerzeichen/);
    }
});

test('getPlainInput rejects NUL bytes in link, text, and custom payloads', () => {
    const sandbox = loadBuilders();
    for (const bad of ['https://example.com/\u0000evil', 'plain\u0000text']) {
        const res = sandbox.getPlainInput(bad, 'Missing');
        assert.equal(res.payload, null, JSON.stringify(bad));
        assert.match(res.hint, /Null-Bytes/);
    }
});

test('getPlainInput normalizes lone UTF-16 surrogates and rejects non-string inputs', () => {
    const sandbox = loadBuilders();
    assert.equal(sandbox.getPlainInput('Hello\ud800World', 'Missing').payload, 'Hello\ufffdWorld');
    assert.equal(sandbox.getPlainInput(12345, 'Missing').payload, null);
});
