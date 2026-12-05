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

function loadShareContext(navigatorOverride) {
    const clicks = {};
    const history = [];
    const errors = [];
    const statuses = [];
    const blob = new Blob(['png-bytes'], { type: 'image/png' });
    const sandbox = vm.createContext({
        Blob,
        File,
        downloadBtn: { disabled: false, addEventListener: (_, listener) => { clicks.download = listener; } },
        shareBtn: { disabled: false, addEventListener: (_, listener) => { clicks.share = listener; } },
        exportPreview: {
            canvas: { toBlob: callback => callback(blob) },
            qr: {},
            options: {},
            type: 'WLAN',
            payload: 'WIFI:T:WPA;S:Studio;P:secret;H:false;;',
        },
        sharePending: false,
        selectedFormat: 'png',
        navigator: navigatorOverride,
        getTimestampSuffix: () => '20261205-190000',
        downloadBlob() {},
        getHistory: () => history.slice(),
        saveHistory: items => history.splice(0, history.length, ...items),
        renderHistory() {},
        showError: message => errors.push(message),
        setStatus: (...args) => statuses.push(args),
    });
    vm.runInContext(
        section('function canvasToBlob(', 'function downloadBlob(') +
        section('function recordExport(', '// --- Reset + Undo ---') +
        section("downloadBtn.addEventListener('click'", '// --- Init ---'),
        sandbox,
    );
    return { sandbox, clicks, history, errors, statuses };
}

test('successful native file share records a share entry in export history', async () => {
    let sharedCount = 0;
    const { sandbox, clicks, history, errors } = loadShareContext({
        canShare: () => true,
        share: async () => { sharedCount += 1; },
    });

    await clicks.share();

    assert.equal(sharedCount, 1);
    assert.deepEqual(errors, []);
    assert.equal(sandbox.shareBtn.disabled, false);
    assert.equal(history.length, 1);
    assert.equal(history[0].format, 'share');
    assert.equal(history[0].type, 'WLAN');
});

test('canceling the native share sheet with AbortError does not display an unavailable error', async () => {
    const { sandbox, clicks, history, errors } = loadShareContext({
        canShare: () => true,
        share: async () => {
            throw new DOMException('Share canceled', 'AbortError');
        },
    });

    await clicks.share();

    assert.deepEqual(errors, []);
    assert.deepEqual(history, []);
    assert.equal(sandbox.shareBtn.disabled, false);
});

test('non-AbortError failure from navigator.share still reports sharing unavailable', async () => {
    const { sandbox, clicks, history, errors } = loadShareContext({
        canShare: () => true,
        share: async () => {
            throw new DOMException('Not allowed', 'NotAllowedError');
        },
    });

    await clicks.share();

    assert.equal(errors.length, 1);
    assert.match(errors[0], /Teilen ist in diesem Browser nicht verfuegbar/);
    assert.deepEqual(history, []);
    assert.equal(sandbox.shareBtn.disabled, false);
});
