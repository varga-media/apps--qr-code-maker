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

function loadPhoneSandbox(phoneValue) {
    const sandbox = vm.createContext({
        phoneNumber: { value: phoneValue },
    });
    vm.runInContext(
        section('// --- Input Sanitization ---', '// --- File Upload Validation ---') +
        section('function isValidPhoneSyntax(', 'function getSmsInput('),
        sandbox,
    );
    return sandbox;
}

test('getPhoneInput handles null, undefined, or non-string phoneNumber without throwing TypeError', () => {
    for (const badPhone of [null, undefined, 12345]) {
        const sandbox = loadPhoneSandbox(badPhone);
        const res = sandbox.getPhoneInput();
        assert.equal(res.payload, null, String(badPhone));
        assert.match(res.hint, /Telefonnummer/);
    }
});

test('getPhoneInput happy path trims spaces and normalizes tel URI payload', () => {
    const sandbox = loadPhoneSandbox('  +43 660 123 45 67  ');
    const res = sandbox.getPhoneInput();
    assert.equal(res.payload, 'tel:+436601234567');
});
