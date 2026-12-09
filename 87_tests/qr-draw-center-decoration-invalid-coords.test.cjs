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

test('drawCenterDecoration returns safely when size or decoration x/y coordinates are invalid', () => {
    const { drawCenterDecoration } = loadDrawCenterDecorationSandbox();
    const validMatte = { x: 90, y: 90, w: 76, h: 76 };
    const validDecoration = { x: 98, y: 98, w: 60, h: 60, radius: 10, matte: validMatte };

    for (const invalidSize of [0, -10, NaN, Infinity, undefined]) {
        const { ctx, calls } = makeMockCtx();
        drawCenterDecoration(ctx, invalidSize, { badgeText: 'QR' }, validDecoration);
        assert.equal(calls.save, 0, `expected no save for size=${String(invalidSize)}`);
        assert.equal(calls.fill, 0);
        assert.equal(calls.fillText.length, 0);
        assert.equal(calls.drawImage.length, 0);
    }

    const invalidCoords = [
        { x: NaN, y: 98, w: 60, h: 60, radius: 10, matte: validMatte },
        { x: Infinity, y: 98, w: 60, h: 60, radius: 10, matte: validMatte },
        { x: undefined, y: 98, w: 60, h: 60, radius: 10, matte: validMatte },
        { x: 98, y: NaN, w: 60, h: 60, radius: 10, matte: validMatte },
        { x: 98, y: -Infinity, w: 60, h: 60, radius: 10, matte: validMatte },
        { x: 98, y: undefined, w: 60, h: 60, radius: 10, matte: validMatte },
    ];

    for (const decoration of invalidCoords) {
        const badgeMock = makeMockCtx();
        drawCenterDecoration(badgeMock.ctx, 256, { badgeText: 'QR' }, decoration);
        assert.equal(badgeMock.calls.save, 0);
        assert.equal(badgeMock.calls.fill, 0);
        assert.equal(badgeMock.calls.fillText.length, 0);

        const logoMock = makeMockCtx();
        drawCenterDecoration(
            logoMock.ctx,
            256,
            { logo: { naturalWidth: 64, naturalHeight: 64 } },
            decoration,
        );
        assert.equal(logoMock.calls.save, 0);
        assert.equal(logoMock.calls.drawImage.length, 0);
    }
});

test('drawCenterDecoration preserves valid coordinates and size for badge and logo', () => {
    const { drawCenterDecoration } = loadDrawCenterDecorationSandbox();
    const decoration = {
        x: 98,
        y: 98,
        w: 60,
        h: 60,
        radius: 10,
        matte: { x: 90, y: 90, w: 76, h: 76 },
    };

    const badgeMock = makeMockCtx();
    drawCenterDecoration(badgeMock.ctx, 256, { fgColor: '#111827', bgColor: '#ffffff', badgeText: 'LINK' }, decoration);
    assert.equal(badgeMock.calls.save, 2);
    assert.equal(badgeMock.calls.restore, 2);
    assert.equal(badgeMock.calls.fill, 2);
    assert.deepEqual(badgeMock.calls.fillText, [['LINK', 128, 128]]);
    assert.equal(badgeMock.calls.drawImage.length, 0);

    const logo = { naturalWidth: 100, naturalHeight: 100 };
    const logoMock = makeMockCtx();
    drawCenterDecoration(logoMock.ctx, 256, { fgColor: '#111827', bgColor: '#ffffff', logo }, decoration);
    assert.equal(logoMock.calls.save, 1);
    assert.equal(logoMock.calls.restore, 1);
    assert.equal(logoMock.calls.fill, 1);
    assert.deepEqual(logoMock.calls.drawImage, [[logo, 98, 98, 60, 60]]);
    assert.equal(logoMock.calls.fillText.length, 0);
});
