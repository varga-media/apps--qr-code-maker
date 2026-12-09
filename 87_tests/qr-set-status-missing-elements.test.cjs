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

function loadSetStatus(statusCard, statusText, statusSubtext) {
    const sandbox = vm.createContext({ statusCard, statusText, statusSubtext });
    vm.runInContext(
        section('function setStatus(', '// --- Input Sanitization ---'),
        sandbox,
    );
    return sandbox.setStatus;
}

test('setStatus handles missing DOM elements or missing dataset without throwing', () => {
    const cases = [
        [null, null, null],
        [undefined, undefined, undefined],
        [{}, { textContent: '' }, { textContent: '' }],
        [{ dataset: {} }, null, { textContent: '' }],
        [{ dataset: {} }, { textContent: '' }, null],
    ];

    for (const [statusCard, statusText, statusSubtext] of cases) {
        const setStatus = loadSetStatus(statusCard, statusText, statusSubtext);
        assert.doesNotThrow(() => {
            setStatus('ready', 'Bereit', 'Alles ok');
        });
    }
});

test('setStatus updates available elements when another element is missing', () => {
    const statusText = { textContent: '' };
    const statusSubtext = { textContent: '' };
    const setStatus = loadSetStatus(null, statusText, statusSubtext);
    setStatus('warn', 'Hinweis', 'Kontrast pruefen');
    assert.equal(statusText.textContent, 'Hinweis');
    assert.equal(statusSubtext.textContent, 'Kontrast pruefen');
});

test('setStatus updates dataset and textContent when all elements are present', () => {
    const statusCard = { dataset: { state: 'idle' } };
    const statusText = { textContent: '' };
    const statusSubtext = { textContent: '' };
    const setStatus = loadSetStatus(statusCard, statusText, statusSubtext);
    setStatus('ok', 'QR-Code bereit', 'Scanbar');
    assert.equal(statusCard.dataset.state, 'ok');
    assert.equal(statusText.textContent, 'QR-Code bereit');
    assert.equal(statusSubtext.textContent, 'Scanbar');
});
