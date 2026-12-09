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
            if (behavior === 'abort') {
                return;
            }
            if (behavior === 'error') {
                this.onerror?.();
                this.onloadend?.();
                return;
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

test('readLogoFile handles null or omitted AbortSignal without throwing TypeError', async () => {
    const sandbox = loadReadLogoFileSandbox('load');
    const payload = new Uint8Array([1, 2, 3]);

    const resultNull = await sandbox.readLogoFile(payload, 'readAsArrayBuffer', null);
    assert.strictEqual(resultNull, payload);

    const resultUndefined = await sandbox.readLogoFile(payload, 'readAsArrayBuffer', undefined);
    assert.strictEqual(resultUndefined, payload);
});

test('readLogoFile happy path resolves with valid AbortSignal and rejects on abort', async () => {
    const loadSandbox = loadReadLogoFileSandbox('load');
    const controller = new AbortController();
    const payload = new Uint8Array([4, 5, 6]);

    const result = await loadSandbox.readLogoFile(payload, 'readAsArrayBuffer', controller.signal);
    assert.strictEqual(result, payload);

    const abortSandbox = loadReadLogoFileSandbox('abort');
    const abortController = new AbortController();
    const promise = abortSandbox.readLogoFile(payload, 'readAsArrayBuffer', abortController.signal);
    const reason = new Error('aborted');
    abortController.abort(reason);
    await assert.rejects(promise, (err) => err === reason);
});
