const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const scriptSource = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const qrcodeSource = fs.readFileSync(path.join(__dirname, '..', 'vendor', 'qrcode.min.js'), 'utf8');

function section(startMarker, endMarker) {
    const start = scriptSource.indexOf(startMarker);
    const end = scriptSource.indexOf(endMarker, start + startMarker.length);
    assert.notEqual(start, -1, `Missing start marker: ${startMarker}`);
    assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
    return scriptSource.slice(start, end);
}

function loadCanvasRenderer() {
    const fillTextCalls = [];
    const createdCanvases = [];
    const ctxStub = {
        imageSmoothingEnabled: true,
        fillStyle: '',
        font: '',
        textAlign: '',
        textBaseline: '',
        save() {},
        restore() {},
        clearRect() {},
        fillRect() {},
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        arc() {},
        fill() {},
        drawImage() {},
        createLinearGradient: () => ({ addColorStop() {} }),
        createRadialGradient: () => ({ addColorStop() {} }),
        fillText(text, x, y) {
            fillTextCalls.push({ text, x, y });
        },
    };
    const sandbox = vm.createContext({
        TextEncoder,
        document: {
            createElement(tag) {
                if (tag !== 'canvas') return {};
                const canvas = {
                    width: 0,
                    height: 0,
                    attrs: {},
                    setAttribute(name, value) { this.attrs[name] = value; },
                    getContext: type => (type === '2d' ? ctxStub : null),
                };
                createdCanvases.push(canvas);
                return canvas;
            },
        },
    });
    vm.runInContext(
        qrcodeSource + '\n' +
        section('// --- Input Sanitization ---', '// --- File Upload Validation ---') +
        section('// --- QR Code Rendering ---', 'function effectiveEcc') +
        section('function roundedRectPath(', '// --- Export Builders ---'),
        sandbox,
    );
    const { qr } = sandbox.prepareQrSymbol('https://example.com', 'M');
    return { sandbox, qr, fillTextCalls, createdCanvases };
}

test('renderToCanvas accepts null or undefined options using safe defaults like buildSvg and buildEps', () => {
    const { sandbox, qr, createdCanvases } = loadCanvasRenderer();
    for (const missing of [null, undefined]) {
        const result = sandbox.renderToCanvas(qr, missing);
        assert.equal(result.actualSize, 512);
        assert.equal(result.canvas.width, 512);
        assert.equal(result.canvas.height, 512);
    }
    assert.equal(createdCanvases.length, 2);
});

test('renderToCanvas falls back to QR badgeText when badgeText is missing, blank, or non-string', () => {
    const { sandbox, qr, fillTextCalls } = loadCanvasRenderer();
    for (const badBadge of [undefined, null, '', '   ', 123]) {
        sandbox.renderToCanvas(qr, {
            outputSize: 256,
            quietZone: 4,
            moduleScale: 0.92,
            fgColor: '#111827',
            bgColor: '#ffffff',
            useBadge: true,
            logo: null,
            logoSize: 0.2,
            badgeText: badBadge,
        });
    }
    assert.equal(fillTextCalls.length, 5);
    assert.deepEqual(fillTextCalls.map(call => call.text), ['QR', 'QR', 'QR', 'QR', 'QR']);
});

test('renderToCanvas happy path renders custom badgeText and configured dimensions', () => {
    const { sandbox, qr, fillTextCalls } = loadCanvasRenderer();
    const { actualSize, canvas } = sandbox.renderToCanvas(qr, {
        outputSize: 512,
        quietZone: 4,
        moduleScale: 0.92,
        fgColor: '#6c5ce7',
        bgColor: '#ffffff',
        useGradient: true,
        gradientColor: '#9a8cff',
        gradientType: 'linear',
        transparentBackground: false,
        qrStyle: 'rounded',
        finderStyle: 'rounded',
        logo: null,
        logoSize: 0.2,
        useBadge: true,
        badgeText: 'LINK',
    });
    assert.equal(actualSize, 512);
    assert.equal(canvas.width, 512);
    assert.deepEqual(fillTextCalls.map(call => call.text), ['LINK']);
});
