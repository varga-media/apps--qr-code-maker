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

function createMockDocument() {
    return {
        createElement(tag) {
            return {
                tagName: tag.toUpperCase(),
                textContent: '',
                children: [],
                append(...nodes) {
                    this.children.push(...nodes);
                },
            };
        },
    };
}

function loadRenderHistory(overrides = {}) {
    const sandbox = vm.createContext({
        historyList: null,
        getHistory: () => [],
        document: createMockDocument(),
        ...overrides,
    });
    vm.runInContext(
        section('function renderHistory(', 'function recordExport('),
        sandbox,
    );
    return sandbox.renderHistory;
}

test('renderHistory returns safely when historyList is missing (null or undefined)', () => {
    for (const missingList of [null, undefined]) {
        let called = false;
        const renderHistory = loadRenderHistory({
            historyList: missingList,
            getHistory: () => {
                called = true;
                return [];
            },
        });
        assert.doesNotThrow(() => {
            renderHistory();
        });
        assert.equal(called, false);
    }
});

test('renderHistory renders empty-state item when history is empty', () => {
    const appended = [];
    const historyList = {
        innerHTML: 'old',
        appendChild(node) {
            appended.push(node);
        },
    };
    const renderHistory = loadRenderHistory({
        historyList,
        getHistory: () => [],
    });

    renderHistory();

    assert.equal(historyList.innerHTML, '');
    assert.equal(appended.length, 1);
    assert.equal(appended[0].tagName, 'LI');
    assert.equal(appended[0].textContent, 'Noch keine Exporte.');
});

test('renderHistory renders formatted history entries when history is non-empty', () => {
    const appended = [];
    const historyList = {
        innerHTML: 'old',
        appendChild(node) {
            appended.push(node);
        },
    };
    const renderHistory = loadRenderHistory({
        historyList,
        getHistory: () => [
            { type: 'Link', format: 'png', time: '09.12., 16:00' },
            { type: 'WLAN', format: 'svg', time: '09.12., 15:30' },
        ],
    });

    renderHistory();

    assert.equal(historyList.innerHTML, '');
    assert.equal(appended.length, 2);
    assert.equal(appended[0].tagName, 'LI');
    assert.equal(appended[0].children.length, 2);
    assert.equal(appended[0].children[0].textContent, 'Link - PNG');
    assert.equal(appended[0].children[1].textContent, '09.12., 16:00');
    assert.equal(appended[1].children[0].textContent, 'WLAN - SVG');
    assert.equal(appended[1].children[1].textContent, '09.12., 15:30');
});
