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

function loadPaypalSandbox(handleValue, amountValue) {
    const sandbox = vm.createContext({
        paypalHandle: { value: handleValue },
        paypalAmount: { value: amountValue },
    });
    vm.runInContext(
        section('// --- Input Sanitization ---', '// --- File Upload Validation ---') +
        section('function getPaypalInput(', 'function getInputResult('),
        sandbox,
    );
    return sandbox;
}

test('getPaypalInput handles null, undefined, or non-string paypalAmount without throwing TypeError', () => {
    for (const badAmount of [null, undefined, 25]) {
        const sandbox = loadPaypalSandbox('vargamedia', badAmount);
        const res = sandbox.getPaypalInput();
        assert.equal(res.payload, 'https://paypal.me/vargamedia', String(badAmount));
    }
});

test('getPaypalInput happy path formats handle and comma-decimal amount', () => {
    const sandbox = loadPaypalSandbox('@vargamedia', ' 25,50 ');
    const res = sandbox.getPaypalInput();
    assert.equal(res.payload, 'https://paypal.me/vargamedia/25.50');
});
