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

function loadSuggestionSandbox(qrTextValue) {
    const sandbox = vm.createContext({
        CONTROL_CHAR_RE: /[\x00-\x1f\x7f-\x9f]/,
        EMAIL_ADDRESS_RE: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        qrText: { value: qrTextValue },
        typeSuggestion: { hidden: false },
        typeSuggestionText: { textContent: '' },
        isValidPhoneSyntax: () => true,
    });
    vm.runInContext(
        section('const PAYLOAD_PATTERNS = [', 'function applyTypeSuggestion() {') +
        '\nthis._getSuggestionTarget = () => suggestionTarget;\n',
        sandbox,
    );
    return sandbox;
}

test('updateTypeSuggestion handles null, undefined, or non-string qrText.value without throwing TypeError', () => {
    for (const badValue of [null, undefined, 12345, {}]) {
        const sandbox = loadSuggestionSandbox(badValue);
        sandbox.updateTypeSuggestion();
        assert.equal(sandbox.typeSuggestion.hidden, true, String(badValue));
        assert.equal(sandbox._getSuggestionTarget(), null, String(badValue));
    }
});

test('updateTypeSuggestion happy path detects mailto link when qrText.value is a valid string', () => {
    const sandbox = loadSuggestionSandbox('  mailto:user@example.com  ');
    sandbox.updateTypeSuggestion();
    assert.equal(sandbox.typeSuggestion.hidden, false);
    assert.equal(sandbox.typeSuggestionText.textContent, 'E-Mail-Link erkannt');
    const target = sandbox._getSuggestionTarget();
    assert.equal(target.target, 'email');
    assert.equal(target.value, 'mailto:user@example.com');
});
