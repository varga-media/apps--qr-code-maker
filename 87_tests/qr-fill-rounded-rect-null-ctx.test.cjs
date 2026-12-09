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
        section('function roundedRectPath(', 'function fillCircle('),
        sandbox,
    );
    return sandbox;
}

function createMockCtx() {
    const calls = [];
    return {
        calls,
        beginPath() { calls.push(['beginPath']); },
        moveTo(x, y) { calls.push(['moveTo', x, y]); },
        lineTo(x, y) { calls.push(['lineTo', x, y]); },
        quadraticCurveTo(cpx, cpy, x, y) { calls.push(['quadraticCurveTo', cpx, cpy, x, y]); },
        closePath() { calls.push(['closePath']); },
        fill() { calls.push(['fill']); },
    };
}

test('fillRoundedRect returns early without throwing when ctx is null, undefined, primitive, or missing fill', () => {
    const sandbox = loadSandbox();
    const invalidContexts = [
        null,
        undefined,
        'ctx',
        42,
        {},
        { beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, closePath() {} },
    ];
    for (const badCtx of invalidContexts) {
        assert.doesNotThrow(
            () => sandbox.fillRoundedRect(badCtx, 10, 20, 100, 80, 12),
            `Expected no throw for ctx=${String(badCtx)}`,
        );
    }
});

test('fillRoundedRect preserves valid path drawing and fill when ctx is valid', () => {
    const sandbox = loadSandbox();
    const ctx = createMockCtx();
    sandbox.fillRoundedRect(ctx, 10, 20, 100, 80, 12);
    assert.equal(ctx.calls[0][0], 'beginPath');
    assert.deepEqual(ctx.calls[1], ['moveTo', 22, 20]);
    assert.equal(ctx.calls[ctx.calls.length - 2][0], 'closePath');
    assert.equal(ctx.calls[ctx.calls.length - 1][0], 'fill');
    assert.equal(ctx.calls.length, 12);
});
