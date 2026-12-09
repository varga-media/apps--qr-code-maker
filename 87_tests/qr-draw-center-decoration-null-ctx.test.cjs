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
        fillRect: [],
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
        arcTo() {},
        closePath() {},
        fill() { calls.fill += 1; },
        fillRect(...args) { calls.fillRect.push(args); },
        clearRect() {},
        drawImage(...args) { calls.drawImage.push(args); },
        fillText(...args) { calls.fillText.push(args); },
    };
    return { ctx, calls };
}

const sampleDecoration = {
    x: 200,
    y: 200,
    w: 112,
    h: 112,
    radius: 16,
    matte: { x: 190, y: 190, w: 132, h: 132 },
};

test('drawCenterDecoration returns safely for null, undefined, non-object, or incomplete ctx without throwing', () => {
    const { drawCenterDecoration } = loadDrawCenterDecorationSandbox();
    const logo = { naturalWidth: 120, naturalHeight: 80 };

    for (const badCtx of [null, undefined, 'invalid', 42, {}, { save() {}, restore() {} }]) {
        assert.doesNotThrow(() => {
            drawCenterDecoration(badCtx, 512, { badgeText: 'SCAN', fgColor: '#111827', bgColor: '#ffffff' }, sampleDecoration);
        });
        assert.doesNotThrow(() => {
            drawCenterDecoration(badCtx, 512, { logo, bgColor: '#ffffff' }, sampleDecoration);
        });
    }
});

test('drawCenterDecoration happy path draws logo and badge on valid ctx', () => {
    const { drawCenterDecoration } = loadDrawCenterDecorationSandbox();

    // Valid logo draws image
    {
        const { ctx, calls } = makeMockCtx();
        const logo = { naturalWidth: 120, naturalHeight: 80 };
        drawCenterDecoration(ctx, 512, { logo, bgColor: '#ffffff' }, sampleDecoration);
        assert.deepEqual(calls.drawImage, [[logo, 200, 200, 112, 112]]);
        assert.equal(calls.fillText.length, 0);
    }

    // Valid badge draws text
    {
        const { ctx, calls } = makeMockCtx();
        drawCenterDecoration(ctx, 512, { badgeText: 'SCAN', fgColor: '#111827', bgColor: '#ffffff' }, sampleDecoration);
        assert.deepEqual(calls.fillText, [['SCAN', 256, 256]]);
        assert.equal(calls.save, 2);
        assert.equal(calls.restore, 2);
    }
});
