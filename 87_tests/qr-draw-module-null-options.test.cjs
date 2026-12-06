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

test('drawModule handles null, undefined, primitive, or missing moduleScale options without throwing TypeError', () => {
    const sandbox = loadSandbox();
    for (const badOptions of [null, undefined, 'dots', 42, {}, { moduleScale: Number.NaN }]) {
        const ctx = createMockCtx();
        sandbox.drawModule(ctx, 10, 20, 10, badOptions);
        assert.equal(ctx.events.length, 1, String(badOptions));
        assert.equal(ctx.events[0][0], 'fillRect', String(badOptions));
        assert.ok(Math.abs(ctx.events[0][1] - 10.4) < 1e-9, String(badOptions));
        assert.ok(Math.abs(ctx.events[0][2] - 20.4) < 1e-9, String(badOptions));
        assert.ok(Math.abs(ctx.events[0][3] - 9.2) < 1e-9, String(badOptions));
        assert.ok(Math.abs(ctx.events[0][4] - 9.2) < 1e-9, String(badOptions));
    }
});

test('drawModule preserves valid square, dots, rounded, and classy styles with valid moduleScale', () => {
    const sandbox = loadSandbox();

    const squareCtx = createMockCtx();
    sandbox.drawModule(squareCtx, 0, 0, 10, { qrStyle: 'square', moduleScale: 0.8 });
    assert.equal(squareCtx.events[0][0], 'fillRect');
    assert.ok(Math.abs(squareCtx.events[0][1] - 1) < 1e-9);
    assert.ok(Math.abs(squareCtx.events[0][3] - 8) < 1e-9);

    const dotsCtx = createMockCtx();
    sandbox.drawModule(dotsCtx, 0, 0, 10, { qrStyle: 'dots', moduleScale: 1 });
    assert.deepEqual(dotsCtx.events, [['beginPath'], ['arc', 5, 5, 5], ['fill']]);

    const roundedCtx = createMockCtx();
    sandbox.drawModule(roundedCtx, 0, 0, 10, { qrStyle: 'rounded', moduleScale: 0.9 });
    assert.deepEqual(roundedCtx.events, [['beginPath'], ['fill']]);

    const classyCtx = createMockCtx();
    sandbox.drawModule(classyCtx, 0, 0, 10, { qrStyle: 'classy', moduleScale: 0.9 });
    assert.deepEqual(classyCtx.events, [['beginPath'], ['fill']]);
});
