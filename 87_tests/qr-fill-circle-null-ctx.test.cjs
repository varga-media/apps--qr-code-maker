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

function loadSandbox() {
    const sandbox = vm.createContext({});
    vm.runInContext(
        section('function fillCircle(', 'function getModuleFill('),
        sandbox,
    );
    return sandbox;
}

function createMockCtx() {
    const calls = [];
    return {
        calls,
        beginPath() { calls.push(['beginPath']); },
        arc(x, y, radius, startAngle, endAngle) { calls.push(['arc', x, y, radius, startAngle, endAngle]); },
        fill() { calls.push(['fill']); },
    };
}

test('fillCircle returns early without throwing when ctx is null, undefined, primitive, or missing required methods', () => {
    const sandbox = loadSandbox();
    const invalidContexts = [
        null,
        undefined,
        'ctx',
        42,
        {},
        { arc() {}, fill() {} },
        { beginPath() {}, fill() {} },
        { beginPath() {}, arc() {} },
    ];
    for (const badCtx of invalidContexts) {
        assert.doesNotThrow(
            () => sandbox.fillCircle(badCtx, 10, 20, 5),
            `Expected no throw for ctx=${String(badCtx)}`,
        );
    }
});

test('fillCircle preserves valid circle drawing and fill when ctx is valid', () => {
    const sandbox = loadSandbox();
    const ctx = createMockCtx();
    sandbox.fillCircle(ctx, 10, 20, 5);
    assert.deepEqual(ctx.calls, [
        ['beginPath'],
        ['arc', 10, 20, 5, 0, Math.PI * 2],
        ['fill'],
    ]);
});
