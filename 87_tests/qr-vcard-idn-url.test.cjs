const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');

function section(startMarker, endMarker) {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker, start + startMarker.length);
    assert.notEqual(start, -1, `Missing start marker: ${startMarker}`);
    assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
    return source.slice(start, end);
}

function loadVCard(url) {
    const sandbox = vm.createContext({
        URL,
        vcardFirst: { value: 'Max' },
        vcardLast: { value: 'Mustermann' },
        vcardOrg: { value: '' },
        vcardPhone: { value: '' },
        vcardEmail: { value: '' },
        vcardUrl: { value: url },
    });
    vm.runInContext(
        section('// --- Input Sanitization ---', '// --- File Upload Validation ---') +
        section('function getVCardInput(', 'function getPaypalInput('),
        sandbox,
    );
    return sandbox;
}

test('getVCardInput accepts Unicode DNS names while keeping URL validation and ASCII URLs intact', () => {
    const sandbox = loadVCard('https://münich.example/straße');
    const result = sandbox.getVCardInput();
    assert.ok(result.payload, result.hint);
    assert.match(result.payload, /URL:https:\/\/münich\.example\/straße/);

    const ascii = loadVCard('https://xn--mnich-kva.example/profile');
    assert.match(ascii.getVCardInput().payload, /URL:https:\/\/xn--mnich-kva\.example\/profile/);
    assert.equal(sandbox.isValidHttpUrl('https://a\u200d.example/'), false);
    assert.equal(sandbox.isValidHttpUrl(null), false);
    assert.equal(sandbox.isValidHttpUrl(''), false);
    assert.equal(sandbox.isValidHttpUrl('https://example.com/profile'), true);
});
