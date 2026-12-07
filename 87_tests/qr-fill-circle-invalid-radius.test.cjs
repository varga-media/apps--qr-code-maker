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
            if (typeof radius === 'number' && radius < 0) {
                throw new RangeError(`The radius provided (${radius}) is negative.`);
            }
            calls.push(['arc', x, y, radius, startAngle, endAngle]);
        },
        fill() { calls.push(['fill']); },
    };
}

test('fillCircle returns early for negative, zero, and non-finite radii without calling arc', () => {
    const sandbox = loadSandbox();
    for (const badRadius of [-5, 0, NaN, undefined, null, Infinity, -Infinity]) {
        const ctx = createMockCtx();
        assert.doesNotThrow(
            () => sandbox.fillCircle(ctx, 10, 20, badRadius),
            `fillCircle should not throw for radius=${String(badRadius)}`,
        );
        assert.deepEqual(
            ctx.calls,
            [],
            `fillCircle should not draw for radius=${String(badRadius)}`,
        );
    }
});

test('fillCircle preserves valid positive radii identically', () => {
    const sandbox = loadSandbox();
    const ctx = createMockCtx();
    sandbox.fillCircle(ctx, 15, 25, 8);
    assert.deepEqual(ctx.calls, [
        ['beginPath'],
        ['arc', 15, 25, 8, 0, Math.PI * 2],
        ['fill'],
    ]);
});
