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

function loadDrawCenterDecorationSandbox() {
    const sandbox = vm.createContext({});
    vm.runInContext(
        [
            'const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;',
            section('function hasValidLogoDimensions(', 'function readNumber('),
            section('function roundedRectPath(', 'function fillCircle('),
            section('function getModuleFill(', 'function getCenterDecoration('),
            section('function drawCenterDecoration(', 'function renderToCanvas('),
        ].join('\n'),
        sandbox,
    );
    return sandbox;
}

function makeMockCtx() {
    const calls = {
        drawImage: [],
        fillText: [],
        fill: 0,
        save: 0,
        restore: 0,
    };
    const ctx = {
        fillStyle: '',
        font: '',
        textAlign: '',
        textBaseline: '',
        save() { calls.save += 1; },
        restore() { calls.restore += 1; },
        beginPath() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        closePath() {},
        fill() { calls.fill += 1; },
        drawImage(...args) { calls.drawImage.push(args); },
        fillText(...args) { calls.fillText.push(args); },
    };
    return { ctx, calls };
}

test('drawCenterDecoration returns safely when decoration is missing matte or non-object', () => {
    const { drawCenterDecoration } = loadDrawCenterDecorationSandbox();
    const invalidDecorations = [
        null,
        undefined,
        'invalid',
        {},
        { x: 10, y: 10, w: 50, h: 50, radius: 8, matte: null },
        { x: 10, y: 10, w: 50, h: 50, radius: 8, matte: 'bad' },
    ];

    for (const decoration of invalidDecorations) {
        const { ctx, calls } = makeMockCtx();
        assert.doesNotThrow(() => {
            drawCenterDecoration(ctx, 256, { badgeText: 'QR' }, decoration);
        });
        assert.equal(calls.save, 0);
        assert.equal(calls.fill, 0);
        assert.equal(calls.fillText.length, 0);
        assert.equal(calls.drawImage.length, 0);
    }
});

test('drawCenterDecoration still renders badge normally for valid decoration', () => {
    const { drawCenterDecoration } = loadDrawCenterDecorationSandbox();
    const { ctx, calls } = makeMockCtx();
    const decoration = {
        x: 96,
        y: 96,
        w: 64,
        h: 64,
        radius: 10,
        matte: { x: 88, y: 88, w: 80, h: 80 },
    };

    drawCenterDecoration(ctx, 256, { fgColor: '#111827', bgColor: '#ffffff', badgeText: 'LINK' }, decoration);

    assert.equal(calls.save, 2);
    assert.equal(calls.restore, 2);
    assert.equal(calls.fill, 2);
    assert.deepEqual(calls.fillText, [['LINK', 128, 128]]);
});
