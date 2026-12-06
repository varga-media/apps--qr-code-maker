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

function loadColorModeSandbox() {
    const toggled = [];
    const markedPresets = [];
    let renderCalls = 0;
    const modeBtns = ['solid', 'gradient', 'transparent'].map(colorMode => ({
        dataset: { colorMode },
        classList: {
            toggle(cls, active) {
                toggled.push({ colorMode, cls, active });
            },
        },
    }));
    const sandbox = vm.createContext({
        colorMode: 'solid',
        document: {
            querySelectorAll(selector) {
                return selector === '.mode-btn' ? modeBtns : [];
            },
        },
        gradientField: { hidden: true },
        bgField: { hidden: false },
        markPreset(name) {
            markedPresets.push(name);
        },
        scheduleRender() {
            renderCalls += 1;
        },
    });
    vm.runInContext(
        section('function setColorMode(', 'function initColorSwatches('),
        sandbox,
    );
    return { sandbox, toggled, markedPresets, getRenderCalls: () => renderCalls };
}

test('setColorMode handles null opts without throwing TypeError', () => {
    const { sandbox, markedPresets, getRenderCalls } = loadColorModeSandbox();
    assert.doesNotThrow(() => sandbox.setColorMode('gradient', null));
    assert.equal(sandbox.colorMode, 'gradient');
    assert.equal(sandbox.gradientField.hidden, false);
    assert.equal(sandbox.bgField.hidden, false);
    assert.deepEqual(markedPresets, ['custom']);
    assert.equal(getRenderCalls(), 1);
});

test('setColorMode happy path respects silent option and default opts', () => {
    const { sandbox, markedPresets, getRenderCalls } = loadColorModeSandbox();
    sandbox.setColorMode('transparent', { silent: true });
    assert.equal(sandbox.colorMode, 'transparent');
    assert.equal(sandbox.gradientField.hidden, true);
    assert.equal(sandbox.bgField.hidden, true);
    assert.deepEqual(markedPresets, []);
    assert.equal(getRenderCalls(), 0);

    sandbox.setColorMode('solid');
    assert.equal(sandbox.colorMode, 'solid');
    assert.equal(sandbox.gradientField.hidden, true);
    assert.equal(sandbox.bgField.hidden, false);
    assert.deepEqual(markedPresets, ['custom']);
    assert.equal(getRenderCalls(), 1);
});
