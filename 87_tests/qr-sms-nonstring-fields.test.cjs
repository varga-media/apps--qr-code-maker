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

function loadSmsSandbox(opts = {}) {
    const phone = 'phone' in opts ? opts.phone : '+43 660 1234567';
    const message = 'message' in opts ? opts.message : 'Hallo';
    const sandbox = vm.createContext({
        smsPhone: { value: phone },
        smsMessage: { value: message },
    });
    vm.runInContext(
        section('// --- Input Sanitization ---', '// --- File Upload Validation ---') +
        section('function isValidPhoneSyntax(', 'function getVCardInput('),
        sandbox,
    );
    return sandbox;
}

test('getSmsInput handles null or undefined smsPhone without throwing TypeError', () => {
    for (const badPhone of [null, undefined, 123]) {
        const sandbox = loadSmsSandbox({ phone: badPhone, message: 'Test' });
        const res = sandbox.getSmsInput();
        assert.equal(res.payload, null, String(badPhone));
        assert.match(res.hint, /Telefonnummer/);
    }
});

test('getSmsInput treats nullish or non-string smsMessage as empty string instead of literal undefined/null', () => {
    for (const badMessage of [undefined, null, 123]) {
        const sandbox = loadSmsSandbox({ phone: '+43 660 1234567', message: badMessage });
        const res = sandbox.getSmsInput();
        assert.equal(res.payload, 'SMSTO:+436601234567:', String(badMessage));
    }
});

test('getSmsInput happy path trims phone spaces and preserves SMS text', () => {
    const sandbox = loadSmsSandbox({ phone: ' +43 660 123 45 67 ', message: 'Bitte zurueckrufen!' });
    const res = sandbox.getSmsInput();
    assert.equal(res.payload, 'SMSTO:+436601234567:Bitte zurueckrufen!');
});
