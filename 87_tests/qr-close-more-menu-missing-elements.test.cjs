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

function loadCloseMoreMenu(overrides = {}) {
    const sandbox = vm.createContext({
        moreTypesMenu: null,
        moreTypesBtn: null,
        ...overrides,
    });
    vm.runInContext(
        section('function closeMoreMenu(', 'function updateMoreChip('),
        sandbox,
    );
    return sandbox.closeMoreMenu;
}

test('closeMoreMenu does not throw when moreTypesMenu and moreTypesBtn are null or undefined', () => {
    for (const missing of [null, undefined]) {
        const closeMoreMenu = loadCloseMoreMenu({
            moreTypesMenu: missing,
            moreTypesBtn: missing,
        });
        assert.doesNotThrow(() => {
            closeMoreMenu();
        });
    }
});

test('closeMoreMenu updates available element when the other is missing', () => {
    const attrs = {};
    const moreTypesBtn = {
        setAttribute(name, value) {
            attrs[name] = value;
        },
    };
    const closeWithoutMenu = loadCloseMoreMenu({
        moreTypesMenu: null,
        moreTypesBtn,
    });
    assert.doesNotThrow(() => closeWithoutMenu());
    assert.equal(attrs['aria-expanded'], 'false');

    const moreTypesMenu = { hidden: false };
    const closeWithoutBtn = loadCloseMoreMenu({
        moreTypesMenu,
        moreTypesBtn: null,
    });
    assert.doesNotThrow(() => closeWithoutBtn());
    assert.equal(moreTypesMenu.hidden, true);
});

test('closeMoreMenu hides menu and sets aria-expanded to false when both elements are present', () => {
    const moreTypesMenu = { hidden: false };
    const attrs = { 'aria-expanded': 'true' };
    const moreTypesBtn = {
        setAttribute(name, value) {
            attrs[name] = value;
        },
    };
    const closeMoreMenu = loadCloseMoreMenu({
        moreTypesMenu,
        moreTypesBtn,
    });

    closeMoreMenu();

    assert.equal(moreTypesMenu.hidden, true);
    assert.equal(attrs['aria-expanded'], 'false');
});
