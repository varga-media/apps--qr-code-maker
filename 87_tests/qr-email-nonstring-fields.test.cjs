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

function loadEmailSandbox(opts = {}) {
    const to = 'to' in opts ? opts.to : 'max@example.com';
    const subject = 'subject' in opts ? opts.subject : 'Hallo';
    const body = 'body' in opts ? opts.body : '';
    const sandbox = vm.createContext({
        emailTo: { value: to },
        emailSubject: { value: subject },
        emailBody: { value: body },
    });
    vm.runInContext(
        section('// --- Input Sanitization ---', '// --- File Upload Validation ---') +
        section('function getEmailInput(', 'function isValidPhoneSyntax('),
        sandbox,
    );
    return sandbox;
}

test('getEmailInput handles null, undefined, or non-string emailTo without throwing TypeError', () => {
    for (const badTo of [null, undefined, 123]) {
        const sandbox = loadEmailSandbox({ to: badTo, subject: 'Betreff', body: 'Text' });
        const res = sandbox.getEmailInput();
        assert.equal(res.payload, null, String(badTo));
        assert.match(res.hint, /E-Mail/);
    }
});

test('getEmailInput handles null, undefined, or non-string emailSubject without throwing TypeError', () => {
    for (const badSubject of [null, undefined, 123]) {
        const sandbox = loadEmailSandbox({ to: 'max@example.com', subject: badSubject, body: '' });
        const res = sandbox.getEmailInput();
        assert.equal(res.payload, 'mailto:max%40example.com', String(badSubject));
    }
});

test('getEmailInput happy path trims address and subject and normalizes body newlines', () => {
    const sandbox = loadEmailSandbox({
        to: '  max@example.com  ',
        subject: '  Hallo Welt  ',
        body: 'Zeile 1\nZeile 2',
    });
    const res = sandbox.getEmailInput();
    assert.equal(
        res.payload,
        'mailto:max%40example.com?subject=Hallo%20Welt&body=Zeile%201%0D%0AZeile%202',
    );
});
