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

function loadKeydownHarness({ disabled = false } = {}) {
    const listeners = new Map();
    let clickCount = 0;

    const downloadBtn = {
        disabled,
        click() {
            clickCount += 1;
        },
    };

    const sandbox = vm.createContext({
        document: {
            addEventListener(event, handler) {
                listeners.set(event, handler);
            },
        },
        downloadBtn,
    });

    vm.runInContext(
        section('// Cmd/Ctrl+S laedt den aktuellen QR-Code herunter', 'logoInput.addEventListener'),
        sandbox,
    );

    const keydownHandler = listeners.get('keydown');
    assert.equal(typeof keydownHandler, 'function');

    function dispatch(overrides) {
        let prevented = false;
        keydownHandler({
            metaKey: false,
            ctrlKey: false,
            shiftKey: false,
            altKey: false,
            key: '',
            preventDefault() {
                prevented = true;
            },
            ...overrides,
        });
        return prevented;
    }

    return { dispatch, getClickCount: () => clickCount, downloadBtn };
}

test('Cmd/Ctrl+S triggers QR download even when CapsLock produces uppercase S', () => {
    const harness = loadKeydownHarness();

    const preventedMeta = harness.dispatch({ metaKey: true, key: 'S' });
    assert.equal(preventedMeta, true);
    assert.equal(harness.getClickCount(), 1);

    const preventedCtrl = harness.dispatch({ ctrlKey: true, key: 'S' });
    assert.equal(preventedCtrl, true);
    assert.equal(harness.getClickCount(), 2);
});

test('Cmd/Ctrl+Shift+S and Alt+Cmd+S are ignored while lowercase Cmd/Ctrl+s triggers download (happy path)', () => {
    const harness = loadKeydownHarness();

    assert.equal(harness.dispatch({ metaKey: true, shiftKey: true, key: 'S' }), false);
    assert.equal(harness.dispatch({ ctrlKey: true, altKey: true, key: 's' }), false);
    assert.equal(harness.getClickCount(), 0);

    assert.equal(harness.dispatch({ metaKey: true, key: 's' }), true);
    assert.equal(harness.getClickCount(), 1);

    harness.downloadBtn.disabled = true;
    assert.equal(harness.dispatch({ ctrlKey: true, key: 's' }), true);
    assert.equal(harness.getClickCount(), 1);
});
