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

test('fillRoundedRect returns early for non-finite coordinates without drawing', () => {
    const sandbox = loadSandbox();
    const badCases = [
        [NaN, 20],
        [10, NaN],
        [Infinity, 20],
        [10, -Infinity],
        [undefined, 20],
        [10, null],
    ];
    for (const [x, y] of badCases) {
        const ctx = createMockCtx();
        sandbox.fillRoundedRect(ctx, x, y, 40, 30, 5);
        assert.deepEqual(
            ctx.calls,
            [],
            `fillRoundedRect should not draw for x=${String(x)}, y=${String(y)}`,
        );
    }
});

test('fillRoundedRect preserves valid finite coordinates identically (including zero and negative)', () => {
    const sandbox = loadSandbox();
    for (const [x, y] of [[0, 0], [10, 20], [-5, -10]]) {
        const ctx = createMockCtx();
        sandbox.fillRoundedRect(ctx, x, y, 40, 30, 5);
        assert.equal(ctx.calls[0][0], 'beginPath');
        assert.deepEqual(ctx.calls[1], ['moveTo', x + 5, y]);
        assert.deepEqual(ctx.calls[ctx.calls.length - 2], ['closePath']);
        assert.deepEqual(ctx.calls[ctx.calls.length - 1], ['fill']);
    }
});
