const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const serializersStart = source.indexOf('// --- Input Sanitization ---');
const serializersEnd = source.indexOf('// --- File Upload Validation ---', serializersStart);
const inputStart = source.indexOf('// --- QR Code Input Extraction ---');
const inputEnd = source.indexOf('// --- QR Code Rendering ---', inputStart);

function loadBuilders(address) {
    const sandbox = vm.createContext({
        qrTextEncoder: new TextEncoder(),
        currentTab: 'email',
        qrText: { value: '' },
        plainText: { value: '' },
        customPayload: { value: '' },
        emailTo: { value: address },
        emailSubject: { value: '' },
        emailBody: { value: '' },
        vcardFirst: { value: 'Ada' },
        vcardLast: { value: 'Lovelace' },
        vcardOrg: { value: '' },
        vcardPhone: { value: '' },
        vcardEmail: { value: address },
        vcardUrl: { value: '' },
    });
    vm.runInContext(source.slice(serializersStart, serializersEnd) + source.slice(inputStart, inputEnd), sandbox);
    return sandbox;
}

test('email and vCard builders reject local parts longer than 64 characters and preserve valid boundaries', () => {
    const oversized = `${'a'.repeat(65)}@example.com`;
    const rejected = loadBuilders(oversized);
    assert.equal(rejected.getEmailInput().payload, null);
    assert.equal(rejected.getVCardInput().payload, null);

    const atLimit = `${'a'.repeat(64)}@example.com`;
    const accepted = loadBuilders(atLimit);
    assert.equal(accepted.getEmailInput().payload, `mailto:${encodeURIComponent(atLimit)}`);
    assert.match(accepted.getVCardInput().payload, new RegExp(`EMAIL:${'a'.repeat(64)}@example\\.com`));

    const multibyteOverLimit = `${'é'.repeat(33)}@example.com`;
    const multibyteAtLimit = `${'é'.repeat(32)}@example.com`;
    const multibyteRejected = loadBuilders(multibyteOverLimit);
    assert.equal(multibyteRejected.getEmailInput().payload, null);
    assert.equal(multibyteRejected.getVCardInput().payload, null);
    const multibyteAccepted = loadBuilders(multibyteAtLimit);
    assert.equal(multibyteAccepted.getEmailInput().payload, `mailto:${encodeURIComponent(multibyteAtLimit)}`);
    assert.ok(multibyteAccepted.getVCardInput().payload.includes(`EMAIL:${multibyteAtLimit}\r\n`));
});
