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

function loadInitStylePresetsHarness(advancedElement) {
    const appendedButtons = [];
    const sandbox = vm.createContext({
        STYLE_PRESETS: {
            orchid: { label: 'Orchid' },
        },
        currentPreset: 'orchid',
        stylePresetsDiv: {
            appendChild(el) {
                appendedButtons.push(el);
            },
        },
        renderPresetThumb() {},
        applyStylePreset() {},
        document: {
            createElement(tag) {
                const listeners = new Map();
                const classes = new Set();
                return {
                    tag,
                    type: '',
                    className: '',
                    dataset: {},
                    textContent: '',
                    children: [],
                    classList: {
                        toggle(name, force) {
                            if (force) classes.add(name);
                            else classes.delete(name);
                        },
                        contains(name) {
                            return classes.has(name);
                        },
                    },
                    append(...nodes) {
                        this.children.push(...nodes);
                    },
                    addEventListener(type, fn) {
                        if (!listeners.has(type)) listeners.set(type, []);
                        listeners.get(type).push(fn);
                    },
                    click() {
                        for (const fn of listeners.get('click') || []) fn();
                    },
                };
            },
            querySelectorAll(selector) {
                return selector === '.style-preset' ? appendedButtons : [];
            },
            getElementById(id) {
                return id === 'advancedDetails' ? advancedElement : null;
            },
        },
    });

    vm.runInContext(
        section('function markPreset(', '// --- Color Mode + Swatches ---'),
        sandbox,
    );
    sandbox.initStylePresets();
    const customBtn = appendedButtons.find(btn => btn.dataset.stylePreset === 'custom');
    assert.ok(customBtn, 'Expected custom style preset button');
    return { sandbox, customBtn };
}

test('initStylePresets custom button handles missing advancedDetails without throwing and marks custom preset', () => {
    const { sandbox, customBtn } = loadInitStylePresetsHarness(null);
    assert.doesNotThrow(() => {
        customBtn.click();
    });
    assert.equal(sandbox.currentPreset, 'custom');
    assert.equal(customBtn.classList.contains('active'), true);
});

test('initStylePresets custom button opens advancedDetails even when scrollIntoView is unavailable', () => {
    const advanced = { open: false };
    const { sandbox, customBtn } = loadInitStylePresetsHarness(advanced);
    assert.doesNotThrow(() => {
        customBtn.click();
    });
    assert.equal(advanced.open, true);
    assert.equal(sandbox.currentPreset, 'custom');
    assert.equal(customBtn.classList.contains('active'), true);
});

test('initStylePresets custom button opens and scrolls advancedDetails when present', () => {
    const scrollCalls = [];
    const advanced = {
        open: false,
        scrollIntoView(opts) {
            scrollCalls.push({ ...opts });
        },
    };
    const { sandbox, customBtn } = loadInitStylePresetsHarness(advanced);
    customBtn.click();
    assert.equal(advanced.open, true);
    assert.deepEqual(scrollCalls, [{ behavior: 'smooth', block: 'nearest' }]);
    assert.equal(sandbox.currentPreset, 'custom');
    assert.equal(customBtn.classList.contains('active'), true);
});
