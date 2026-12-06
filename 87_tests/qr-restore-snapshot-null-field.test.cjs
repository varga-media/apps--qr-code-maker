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

function loadRestoreSnapshotContext() {
    const logoInput = { value: 'old.png' };
    const wifiHidden = { checked: false };
    const logoEnabled = { checked: false };
    const useBadge = { checked: false };
    const logoName = { textContent: '' };
    const moduleScale = { value: '92' };
    const moduleScaleVal = { textContent: '' };
    const logoSize = { value: '20' };
    const logoSizeVal = { textContent: '' };
    let scheduled = 0;

    const sandbox = vm.createContext({
        TYPE_LABELS: { link: 'Link', text: 'Text' },
        logoInput,
        wifiHidden,
        logoEnabled,
        useBadge,
        uploadedLogo: null,
        logoName,
        currentPreset: 'orchid',
        moduleScale,
        moduleScaleVal,
        logoSize,
        logoSizeVal,
        document: {
            querySelector() {
                return { dataset: { tab: 'link' } };
            },
        },
        stopLogoLoad() {},
        activateTab() {},
        setColorMode() {},
        markPreset() {},
        setSelectedFormat() {},
        updateCharacterCount() {},
        updateTypeSuggestion() {},
        updateLogoState() {},
        updateBrandingSummary() {},
        scheduleRender() {
            scheduled += 1;
        },
    });
    vm.runInContext(section('function restoreSnapshot(', 'function showUndoToast('), sandbox);
    return { sandbox, getScheduled: () => scheduled };
}

test('restoreSnapshot skips null, non-object, and missing-value field entries without throwing TypeError', () => {
    const { sandbox, getScheduled } = loadRestoreSnapshotContext();
    const validField = { value: 'initial' };
    const untouchedField = { value: 'keep-me' };
    const undefinedValField = { value: 'keep-undefined' };

    assert.doesNotThrow(() => {
        sandbox.restoreSnapshot({
            tab: 'link',
            fields: [null, undefined, 'not-an-object', validField, undefinedValField, untouchedField],
            values: ['a', 'b', 'c', 'restored', undefined],
            checks: [true, false, true],
            logo: null,
            logoLabel: 'Kein Logo',
            preset: 'orchid',
            mode: 'solid',
            format: 'png',
        });
    });

    assert.equal(validField.value, 'restored');
    assert.equal(undefinedValField.value, 'keep-undefined');
    assert.equal(untouchedField.value, 'keep-me');
    assert.equal(getScheduled(), 1);
});

test('restoreSnapshot restores valid fields including empty string values', () => {
    const { sandbox, getScheduled } = loadRestoreSnapshotContext();
    const fieldA = { value: 'old-a' };
    const fieldB = { value: 'old-b' };

    sandbox.restoreSnapshot({
        tab: 'text',
        fields: [fieldA, fieldB],
        values: ['https://example.com', ''],
        checks: [false, true, false],
        logo: null,
        logoLabel: 'Kein Logo',
        preset: 'custom',
        mode: 'solid',
        format: 'svg',
    });

    assert.equal(fieldA.value, 'https://example.com');
    assert.equal(fieldB.value, '');
    assert.equal(getScheduled(), 1);
});
