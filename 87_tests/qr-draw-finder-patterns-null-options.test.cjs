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
        clearRect(x, y, w, h) { events.push(['clearRect', x, y, w, h]); },
        clip() { events.push(['clip']); },
    };
}

test('drawFinderPatterns handles null, undefined, primitive, or empty options without throwing TypeError', () => {
    const sandbox = loadSandbox();
    const baselineCtx = createMockCtx();
    sandbox.drawFinderPatterns(baselineCtx, 21, 10, 40, '#111827', {});

    for (const badOptions of [null, undefined, 'circle', 42]) {
        const ctx = createMockCtx();
        sandbox.drawFinderPatterns(ctx, 21, 10, 40, '#111827', badOptions);
        assert.deepEqual(ctx.events, baselineCtx.events, String(badOptions));
    }
});

test('drawFinderPatterns preserves valid square, rounded, and circle styles with custom background options', () => {
    const sandbox = loadSandbox();

    const squareCtx = createMockCtx();
    sandbox.drawFinderPatterns(squareCtx, 21, 10, 40, '#111827', {
        finderStyle: 'square',
        bgColor: '#f8fafc',
    });
    const squareFills = squareCtx.events.filter((e) => e[0] === 'fill');
    assert.equal(squareFills.length, 9);
    assert.equal(squareFills[0][1], '#111827');
    assert.equal(squareFills[1][1], '#f8fafc');

    const roundedCtx = createMockCtx();
    sandbox.drawFinderPatterns(roundedCtx, 21, 10, 40, '#111827', {
        finderStyle: 'rounded',
        bgColor: '#ffffff',
    });
    assert.equal(roundedCtx.events.filter((e) => e[0] === 'fill').length, 9);

    const circleCtx = createMockCtx();
    sandbox.drawFinderPatterns(circleCtx, 21, 10, 40, '#111827', {
        finderStyle: 'circle',
        transparentBackground: true,
    });
    assert.equal(circleCtx.events.filter((e) => e[0] === 'arc').length, 6);
    assert.equal(circleCtx.events.filter((e) => e[0] === 'fill').length, 9);
});
