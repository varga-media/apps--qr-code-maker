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
        quadraticCurveTo(cx, cy, x, y) { calls.push(['quadraticCurveTo', cx, cy, x, y]); },
        closePath() { calls.push(['closePath']); },
        fill() { calls.push(['fill']); },
    };
}

test('fillRoundedRect returns early for zero, negative, and non-finite dimensions without drawing', () => {
    const sandbox = loadSandbox();
    const badCases = [
        [0, 20],
        [20, 0],
        [-10, 20],
        [20, -10],
        [NaN, 20],
        [20, NaN],
        [undefined, 20],
        [20, null],
        [Infinity, 20],
        [20, -Infinity],
    ];
    for (const [width, height] of badCases) {
        const ctx = createMockCtx();
        sandbox.fillRoundedRect(ctx, 10, 20, width, height, 4);
        assert.deepEqual(
            ctx.calls,
            [],
            `fillRoundedRect should not draw for width=${String(width)}, height=${String(height)}`,
        );
    }
});

test('fillRoundedRect preserves valid positive dimensions identically', () => {
    const sandbox = loadSandbox();
    const ctx = createMockCtx();
    sandbox.fillRoundedRect(ctx, 10, 20, 40, 30, 5);
    assert.equal(ctx.calls[0][0], 'beginPath');
    assert.deepEqual(ctx.calls[1], ['moveTo', 15, 20]);
    assert.deepEqual(ctx.calls[ctx.calls.length - 2], ['closePath']);
    assert.deepEqual(ctx.calls[ctx.calls.length - 1], ['fill']);
});
