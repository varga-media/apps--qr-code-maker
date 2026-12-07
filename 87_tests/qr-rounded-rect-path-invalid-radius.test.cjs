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

test('roundedRectPath clamps negative and non-finite radii to 0 instead of drawing inverted or NaN coordinates', () => {
    const sandbox = loadSandbox();
    for (const badRadius of [-10, NaN, undefined, null, Infinity, -Infinity]) {
        const ctx = createMockCtx();
        sandbox.roundedRectPath(ctx, 10, 20, 100, 80, badRadius);
        assert.deepEqual(
            ctx.calls.find(([name]) => name === 'moveTo'),
            ['moveTo', 10, 20],
            `moveTo for radius=${String(badRadius)}`,
        );
        for (const call of ctx.calls) {
            for (const arg of call.slice(1)) {
                assert.ok(Number.isFinite(arg), `non-finite coordinate in ${JSON.stringify(call)} for radius=${String(badRadius)}`);
            }
        }
    }
});

test('roundedRectPath preserves valid positive radii and clamps oversized radii to half the shorter side', () => {
    const sandbox = loadSandbox();

    const normalCtx = createMockCtx();
    sandbox.roundedRectPath(normalCtx, 10, 20, 100, 80, 12);
    assert.deepEqual(normalCtx.calls.find(([name]) => name === 'moveTo'), ['moveTo', 22, 20]);

    const clampedCtx = createMockCtx();
    sandbox.roundedRectPath(clampedCtx, 10, 20, 100, 80, 60);
    assert.deepEqual(clampedCtx.calls.find(([name]) => name === 'moveTo'), ['moveTo', 50, 20]);

    const zeroCtx = createMockCtx();
    sandbox.roundedRectPath(zeroCtx, 10, 20, 100, 80, 0);
    assert.deepEqual(zeroCtx.calls.find(([name]) => name === 'moveTo'), ['moveTo', 10, 20]);
});
