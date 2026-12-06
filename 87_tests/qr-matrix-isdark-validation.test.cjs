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

function createFakeCanvasContext() {
    return {
        imageSmoothingEnabled: true,
        fillStyle: '',
        font: '',
        textAlign: '',
        textBaseline: '',
        clearRect() {},
        fillRect() {},
        beginPath() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        closePath() {},
        arc() {},
        fill() {},
        save() {},
        restore() {},
        drawImage() {},
        fillText() {},
    };
}

function loadRenderAndExportSandbox() {
    let canvasCreations = 0;
    const sandbox = vm.createContext({
        HEX_COLOR_RE: /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i,
        document: {
            createElement(tag) {
                if (tag === 'canvas') {
                    canvasCreations += 1;
                    const ctx = createFakeCanvasContext();
                    return {
                        width: 0,
                        height: 0,
                        setAttribute() {},
                        getContext: () => ctx,
                    };
                }
                throw new Error(`Unexpected tag: ${tag}`);
            },
        },
    });

    vm.runInContext(
        section('function hasValidLogoDimensions(', 'function escapeWifiField(') +
        section('function escapeXml(', '// --- File Upload Validation ---') +
        section('function roundedRectPath(', 'function buildPdfBlob('),
        sandbox,
    );

    return { sandbox, getCanvasCreations: () => canvasCreations };
}

test('renderToCanvas, buildSvg, and buildEps throw RangeError when qr.isDark is missing or not a function', () => {
    const { sandbox, getCanvasCreations } = loadRenderAndExportSandbox();
    const invalidMatrices = [
        null,
        undefined,
        {},
        { getModuleCount: () => 21 },
        { getModuleCount: () => 21, isDark: null },
        { getModuleCount: () => 21, isDark: 'not-a-function' },
        { getModuleCount: () => 20, isDark: () => false },
    ];

    for (const badQr of invalidMatrices) {
        assert.throws(
            () => sandbox.renderToCanvas(badQr, { outputSize: 128 }),
            { name: 'RangeError', message: 'Ungueltige QR-Matrix.' },
            `renderToCanvas should reject ${JSON.stringify(badQr)} with RangeError`,
        );
        assert.throws(
            () => sandbox.buildSvg(badQr, { outputSize: 128 }),
            { name: 'RangeError', message: 'Ungueltige QR-Matrix.' },
            `buildSvg should reject ${JSON.stringify(badQr)} with RangeError`,
        );
        assert.throws(
            () => sandbox.buildEps(badQr, { outputSize: 128 }),
            { name: 'RangeError', message: 'Ungueltige QR-Matrix.' },
            `buildEps should reject ${JSON.stringify(badQr)} with RangeError`,
        );
    }

    assert.equal(getCanvasCreations(), 0, 'renderToCanvas must not allocate a canvas for invalid QR matrices');
});

test('renderToCanvas, buildSvg, and buildEps keep valid QR matrices working identically', () => {
    const { sandbox, getCanvasCreations } = loadRenderAndExportSandbox();
    const validQr = {
        getModuleCount: () => 21,
        isDark: (row, col) => (row + col) % 2 === 0,
    };
    const opts = {
        fgColor: '#111827',
        bgColor: '#ffffff',
        outputSize: 128,
        quietZone: 2,
        moduleScale: 0.92,
        qrStyle: 'square',
        finderStyle: 'square',
    };

    const rendered = sandbox.renderToCanvas(validQr, opts);
    assert.equal(rendered.actualSize, 128);
    assert.equal(getCanvasCreations(), 1);

    const svg = sandbox.buildSvg(validQr, opts);
    assert.ok(svg.startsWith('<svg ') && svg.endsWith('</svg>'));
    assert.ok(svg.includes('width="128" height="128"'));

    const eps = sandbox.buildEps(validQr, opts);
    assert.ok(eps.startsWith('%!PS-Adobe-3.0 EPSF-3.0\n'));
    assert.ok(eps.includes('%%BoundingBox: 0 0 128 128'));
    assert.ok(eps.endsWith('showpage\n%%EOF'));
});
