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
        section('const HEX_COLOR_RE =', 'function readNumber(') +
        section('function roundedRectPath(', 'function fillCircle(') +
        section('function paintLightArea(', 'function getCenterDecoration('),
        sandbox,
    );
    return sandbox;
}

function createMockCtx() {
    const events = [];
    const ctx = {
        events,
        fillStyle: '#111111',
        save() { events.push(['save']); },
        restore() { events.push(['restore']); },
        beginPath() { events.push(['beginPath']); },
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        closePath() {},
        fill() { events.push(['fill', ctx.fillStyle]); },
    };
    return ctx;
}

test('paintLightArea returns early without touching ctx when coordinates or dimensions are invalid', () => {
    const sandbox = loadSandbox();
    const invalidBounds = [
        [NaN, 20, 100, 80],
        [Infinity, 20, 100, 80],
        [10, NaN, 100, 80],
        [10, -Infinity, 100, 80],
        [10, 20, NaN, 80],
        [10, 20, 0, 80],
        [10, 20, -10, 80],
        [10, 20, 100, NaN],
        [10, 20, 100, 0],
        [10, 20, 100, -5],
    ];
    for (const [x, y, width, height] of invalidBounds) {
        const ctx = createMockCtx();
        sandbox.paintLightArea(ctx, x, y, width, height, 12, { transparentBackground: false, bgColor: '#ffffff' });
        assert.deepEqual(
            ctx.events,
            [],
            `Expected no ctx operations for bounds (${x}, ${y}, ${width}, ${height})`,
        );
        assert.equal(ctx.fillStyle, '#111111');
    }
});

test('paintLightArea preserves valid drawing behavior for finite coordinates and positive dimensions', () => {
    const sandbox = loadSandbox();
    const ctx = createMockCtx();
    sandbox.paintLightArea(ctx, 10, 20, 100, 80, 12, { transparentBackground: false, bgColor: '#E5E7EB' });
    assert.deepEqual(
        ctx.events.filter(([name]) => name === 'save' || name === 'fill' || name === 'restore'),
        [['save'], ['fill', '#e5e7eb'], ['restore']],
    );
});
