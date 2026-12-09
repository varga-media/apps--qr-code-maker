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
        section('const HEX_COLOR_RE =', 'function isValidIpv6Literal(') +
        section('function normalizeHexColor(', 'function readNumber(') +
        section('function roundedRectPath(', 'function getModuleFill(') +
        section('function paintLightArea(', 'function getCenterDecoration(') +
        section('function drawFinderShape(', 'function drawFinderPatterns('),
        sandbox,
    );
    return sandbox;
}

function createMockCtx() {
    const events = [];
    return {
        events,
        fillStyle: '',
        globalCompositeOperation: 'source-over',
        save() { events.push(['save']); },
        restore() { events.push(['restore']); },
        beginPath() { events.push(['beginPath']); },
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        closePath() {},
        arc(cx, cy, r) { events.push(['arc', cx, cy, r]); },
        fill() { events.push(['fill', this.fillStyle]); },
    };
}

test('drawFinderShape returns early without throwing when ctx is null, undefined, primitive, or missing save/restore', () => {
    const sandbox = loadSandbox();
    const invalidContexts = [null, undefined, 'ctx', 42, {}, { save() {} }, { restore() {} }];
    for (const badCtx of invalidContexts) {
        assert.doesNotThrow(
            () => sandbox.drawFinderShape(badCtx, 10, 20, 70, 'square', '#111827', { bgColor: '#ffffff' }),
            `Expected no throw for square style with ctx=${String(badCtx)}`,
        );
        assert.doesNotThrow(
            () => sandbox.drawFinderShape(badCtx, 10, 20, 70, 'circle', '#111827', { bgColor: '#ffffff' }),
            `Expected no throw for circle style with ctx=${String(badCtx)}`,
        );
    }
});

test('drawFinderShape preserves valid rendering when ctx is valid', () => {
    const sandbox = loadSandbox();
    const ctxSquare = createMockCtx();
    sandbox.drawFinderShape(ctxSquare, 10, 20, 70, 'rounded', '#111827', { bgColor: '#ffffff' });
    assert.equal(ctxSquare.events[0][0], 'save');
    assert.equal(ctxSquare.events[ctxSquare.events.length - 1][0], 'restore');
    assert.ok(ctxSquare.events.some(([kind]) => kind === 'fill'));

    const ctxCircle = createMockCtx();
    sandbox.drawFinderShape(ctxCircle, 10, 20, 70, 'circle', '#111827', { bgColor: '#ffffff' });
    assert.equal(ctxCircle.events[0][0], 'save');
    assert.equal(ctxCircle.events[ctxCircle.events.length - 1][0], 'restore');
    assert.ok(ctxCircle.events.some(([kind]) => kind === 'arc'));
});
