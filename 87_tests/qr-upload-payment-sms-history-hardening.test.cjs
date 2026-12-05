const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const scriptSource = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');

function section(startMarker, endMarker) {
    const start = scriptSource.indexOf(startMarker);
    const end = scriptSource.indexOf(endMarker, start);
    assert.notEqual(start, -1, `Missing start marker: ${startMarker}`);
    assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
    return scriptSource.slice(start, end);
}

const serializers = section('// --- Input Sanitization ---', '// --- File Upload Validation ---');

function loadUploadValidators() {
    const sandbox = vm.createContext({
        MAX_FILE_SIZE: 5 * 1024 * 1024,
        MAX_IMAGE_DIMENSION: 4096,
        MAX_IMAGE_PIXELS: 8_000_000,
        ALLOWED_IMAGE_TYPES: ['image/png', 'image/jpeg', 'image/gif', 'image/webp'],
    });
    vm.runInContext(section('function validateImageFile(', 'function logoDimensions('), sandbox);
    return sandbox;
}

function loadPaypalContext(handle, amount = '') {
    const sandbox = vm.createContext({
        paypalHandle: { value: handle },
        paypalAmount: { value: amount },
    });
    vm.runInContext(serializers + section('function getPaypalInput(', 'function getInputResult('), sandbox);
    return sandbox;
}

function loadSmsContext(phone, message) {
    const sandbox = vm.createContext({
        smsPhone: { value: phone },
        smsMessage: { value: message },
        phoneNumber: { value: phone },
    });
    vm.runInContext(section('function isValidPhoneSyntax(', 'function getVCardInput('), sandbox);
    return sandbox;
}

function loadHistory(entries) {
    const sandbox = vm.createContext({
        HISTORY_KEY: 'qr-maker-export-history',
        localStorage: { getItem: () => JSON.stringify(entries) },
    });
    vm.runInContext(section('function getHistory(', 'function saveHistory('), sandbox);
    return JSON.parse(JSON.stringify(sandbox.getHistory()));
}

test('validateImageFile rejects zero-byte and negative file sizes', () => {
    const { validateImageFile } = loadUploadValidators();
    for (const badSize of [0, -1, -1024]) {
        const res = validateImageFile({ size: badSize, type: 'image/png' });
        assert.equal(res.valid, false, `size=${badSize}`);
    }
});

test('validateImageFile rejects NaN and non-numeric file sizes', () => {
    const { validateImageFile } = loadUploadValidators();
    for (const badSize of [Number.NaN, undefined, '128', null]) {
        const res = validateImageFile({ size: badSize, type: 'image/png' });
        assert.equal(res.valid, false, `size=${String(badSize)}`);
    }
});

test('validateImageDimensions rejects negative width or height', () => {
    const { validateImageDimensions } = loadUploadValidators();
    for (const [w, h] of [[-100, 100], [100, -100], [-100, -100]]) {
        assert.throws(() => validateImageDimensions(w, h), /Logo zu gross oder ungueltig/);
    }
});

test('validateImageDimensions rejects non-integer fractional dimensions', () => {
    const { validateImageDimensions } = loadUploadValidators();
    for (const [w, h] of [[1.5, 100], [100, 2.5], [Number.POSITIVE_INFINITY, 100]]) {
        assert.throws(() => validateImageDimensions(w, h), /Logo zu gross oder ungueltig/);
    }
});

test('getPaypalInput rejects zero payment amounts', () => {
    for (const zero of ['0', '0.0', '0.00', '0,00']) {
        const sandbox = loadPaypalContext('alice', zero);
        assert.equal(sandbox.getPaypalInput().payload, null, zero);
    }
});

test('getPaypalInput rejects amounts with more than two decimal places', () => {
    for (const bad of ['12.345', '1,999', '0.001']) {
        const sandbox = loadPaypalContext('alice', bad);
        assert.equal(sandbox.getPaypalInput().payload, null, bad);
    }
});

test('getPaypalInput rejects amounts above the maximum payment ceiling', () => {
    for (const huge of ['1000000.01', '999999999']) {
        const sandbox = loadPaypalContext('alice', huge);
        assert.equal(sandbox.getPaypalInput().payload, null, huge);
    }
});

test('normalizePaypalHandle rejects path-traversal dot sequences and oversized handles', () => {
    const sandbox = loadPaypalContext('');
    assert.equal(sandbox.normalizePaypalHandle('a..b'), '');
    assert.equal(sandbox.normalizePaypalHandle('a'.repeat(65)), '');
});

test('getSmsInput rejects NUL and non-newline control characters in SMS body', () => {
    for (const badMsg of ['Hi\u0000there', 'Hi\u001b[31mred', 'Hi\u0007bell']) {
        const sandbox = loadSmsContext('+43 660 1234567', badMsg);
        const res = sandbox.getSmsInput();
        assert.equal(res.payload, null, JSON.stringify(badMsg));
        assert.match(res.hint, /Steuerzeichen/);
    }
});

test('getSmsInput normalizes lone UTF-16 surrogates in SMS body', () => {
    const sandbox = loadSmsContext('+43 660 1234567', 'Hi \ud800 there');
    assert.equal(sandbox.getSmsInput().payload, 'SMSTO:+436601234567:Hi \ufffd there');
});

test('getHistory drops entries containing control characters in type or time', () => {
    const items = loadHistory([
        { type: 'Link\r\nEvil', format: 'png', time: '01.01 12:00' },
        { type: 'Link', format: 'png', time: '01.01\u0000 12:00' },
        { type: 'Link', format: 'png', time: '01.01 12:00' },
    ]);
    assert.deepEqual(items, [{ type: 'Link', format: 'png', time: '01.01 12:00' }]);
});

test('getHistory drops entries with oversized type or time strings', () => {
    const items = loadHistory([
        { type: 'A'.repeat(200), format: 'png', time: '01.01 12:00' },
        { type: 'Link', format: 'png', time: '9'.repeat(200) },
        { type: 'Link', format: 'svg', time: '01.01 12:00' },
    ]);
    assert.deepEqual(items, [{ type: 'Link', format: 'svg', time: '01.01 12:00' }]);
});
