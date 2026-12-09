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
            'const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;',
            section('function normalizeHexColor(', 'function readNumber('),
            section('function roundedRectPath(', 'function getModuleFill('),
            section('function paintLightArea(', 'function getCenterDecoration('),
            section('function drawFinderShape(', 'function drawFinderPatterns('),
        ].join('\n'),
        sandbox,
    );
    return sandbox;
}

function createMockCtx() {
    const calls = [];
    return {
        calls,
        fillStyle: '',
        save() { calls.push(['save']); },
        restore() { calls.push(['restore']); },
        beginPath() { calls.push(['beginPath']); },
        arc(x, y, r, s, e) { calls.push(['arc', x, y, r, s, e]); },
        moveTo(x, y) { calls.push(['moveTo', x, y]); },
        lineTo(x, y) { calls.push(['lineTo', x, y]); },
        quadraticCurveTo(cx, cy, x, y) { calls.push(['quadraticCurveTo', cx, cy, x, y]); },
        closePath() { calls.push(['closePath']); },
        fill() { calls.push(['fill']); },
    };
}

test('drawFinderShape returns early for non-finite x or y without touching ctx', () => {
    const sandbox = loadSandbox();
    const badCoords = [NaN, undefined, null, Infinity, -Infinity, '10'];
    for (const style of ['square', 'rounded', 'circle']) {
        for (const badCoord of badCoords) {
            const ctxX = createMockCtx();
            sandbox.drawFinderShape(ctxX, badCoord, 20, 70, style, '#111827', { bgColor: '#ffffff' });
            assert.deepEqual(
                ctxX.calls,
                [],
                `drawFinderShape(${style}) should not touch ctx for x=${String(badCoord)}`,
            );

            const ctxY = createMockCtx();
            sandbox.drawFinderShape(ctxY, 10, badCoord, 70, style, '#111827', { bgColor: '#ffffff' });
            assert.deepEqual(
                ctxY.calls,
                [],
                `drawFinderShape(${style}) should not touch ctx for y=${String(badCoord)}`,
            );
        }
    }
});

test('drawFinderShape preserves valid finite coordinates for square, rounded, and circle styles', () => {
    const sandbox = loadSandbox();
    for (const style of ['square', 'rounded', 'circle']) {
        const ctx = createMockCtx();
        sandbox.drawFinderShape(ctx, 10, 20, 70, style, '#111827', { bgColor: '#ffffff' });
        const fillCount = ctx.calls.filter(([name]) => name === 'fill').length;
        assert.equal(fillCount, 3, `drawFinderShape(${style}) should draw outer, light, and inner shapes`);
        assert.equal(ctx.calls[0][0], 'save');
        assert.equal(ctx.calls[ctx.calls.length - 1][0], 'restore');
    }
});
