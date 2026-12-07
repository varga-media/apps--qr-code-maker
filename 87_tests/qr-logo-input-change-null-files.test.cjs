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

function loadLogoInputHarness() {
    const listeners = new Map();
    const calls = [];

    const sandbox = vm.createContext({
        logoInput: {
            addEventListener(event, handler) {
                listeners.set(event, handler);
            },
        },
        changeLogo(file) {
            calls.push(file);
        },
    });

    vm.runInContext(
        section('logoInput.addEventListener', '// Generate timestamp string'),
        sandbox,
    );

    const changeHandler = listeners.get('change');
    assert.equal(typeof changeHandler, 'function');

    return { changeHandler, calls };
}

test('logoInput change handler handles null/undefined event, target, or files without throwing TypeError', () => {
    const { changeHandler, calls } = loadLogoInputHarness();

    assert.doesNotThrow(() => changeHandler(null));
    assert.doesNotThrow(() => changeHandler(undefined));
    assert.doesNotThrow(() => changeHandler({}));
    assert.doesNotThrow(() => changeHandler({ target: null }));
    assert.doesNotThrow(() => changeHandler({ target: {} }));
    assert.doesNotThrow(() => changeHandler({ target: { files: null } }));
    assert.doesNotThrow(() => changeHandler({ target: { files: [] } }));

    assert.deepEqual(calls, [undefined, undefined, undefined, undefined, undefined, undefined, undefined]);
});

test('logoInput change handler forwards the selected file to changeLogo (happy path)', () => {
    const { changeHandler, calls } = loadLogoInputHarness();
    const mockFile = { name: 'logo.png', size: 128, type: 'image/png' };

    changeHandler({ target: { files: [mockFile] } });

    assert.equal(calls.length, 1);
    assert.strictEqual(calls[0], mockFile);
});
