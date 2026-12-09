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

function loadShowError(errorMessage) {
    const sandbox = vm.createContext({ errorMessage });
    vm.runInContext(
        section('function showError(', 'function clearError('),
        sandbox,
    );
    return sandbox.showError;
}

test('showError handles missing errorMessage element without throwing', () => {
    const showError = loadShowError(null);
    assert.doesNotThrow(() => {
        showError('Fehler beim Download.');
    });
});

test('showError updates errorMessage even when scrollIntoView is unavailable', () => {
    const errorMessage = { textContent: '', hidden: true };
    const showError = loadShowError(errorMessage);
    assert.doesNotThrow(() => {
        showError('Ungueltige Datei.');
    });
    assert.equal(errorMessage.textContent, 'Ungueltige Datei.');
    assert.equal(errorMessage.hidden, false);
});

test('showError updates errorMessage and calls scrollIntoView when available', () => {
    const scrollCalls = [];
    const errorMessage = {
        textContent: '',
        hidden: true,
        scrollIntoView(opts) {
            scrollCalls.push({ behavior: opts.behavior, block: opts.block });
        },
    };
    const showError = loadShowError(errorMessage);
    showError('Netzwerkfehler.');
    assert.equal(errorMessage.textContent, 'Netzwerkfehler.');
    assert.equal(errorMessage.hidden, false);
    assert.deepEqual(scrollCalls, [{ behavior: 'smooth', block: 'nearest' }]);
});
