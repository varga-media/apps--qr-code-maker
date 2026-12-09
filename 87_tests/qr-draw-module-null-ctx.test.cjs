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
        section('function readNumber(', 'function escapeWifiField(') +
        section('function roundedRectPath(', 'function getModuleFill(') +
        section('function drawModule(', 'function drawFinderShape('),
        sandbox,
    );
    return sandbox;
}

function createMockCtx() {
    const events = [];
    return {
        events,
        beginPath() { events.push(['beginPath']); },
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        closePath() {},
        arc(cx, cy, r) { events.push(['arc', cx, cy, r]); },
        fill() { events.push(['fill']); },
        fillRect(x, y, w, h) { events.push(['fillRect', x, y, w, h]); },
    };
}

test('drawModule returns early without throwing when ctx is null, undefined, primitive, or missing fillRect', () => {
    const sandbox = loadSandbox();
    const invalidContexts = [null, undefined, 'ctx', 42, {}, { fill() {} }];
    for (const badCtx of invalidContexts) {
        assert.doesNotThrow(
            () => sandbox.drawModule(badCtx, 10, 20, 10, { qrStyle: 'square', moduleScale: 0.9 }),
            `Expected no throw for square style with ctx=${String(badCtx)}`,
        );
        assert.doesNotThrow(
            () => sandbox.drawModule(badCtx, 10, 20, 10, { qrStyle: 'dots', moduleScale: 0.9 }),
            `Expected no throw for dots style with ctx=${String(badCtx)}`,
        );
    }
});

test('drawModule preserves valid square fillRect rendering when ctx is valid', () => {
    const sandbox = loadSandbox();
    const ctx = createMockCtx();
    sandbox.drawModule(ctx, 10, 20, 10, { qrStyle: 'square', moduleScale: 0.8 });
    assert.equal(ctx.events.length, 1);
    assert.equal(ctx.events[0][0], 'fillRect');
    assert.ok(Math.abs(ctx.events[0][1] - 11) < 1e-9);
    assert.ok(Math.abs(ctx.events[0][2] - 21) < 1e-9);
    assert.ok(Math.abs(ctx.events[0][3] - 8) < 1e-9);
    assert.ok(Math.abs(ctx.events[0][4] - 8) < 1e-9);
});
