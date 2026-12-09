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

function loadClearError(errorMessage) {
    const sandbox = vm.createContext({ errorMessage });
    vm.runInContext(
        section('function clearError(', 'function setStatus('),
        sandbox,
    );
    return sandbox.clearError;
}

test('clearError handles missing errorMessage element without throwing', () => {
    for (const missing of [null, undefined]) {
        const clearError = loadClearError(missing);
        assert.doesNotThrow(() => {
            clearError();
        });
    }
});

test('clearError clears textContent and hides errorMessage when present', () => {
    const errorMessage = { textContent: 'Fehler beim Download.', hidden: false };
    const clearError = loadClearError(errorMessage);
    clearError();
    assert.equal(errorMessage.textContent, '');
    assert.equal(errorMessage.hidden, true);
});
