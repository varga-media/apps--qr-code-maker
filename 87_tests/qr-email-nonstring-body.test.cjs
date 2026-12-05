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

function loadEmailSandbox(body) {
    const sandbox = vm.createContext({
        emailTo: { value: 'max@example.com' },
        emailSubject: { value: '' },
        emailBody: { value: body },
    });
    vm.runInContext(
        section('// --- Input Sanitization ---', '// --- File Upload Validation ---') +
        section('function getEmailInput(', 'function isValidPhoneSyntax('),
        sandbox,
    );
    return sandbox;
}

test('getEmailInput ignores non-string emailBody instead of stringifying numbers or objects', () => {
    for (const badBody of [null, undefined, 123, { a: 1 }]) {
        const sandbox = loadEmailSandbox(badBody);
        const res = sandbox.getEmailInput();
        assert.equal(res.payload, 'mailto:max%40example.com', `unexpected payload for ${typeof badBody}`);
    }
});

test('getEmailInput happy path preserves string emailBody and normalizes newlines', () => {
    const sandbox = loadEmailSandbox('Zeile 1\nZeile 2');
    const res = sandbox.getEmailInput();
    assert.equal(res.payload, 'mailto:max%40example.com?body=Zeile%201%0D%0AZeile%202');

    const emptySandbox = loadEmailSandbox('');
    assert.equal(emptySandbox.getEmailInput().payload, 'mailto:max%40example.com');
});
