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

function loadShowUndoToast(undoToast) {
    const cleared = [];
    const scheduled = [];
    const sandbox = vm.createContext({
        undoToast,
        undoTimer: 7,
        undoSnapshot: { tab: 'link' },
        window: {
            clearTimeout(id) {
                cleared.push(id);
            },
            setTimeout(fn, delay) {
                scheduled.push({ fn, delay });
                return 42;
            },
        },
    });
    vm.runInContext(
        section('function showUndoToast(', 'function resetApp('),
        sandbox,
    );
    return { sandbox, cleared, scheduled };
}

test('showUndoToast handles missing undoToast element without throwing', () => {
    for (const missing of [null, undefined]) {
        const { sandbox, cleared, scheduled } = loadShowUndoToast(missing);
        assert.doesNotThrow(() => {
            sandbox.showUndoToast();
        });
        assert.deepEqual(cleared, []);
        assert.deepEqual(scheduled, []);
        assert.equal(sandbox.undoTimer, 7);
    }
});

test('showUndoToast reveals toast, resets timer, and hides toast after timeout when present', () => {
    const undoToast = { hidden: true };
    const { sandbox, cleared, scheduled } = loadShowUndoToast(undoToast);
    sandbox.showUndoToast();

    assert.equal(undoToast.hidden, false);
    assert.deepEqual(cleared, [7]);
    assert.equal(scheduled.length, 1);
    assert.equal(scheduled[0].delay, 6000);
    assert.equal(sandbox.undoTimer, 42);
    assert.deepEqual(sandbox.undoSnapshot, { tab: 'link' });

    scheduled[0].fn();
    assert.equal(undoToast.hidden, true);
    assert.equal(sandbox.undoSnapshot, null);
});
