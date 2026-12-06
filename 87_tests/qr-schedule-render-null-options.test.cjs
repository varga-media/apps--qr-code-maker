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

function loadScheduleRenderSandbox() {
    const calls = [];
    let pendingCallback = null;
    let nextTimerId = 1;
    const sandbox = vm.createContext({
        renderTimer: null,
        invalidatePreview() {
            calls.push('invalidatePreview');
        },
        clearError() {
            calls.push('clearError');
        },
        renderPreview() {
            calls.push('renderPreview');
        },
        saveSettings() {
            calls.push('saveSettings');
        },
        window: {
            clearTimeout(id) {
                calls.push(`clearTimeout:${id}`);
            },
            setTimeout(fn, delay) {
                calls.push(`setTimeout:${delay}`);
                pendingCallback = fn;
                return nextTimerId++;
            },
        },
    });
    vm.runInContext(
        section('function scheduleRender(', '// --- Style Presets ---'),
        sandbox,
    );
    return {
        sandbox,
        calls,
        flushTimer() {
            assert.equal(typeof pendingCallback, 'function', 'Expected scheduled timer callback');
            const fn = pendingCallback;
            pendingCallback = null;
            fn();
        },
    };
}

test('scheduleRender handles null options without throwing TypeError', () => {
    const { sandbox, calls, flushTimer } = loadScheduleRenderSandbox();
    assert.doesNotThrow(() => sandbox.scheduleRender(null));
    flushTimer();
    assert.deepEqual(calls, [
        'invalidatePreview',
        'clearTimeout:null',
        'setTimeout:150',
        'clearError',
        'renderPreview',
        'saveSettings',
    ]);
});

test('scheduleRender happy path respects preserveError option and default options', () => {
    const { sandbox, calls, flushTimer } = loadScheduleRenderSandbox();
    sandbox.scheduleRender({ preserveError: true });
    flushTimer();
    assert.deepEqual(calls, [
        'invalidatePreview',
        'clearTimeout:null',
        'setTimeout:150',
        'renderPreview',
        'saveSettings',
    ]);

    calls.length = 0;
    sandbox.scheduleRender();
    flushTimer();
    assert.deepEqual(calls, [
        'invalidatePreview',
        'clearTimeout:1',
        'setTimeout:150',
        'clearError',
        'renderPreview',
        'saveSettings',
    ]);
});
