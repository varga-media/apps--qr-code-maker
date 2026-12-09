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
        fillStyle: '',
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

test('paintLightArea returns early without throwing when ctx is null, undefined, primitive, or missing save/restore', () => {
    const sandbox = loadSandbox();
    const invalidContexts = [
        null,
        undefined,
        'ctx',
        42,
        {},
        { save() {} },
        { restore() {} },
    ];
    for (const badCtx of invalidContexts) {
        assert.doesNotThrow(
            () => sandbox.paintLightArea(badCtx, 10, 20, 100, 80, 12, { bgColor: '#ffffff' }),
            `Expected no throw for ctx=${String(badCtx)}`,
        );
    }
});

test('paintLightArea preserves valid drawing behavior when ctx provides save and restore', () => {
    const sandbox = loadSandbox();
    const ctx = createMockCtx();
    sandbox.paintLightArea(ctx, 10, 20, 100, 80, 12, { transparentBackground: false, bgColor: '#E5E7EB' });
    assert.deepEqual(
        ctx.events.filter(([name]) => name === 'save' || name === 'fill' || name === 'restore'),
        [['save'], ['fill', '#e5e7eb'], ['restore']],
    );
});
