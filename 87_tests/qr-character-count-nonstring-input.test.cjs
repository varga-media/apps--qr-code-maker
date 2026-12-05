const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const scriptSource = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');

function extractFunction(fnName) {
    const startMarker = `function ${fnName}(`;
    const start = scriptSource.indexOf(startMarker);
    assert.notEqual(start, -1, `Missing function: ${fnName}`);
    const end = scriptSource.indexOf('\n}', start);
    assert.notEqual(end, -1, `Missing closing brace for: ${fnName}`);
    return scriptSource.slice(start, end + 2);
}

function loadCharCountSandbox(qrTextValue) {
    const sandbox = vm.createContext({
        qrText: { value: qrTextValue },
        charCount: { textContent: '' },
    });
    vm.runInContext(extractFunction('updateCharacterCount'), sandbox);
    return sandbox;
}

test('updateCharacterCount handles null and undefined qrText.value without throwing TypeError', () => {
    for (const badValue of [null, undefined]) {
        const sandbox = loadCharCountSandbox(badValue);
        assert.doesNotThrow(() => sandbox.updateCharacterCount(), String(badValue));
        assert.equal(sandbox.charCount.textContent, '0', String(badValue));
    }
});

test('updateCharacterCount sets 0 for non-string qrText.value instead of "undefined"', () => {
    for (const badValue of [12345, {}]) {
        const sandbox = loadCharCountSandbox(badValue);
        sandbox.updateCharacterCount();
        assert.equal(sandbox.charCount.textContent, '0', String(badValue));
    }
});

test('updateCharacterCount happy path writes string length for valid qrText.value', () => {
    const sandbox = loadCharCountSandbox('https://varga.media');
    sandbox.updateCharacterCount();
    assert.equal(sandbox.charCount.textContent, '19');

    sandbox.qrText.value = '';
    sandbox.updateCharacterCount();
    assert.equal(sandbox.charCount.textContent, '0');
});
