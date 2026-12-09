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
        [
            section('function readNumber(', 'function escapeWifiField('),
            section('function roundedRectPath(', 'function getModuleFill('),
            section('function drawModule(', 'function drawFinderShape('),
        ].join('\n'),
        sandbox,
    );
    return sandbox;
}

function createMockCtx() {
    const calls = [];
    return {
        calls,
        beginPath() { calls.push(['beginPath']); },
        arc(x, y, r, s, e) { calls.push(['arc', x, y, r, s, e]); },
        moveTo(x, y) { calls.push(['moveTo', x, y]); },
        lineTo(x, y) { calls.push(['lineTo', x, y]); },
        quadraticCurveTo(cx, cy, x, y) { calls.push(['quadraticCurveTo', cx, cy, x, y]); },
        closePath() { calls.push(['closePath']); },
        fill() { calls.push(['fill']); },
        fillRect(x, y, w, h) { calls.push(['fillRect', x, y, w, h]); },
    };
}

test('drawModule returns early for non-finite x or y coordinates without drawing', () => {
    const sandbox = loadSandbox();
    const badCoords = [NaN, Infinity, -Infinity, undefined, null, '10'];
    for (const bad of badCoords) {
        const ctxX = createMockCtx();
        sandbox.drawModule(ctxX, bad, 20, 10, { qrStyle: 'square', moduleScale: 0.92 });
        assert.deepEqual(
            ctxX.calls,
            [],
            `drawModule should not draw for x=${String(bad)}`,
        );

        const ctxY = createMockCtx();
        sandbox.drawModule(ctxY, 10, bad, 10, { qrStyle: 'square', moduleScale: 0.92 });
        assert.deepEqual(
            ctxY.calls,
            [],
            `drawModule should not draw for y=${String(bad)}`,
        );
    }
});

test('drawModule preserves valid finite coordinates and positive cellSize identically', () => {
    const sandbox = loadSandbox();
    const ctx = createMockCtx();
    sandbox.drawModule(ctx, 10, 20, 10, { qrStyle: 'square', moduleScale: 0.9 });
    assert.equal(ctx.calls.length, 1);
    assert.equal(ctx.calls[0][0], 'fillRect');
    assert.ok(Math.abs(ctx.calls[0][1] - 10.5) < 1e-9);
    assert.ok(Math.abs(ctx.calls[0][2] - 20.5) < 1e-9);
    assert.ok(Math.abs(ctx.calls[0][3] - 9) < 1e-9);
    assert.ok(Math.abs(ctx.calls[0][4] - 9) < 1e-9);
});
