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

function loadReadLogoFileSandbox(behavior = 'load') {
    class MockFileReader {
        constructor() {
            this.result = null;
            this.onload = null;
            this.onerror = null;
            this.onabort = null;
            this.onloadend = null;
        }
        abort() {
            this.onabort?.();
            this.onloadend?.();
        }
        readAsArrayBuffer(file) {
            if (behavior === 'sync-throw') {
                throw new TypeError('Failed to execute readAsArrayBuffer');
            }
            this.result = file;
            this.onload?.();
            this.onloadend?.();
        }
    }

    const sandbox = vm.createContext({
        FileReader: MockFileReader,
    });
    vm.runInContext(
        section('function readLogoFile(', 'function canonicalizeLogoSource('),
        sandbox,
    );
    return sandbox;
}

test('readLogoFile rejects cleanly without leaking abort listener when method is invalid', async () => {
    const sandbox = loadReadLogoFileSandbox('load');
    let added = 0;
    let removed = 0;
    const signal = {
        throwIfAborted() {},
        addEventListener() { added++; },
        removeEventListener() { removed++; },
    };

    for (const badMethod of [null, undefined, 'invalidMethod', 123]) {
        await assert.rejects(
            sandbox.readLogoFile(new Uint8Array([1]), badMethod, signal),
            (err) => err && err.name === 'Error' && err.message === 'Fehler beim Lesen der Datei.',
        );
    }
    assert.equal(added, 0);
    assert.equal(removed, 0);
});

test('readLogoFile removes abort listener and rejects cleanly when reader method throws synchronously', async () => {
    const sandbox = loadReadLogoFileSandbox('sync-throw');
    let added = 0;
    let removed = 0;
    const signal = {
        throwIfAborted() {},
        addEventListener() { added++; },
        removeEventListener() { removed++; },
    };

    await assert.rejects(
        sandbox.readLogoFile(null, 'readAsArrayBuffer', signal),
        (err) => err && err.name === 'Error' && err.message === 'Fehler beim Lesen der Datei.',
    );
    assert.equal(added, 1);
    assert.equal(removed, 1);
});

test('readLogoFile preserves valid readAsArrayBuffer happy path', async () => {
    const sandbox = loadReadLogoFileSandbox('load');
    const controller = new AbortController();
    const payload = new Uint8Array([7, 8, 9]);

    const result = await sandbox.readLogoFile(payload, 'readAsArrayBuffer', controller.signal);
    assert.strictEqual(result, payload);
});
