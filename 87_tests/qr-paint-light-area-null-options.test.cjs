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

test('paintLightArea handles null, undefined, or primitive options without throwing TypeError', () => {
    const sandbox = loadSandbox();
    for (const badOptions of [null, undefined, 'light', 42]) {
        const ctx = createMockCtx();
        sandbox.paintLightArea(ctx, 10, 20, 100, 80, 12, badOptions);
        assert.deepEqual(
            ctx.events.filter(([name]) => name === 'save' || name === 'fill' || name === 'restore'),
            [['save'], ['fill', '#ffffff'], ['restore']],
            String(badOptions),
        );
    }
});

test('paintLightArea uses normalized bgColor for opaque backgrounds and #ffffff for transparent or invalid bgColor', () => {
    const sandbox = loadSandbox();

    const opaqueCtx = createMockCtx();
    sandbox.paintLightArea(opaqueCtx, 0, 0, 50, 50, 8, { transparentBackground: false, bgColor: '#F3F4F6' });
    assert.deepEqual(
        opaqueCtx.events.filter(([name]) => name === 'fill'),
        [['fill', '#f3f4f6']],
    );

    const transparentCtx = createMockCtx();
    sandbox.paintLightArea(transparentCtx, 0, 0, 50, 50, 8, { transparentBackground: true, bgColor: '#112233' });
    assert.deepEqual(
        transparentCtx.events.filter(([name]) => name === 'fill'),
        [['fill', '#ffffff']],
    );

    const invalidBgCtx = createMockCtx();
    sandbox.paintLightArea(invalidBgCtx, 0, 0, 50, 50, 8, { transparentBackground: false, bgColor: 'not-a-color' });
    assert.deepEqual(
        invalidBgCtx.events.filter(([name]) => name === 'fill'),
        [['fill', '#ffffff']],
    );
});
