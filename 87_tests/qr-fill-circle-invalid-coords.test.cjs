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
        arc(x, y, radius, startAngle, endAngle) {
            calls.push(['arc', x, y, radius, startAngle, endAngle]);
        },
        fill() { calls.push(['fill']); },
    };
}

test('fillCircle returns early for non-finite x or y coordinates without calling canvas methods', () => {
    const sandbox = loadSandbox();
    const invalidCoords = [NaN, Infinity, -Infinity, undefined, null, '10'];
    for (const bad of invalidCoords) {
        const ctxX = createMockCtx();
        sandbox.fillCircle(ctxX, bad, 20, 8);
        assert.deepEqual(
            ctxX.calls,
            [],
            `fillCircle should not draw for x=${String(bad)}`,
        );

        const ctxY = createMockCtx();
        sandbox.fillCircle(ctxY, 10, bad, 8);
        assert.deepEqual(
            ctxY.calls,
            [],
            `fillCircle should not draw for y=${String(bad)}`,
        );
    }
});

test('fillCircle preserves valid finite coordinates identically', () => {
    const sandbox = loadSandbox();
    const ctx = createMockCtx();
    sandbox.fillCircle(ctx, 0, 0, 8);
    assert.deepEqual(ctx.calls, [
        ['beginPath'],
        ['arc', 0, 0, 8, 0, Math.PI * 2],
        ['fill'],
    ]);
});
