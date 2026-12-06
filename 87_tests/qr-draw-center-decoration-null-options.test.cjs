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

test('drawCenterDecoration handles null, undefined, or non-object options without throwing', () => {
    const { drawCenterDecoration } = loadDrawCenterDecorationSandbox();
    for (const badOptions of [null, undefined, 'invalid', 42]) {
        const { ctx, calls } = makeMockCtx();
        assert.doesNotThrow(() => {
            drawCenterDecoration(ctx, 512, badOptions, sampleDecoration);
        });
        assert.deepEqual(calls.fillText, [['QR', 256, 256]]);
        assert.equal(calls.drawImage.length, 0);
    }
});

test('drawCenterDecoration happy path draws valid logo, custom badge, and skips null decoration', () => {
    const { drawCenterDecoration } = loadDrawCenterDecorationSandbox();

    // Null/falsy decoration returns early
    {
        const { ctx, calls } = makeMockCtx();
        drawCenterDecoration(ctx, 512, { badgeText: 'HI' }, null);
        assert.equal(calls.fill, 0);
        assert.equal(calls.fillText.length, 0);
        assert.equal(calls.drawImage.length, 0);
    }

    // Valid logo draws image and skips badge text
    {
        const { ctx, calls } = makeMockCtx();
        const logo = { naturalWidth: 120, naturalHeight: 80 };
        drawCenterDecoration(ctx, 512, { logo, bgColor: '#ffffff' }, sampleDecoration);
        assert.deepEqual(calls.drawImage, [[logo, 200, 200, 112, 112]]);
        assert.equal(calls.fillText.length, 0);
    }

    // Valid badge draws custom text
    {
        const { ctx, calls } = makeMockCtx();
        drawCenterDecoration(ctx, 512, { badgeText: 'SCAN', fgColor: '#111827', bgColor: '#ffffff' }, sampleDecoration);
        assert.deepEqual(calls.fillText, [['SCAN', 256, 256]]);
        assert.equal(calls.drawImage.length, 0);
    }
});
