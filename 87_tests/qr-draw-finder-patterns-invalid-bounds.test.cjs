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
    const sandbox = vm.createContext({ HEX_COLOR_RE: /^#[0-9a-f]{6}$/i });
    vm.runInContext(
        section('function normalizeHexColor(', 'function readNumber(') +
        section('function roundedRectPath(', 'function getModuleFill(') +
        section('function paintLightArea(', 'function getCenterDecoration(') +
        section('function drawFinderShape(', 'function drawCenterDecoration('),
        sandbox,
    );
    return sandbox;
}

function createMockCtx() {
    const events = [];
    return {
        events,
        fillStyle: '',
        save() { events.push(['save']); },
        restore() { events.push(['restore']); },
        beginPath() { events.push(['beginPath']); },
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        closePath() {},
        arc(cx, cy, r) { events.push(['arc', cx, cy, r]); },
        fill() { events.push(['fill', this.fillStyle]); },
        fillRect(x, y, w, h) { events.push(['fillRect', x, y, w, h, this.fillStyle]); },
    };
}

test('drawFinderPatterns is a no-op for invalid moduleCount, cellSize, or offset', () => {
    const sandbox = loadSandbox();

    for (const badModuleCount of [-5, 0, 7, 20, 21.5, NaN, Infinity, null, undefined, '21']) {
        const ctx = createMockCtx();
        sandbox.drawFinderPatterns(ctx, badModuleCount, 10, 40, '#111827', { finderStyle: 'square' });
        assert.deepEqual(
            ctx.events,
            [],
            `drawFinderPatterns should not draw for moduleCount=${String(badModuleCount)}`,
        );
    }

    for (const badCellSize of [-10, 0, NaN, Infinity, -Infinity, null, undefined]) {
        const ctx = createMockCtx();
        sandbox.drawFinderPatterns(ctx, 21, badCellSize, 40, '#111827', { finderStyle: 'square' });
        assert.deepEqual(
            ctx.events,
            [],
            `drawFinderPatterns should not draw for cellSize=${String(badCellSize)}`,
        );
    }

    for (const badOffset of [NaN, Infinity, -Infinity, null, undefined]) {
        const ctx = createMockCtx();
        sandbox.drawFinderPatterns(ctx, 21, 10, badOffset, '#111827', { finderStyle: 'square' });
        assert.deepEqual(
            ctx.events,
            [],
            `drawFinderPatterns should not draw for offset=${String(badOffset)}`,
        );
    }
});

test('drawFinderPatterns preserves valid rendering for valid moduleCount, cellSize, and offset (including offset 0)', () => {
    const sandbox = loadSandbox();

    const ctx = createMockCtx();
    sandbox.drawFinderPatterns(ctx, 21, 10, 0, '#111827', { finderStyle: 'circle', bgColor: '#ffffff' });
    assert.equal(ctx.events.filter((e) => e[0] === 'arc').length, 6);
    assert.equal(ctx.events.filter((e) => e[0] === 'fill').length, 9);

    const squareCtx = createMockCtx();
    sandbox.drawFinderPatterns(squareCtx, 25, 8, 32, '#111827', { finderStyle: 'square', bgColor: '#f8fafc' });
    assert.equal(squareCtx.events.filter((e) => e[0] === 'fill').length, 9);
});
