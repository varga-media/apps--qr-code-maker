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

function loadPaypalContext(handle, amount = '') {
    const sandbox = vm.createContext({
        paypalHandle: { value: handle },
        paypalAmount: { value: amount },
    });
    vm.runInContext(
        section('function wellFormedText(', 'function validateImageFile(') +
        section('function getPaypalInput(', 'function getInputResult('),
        sandbox,
    );
    return sandbox;
}

test('getPaypalInput extracts recipient from scheme-less paypal.me URLs instead of routing to paypal.me', () => {
    const bare = loadPaypalContext('paypal.me/vargamedia').getPaypalInput();
    assert.equal(bare.payload, 'https://paypal.me/vargamedia');

    const withWww = loadPaypalContext('www.paypal.me/ExampleUser?source=copy#note').getPaypalInput();
    assert.equal(withWww.payload, 'https://paypal.me/ExampleUser');

    const upperWithAmount = loadPaypalContext('PAYPAL.ME/vargamedia/99', '12,50').getPaypalInput();
    assert.equal(upperWithAmount.payload, 'https://paypal.me/vargamedia/12.50');
});

test('getPaypalInput rejects empty scheme-less paypal.me prefix without handle', () => {
    const empty = loadPaypalContext('paypal.me/').getPaypalInput();
    assert.equal(empty.payload, null);
    assert.match(empty.hint, /PayPal\.me/);
});

test('getPaypalInput keeps happy-path handles and full http(s) PayPal.me URLs working', () => {
    assert.equal(loadPaypalContext('https://www.paypal.me/ExampleUser?source=copy').getPaypalInput().payload, 'https://paypal.me/ExampleUser');
    assert.equal(loadPaypalContext('http://paypal.me/vargamedia').getPaypalInput().payload, 'https://paypal.me/vargamedia');
    assert.equal(loadPaypalContext('@vargamedia').getPaypalInput().payload, 'https://paypal.me/vargamedia');
    assert.equal(loadPaypalContext('vargamedia', '25,00').getPaypalInput().payload, 'https://paypal.me/vargamedia/25.00');
    assert.equal(loadPaypalContext('https://example.com/vargamedia').getPaypalInput().payload, null);
});
