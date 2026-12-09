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

function loadSetExportEnabled(downloadBtn, shareBtn, sharePending = false) {
    const sandbox = vm.createContext({ downloadBtn, shareBtn, sharePending });
    vm.runInContext(
        section('function setExportEnabled(', 'function invalidatePreview('),
        sandbox,
    );
    return sandbox.setExportEnabled;
}

test('setExportEnabled handles missing downloadBtn or shareBtn without throwing', () => {
    const cases = [
        [null, null],
        [undefined, undefined],
        [null, { disabled: false }],
        [{ disabled: false }, null],
    ];

    for (const [downloadBtn, shareBtn] of cases) {
        const setExportEnabled = loadSetExportEnabled(downloadBtn, shareBtn, false);
        assert.doesNotThrow(() => {
            setExportEnabled(true);
            setExportEnabled(false);
        });
    }
});

test('setExportEnabled updates available button when the other button is missing', () => {
    const shareBtn = { disabled: false };
    const setExportEnabledWithMissingDownload = loadSetExportEnabled(null, shareBtn, false);
    setExportEnabledWithMissingDownload(false);
    assert.equal(shareBtn.disabled, true);
    setExportEnabledWithMissingDownload(true);
    assert.equal(shareBtn.disabled, false);

    const downloadBtn = { disabled: true };
    const setExportEnabledWithMissingShare = loadSetExportEnabled(downloadBtn, null, false);
    setExportEnabledWithMissingShare(true);
    assert.equal(downloadBtn.disabled, false);
});

test('setExportEnabled updates both buttons and respects sharePending when present', () => {
    const downloadBtn = { disabled: true };
    const shareBtn = { disabled: true };
    const setExportEnabled = loadSetExportEnabled(downloadBtn, shareBtn, false);

    setExportEnabled(true);
    assert.equal(downloadBtn.disabled, false);
    assert.equal(shareBtn.disabled, false);

    setExportEnabled(false);
    assert.equal(downloadBtn.disabled, true);
    assert.equal(shareBtn.disabled, true);

    const pendingDownloadBtn = { disabled: true };
    const pendingShareBtn = { disabled: false };
    const setExportEnabledPending = loadSetExportEnabled(pendingDownloadBtn, pendingShareBtn, true);
    setExportEnabledPending(true);
    assert.equal(pendingDownloadBtn.disabled, false);
    assert.equal(pendingShareBtn.disabled, true);
});
