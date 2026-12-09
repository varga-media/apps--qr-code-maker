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
    };
}

test('roundedRectPath skips drawing when coordinates or dimensions are non-finite or non-positive', () => {
    const sandbox = loadSandbox();
    const invalidCases = [
        [NaN, 10, 100, 80, 8],
        [10, Infinity, 100, 80, 8],
        [null, 10, 100, 80, 8],
        [10, undefined, 100, 80, 8],
        [10, 20, 0, 80, 8],
        [10, 20, -10, 80, 8],
        [10, 20, 100, 0, 8],
        [10, 20, 100, -5, 8],
        [10, 20, NaN, 80, 8],
        [10, 20, 100, Infinity, 8],
    ];

    for (const [x, y, width, height, radius] of invalidCases) {
        const ctx = createMockCtx();
        sandbox.roundedRectPath(ctx, x, y, width, height, radius);
        assert.equal(
            ctx.calls.length,
            0,
            `expected no canvas calls for (${String(x)}, ${String(y)}, ${String(width)}, ${String(height)}, ${String(radius)})`,
        );
    }
});

test('roundedRectPath draws valid rounded rectangle path unchanged', () => {
    const sandbox = loadSandbox();
    const ctx = createMockCtx();
    sandbox.roundedRectPath(ctx, 10, 20, 100, 80, 12);
    assert.deepEqual(ctx.calls[0], ['beginPath']);
    assert.deepEqual(ctx.calls[1], ['moveTo', 22, 20]);
    assert.deepEqual(ctx.calls[ctx.calls.length - 1], ['closePath']);
    assert.equal(ctx.calls.length, 11);
});
