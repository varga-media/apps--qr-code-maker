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

function loadInitTabsHarness() {
    const docListeners = new Map();
    const moreTypesMenu = { hidden: false };
    const attrs = new Map();
    const moreTypesBtn = {
        addEventListener() {},
        setAttribute(name, value) { attrs.set(name, value); },
        getAttribute(name) { return attrs.get(name); },
        focus() {},
    };
    const sandbox = vm.createContext({
        moreTypesMenu,
        moreTypesBtn,
        PRIMARY_TYPES: ['link', 'wifi', 'text'],
        MENU_TYPE_LABELS: {},
        TYPE_LABELS: {},
        currentTab: 'link',
        document: {
            querySelectorAll() { return []; },
            querySelector() { return null; },
            addEventListener(type, fn) {
                if (!docListeners.has(type)) docListeners.set(type, []);
                docListeners.get(type).push(fn);
            },
        },
        activateTab() {},
    });

    vm.runInContext(
        section('function closeMoreMenu(', 'function activateTab(') +
        section('function initTabs(', '// --- QR Code Input Extraction ---'),
        sandbox,
    );
    sandbox.initTabs();
    const clickListeners = docListeners.get('click') || [];
    assert.equal(clickListeners.length, 1, 'Expected one document click listener');
    return {
        moreTypesMenu,
        moreTypesBtn,
        dispatchClick(event) {
            clickListeners[0](event);
        },
    };
}

test('initTabs document click closes open more-types menu when event target is null or lacks closest()', () => {
    for (const target of [null, undefined, {}]) {
        const { moreTypesMenu, moreTypesBtn, dispatchClick } = loadInitTabsHarness();
        moreTypesMenu.hidden = false;
        moreTypesBtn.setAttribute('aria-expanded', 'true');

        assert.doesNotThrow(() => {
            dispatchClick({ target });
        });
        assert.equal(moreTypesMenu.hidden, true);
        assert.equal(moreTypesBtn.getAttribute('aria-expanded'), 'false');
    }
});

test('initTabs document click keeps menu open inside .more-wrap and closes it outside .more-wrap', () => {
    const inside = loadInitTabsHarness();
    inside.moreTypesMenu.hidden = false;
    inside.moreTypesBtn.setAttribute('aria-expanded', 'true');
    inside.dispatchClick({
        target: { closest(selector) { return selector === '.more-wrap' ? {} : null; } },
    });
    assert.equal(inside.moreTypesMenu.hidden, false);
    assert.equal(inside.moreTypesBtn.getAttribute('aria-expanded'), 'true');

    const outside = loadInitTabsHarness();
    outside.moreTypesMenu.hidden = false;
    outside.moreTypesBtn.setAttribute('aria-expanded', 'true');
    outside.dispatchClick({
        target: { closest() { return null; } },
    });
    assert.equal(outside.moreTypesMenu.hidden, true);
    assert.equal(outside.moreTypesBtn.getAttribute('aria-expanded'), 'false');
});
