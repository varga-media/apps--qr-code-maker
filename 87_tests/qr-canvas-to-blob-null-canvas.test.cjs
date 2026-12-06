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

function loadExportSandbox() {
    const sandbox = vm.createContext({ Blob });
    vm.runInContext(
        section('function canvasToBlob(', 'function downloadBlob('),
        sandbox,
    );
    return sandbox;
}

test('canvasToBlob rejects with Canvas export failed for null, undefined, or invalid canvas inputs instead of throwing TypeError', async () => {
    const sandbox = loadExportSandbox();
    for (const badCanvas of [null, undefined, '', 123, {}, { toBlob: 'not-a-function' }]) {
        await assert.rejects(
            () => sandbox.canvasToBlob(badCanvas, 'image/png'),
            { name: 'Error', message: 'Canvas export failed' },
            `Expected Canvas export failed for ${String(badCanvas)}`,
        );
    }
    await assert.rejects(
        () => sandbox.buildExportBlob({ canvas: null }, 'png'),
        { name: 'Error', message: 'Canvas export failed' },
    );
});

test('canvasToBlob resolves valid PNG blobs and rejects empty or wrong-type blobs', async () => {
    const sandbox = loadExportSandbox();
    const validBlob = { size: 42, type: 'image/png' };
    const validCanvas = { toBlob: (cb) => cb(validBlob) };
    assert.equal(await sandbox.canvasToBlob(validCanvas, 'image/png'), validBlob);
    assert.equal(await sandbox.buildExportBlob({ canvas: validCanvas }, 'png'), validBlob);

    for (const badBlob of [null, { size: 0, type: 'image/png' }, { size: 42, type: 'image/jpeg' }]) {
        await assert.rejects(
            () => sandbox.canvasToBlob({ toBlob: (cb) => cb(badBlob) }, 'image/png'),
            { name: 'Error', message: 'Canvas export failed' },
        );
    }
});
