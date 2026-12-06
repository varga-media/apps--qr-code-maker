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

function createTab(name, selected = false) {
    const attrs = new Map([['aria-selected', selected ? 'true' : 'false']]);
    let focusCount = 0;
    return {
        dataset: { tab: name },
        addEventListener() {},
        getAttribute(attr) { return attrs.get(attr) ?? null; },
        setAttribute(attr, value) { attrs.set(attr, value); },
        focus() { focusCount += 1; },
        get focusCount() { return focusCount; },
    };
}

function loadTabListHarness(tabs) {
    const tabListListeners = new Map();
    const activated = [];
    let moreBtnFocusCount = 0;
    const moreTypesBtn = {
        addEventListener() {},
        setAttribute() {},
        focus() { moreBtnFocusCount += 1; },
    };
    const tabList = {
        addEventListener(type, fn) {
            if (!tabListListeners.has(type)) tabListListeners.set(type, []);
            tabListListeners.get(type).push(fn);
        },
    };
    const sandbox = vm.createContext({
        moreTypesMenu: { hidden: true },
        moreTypesBtn,
        PRIMARY_TYPES: ['link', 'wifi', 'text'],
        MENU_TYPE_LABELS: {},
        TYPE_LABELS: {},
        currentTab: 'link',
        document: {
            querySelectorAll(selector) {
                return selector === '.tab' ? tabs : [];
            },
            querySelector(selector) {
                return selector === '[role="tablist"]' ? tabList : null;
            },
            addEventListener() {},
        },
        activateTab(target) {
            activated.push(target);
            if (!target) return;
            for (const tab of tabs) {
                tab.setAttribute('aria-selected', tab === target ? 'true' : 'false');
            }
        },
    });

    vm.runInContext(
        section('function closeMoreMenu(', 'function activateTab(') +
        section('function initTabs(', '// --- QR Code Input Extraction ---'),
        sandbox,
    );
    sandbox.initTabs();
    const keydownListeners = tabListListeners.get('keydown') || [];
    assert.equal(keydownListeners.length, 1, 'Expected one tablist keydown listener');
    return {
        activated,
        get moreBtnFocusCount() { return moreBtnFocusCount; },
        dispatchKeydown(key) {
            let prevented = false;
            keydownListeners[0]({
                key,
                preventDefault() { prevented = true; },
            });
            return prevented;
        },
    };
}

test('initTabs tablist keydown handles empty tab list without throwing TypeError', () => {
    for (const key of ['Home', 'End', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
        const harness = loadTabListHarness([]);
        let prevented = false;
        assert.doesNotThrow(() => {
            prevented = harness.dispatchKeydown(key);
        });
        assert.equal(prevented, false);
        assert.equal(harness.activated.length, 0);
        assert.equal(harness.moreBtnFocusCount, 0);
    }
});

test('initTabs tablist keydown preserves ArrowRight, ArrowLeft, Home, and End navigation for non-empty tabs', () => {
    const linkTab = createTab('link', true);
    const wifiTab = createTab('wifi', false);
    const emailTab = createTab('email', false);
    const harness = loadTabListHarness([linkTab, wifiTab, emailTab]);

    assert.equal(harness.dispatchKeydown('ArrowRight'), true);
    assert.equal(harness.activated[0], wifiTab);
    assert.equal(wifiTab.focusCount, 1);

    assert.equal(harness.dispatchKeydown('End'), true);
    assert.equal(harness.activated[1], emailTab);
    assert.equal(harness.moreBtnFocusCount, 1);

    assert.equal(harness.dispatchKeydown('Home'), true);
    assert.equal(harness.activated[2], linkTab);
    assert.equal(linkTab.focusCount, 1);

    assert.equal(harness.dispatchKeydown('ArrowLeft'), true);
    assert.equal(harness.activated[3], emailTab);
    assert.equal(harness.moreBtnFocusCount, 2);
});
