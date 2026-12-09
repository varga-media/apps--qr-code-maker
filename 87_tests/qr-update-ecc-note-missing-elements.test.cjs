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

function loadUpdateEccNote(eccNote, eccLevel, logoEnabled, uploadedLogo) {
    const sandbox = vm.createContext({ eccNote, eccLevel, logoEnabled, uploadedLogo });
    vm.runInContext(
        section('function updateEccNote(', '// --- Type Auto-Detection'),
        sandbox,
    );
    return sandbox.updateEccNote;
}

test('updateEccNote handles missing DOM elements without throwing', () => {
    const cases = [
        [null, null, null, null],
        [undefined, undefined, undefined, null],
        [null, { value: 'auto' }, { checked: true }, { src: 'logo' }],
        [{ hidden: false }, null, { checked: true }, { src: 'logo' }],
        [{ hidden: false }, { value: 'auto' }, null, { src: 'logo' }],
    ];

    for (const [eccNote, eccLevel, logoEnabled, uploadedLogo] of cases) {
        const updateEccNote = loadUpdateEccNote(eccNote, eccLevel, logoEnabled, uploadedLogo);
        assert.doesNotThrow(() => {
            updateEccNote();
        });
        if (eccNote) {
            assert.equal(eccNote.hidden, true);
        }
    }
});

test('updateEccNote shows note only when eccLevel is auto, logoEnabled is checked, and uploadedLogo is present', () => {
    const eccNote = { hidden: true };
    const updateActive = loadUpdateEccNote(eccNote, { value: 'auto' }, { checked: true }, { src: 'logo' });
    updateActive();
    assert.equal(eccNote.hidden, false);

    const updateManualEcc = loadUpdateEccNote(eccNote, { value: 'H' }, { checked: true }, { src: 'logo' });
    updateManualEcc();
    assert.equal(eccNote.hidden, true);

    const updateLogoDisabled = loadUpdateEccNote(eccNote, { value: 'auto' }, { checked: false }, { src: 'logo' });
    updateLogoDisabled();
    assert.equal(eccNote.hidden, true);

    const updateNoLogo = loadUpdateEccNote(eccNote, { value: 'auto' }, { checked: true }, null);
    updateNoLogo();
    assert.equal(eccNote.hidden, true);
});
