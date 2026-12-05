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

const pdfBuilderSrc = section('function buildPdfBlob(', 'function canvasToBlob(');

function loadPdfBuilder(dataUrl, extraGlobals = {}) {
    let createdCanvases = 0;
    const sandbox = vm.createContext({
        atob: globalThis.atob,
        Blob,
        Uint8Array,
        document: {
            createElement() {
                createdCanvases += 1;
                return {
                    width: 0,
                    height: 0,
                    getContext: () => ({ fillStyle: '', fillRect() {}, drawImage() {} }),
                    toDataURL: () => dataUrl,
                };
            },
        },
        ...extraGlobals,
    });
    vm.runInContext(pdfBuilderSrc, sandbox);
    return { sandbox, getCreatedCanvases: () => createdCanvases };
}

const VALID_JPEG = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64');

test('buildPdfBlob rejects 4096x4096 pixel-bomb canvas exceeding default 8M pixel cap before allocating offscreen canvas', () => {
    const { sandbox, getCreatedCanvases } = loadPdfBuilder(VALID_JPEG);
    assert.throws(
        () => sandbox.buildPdfBlob({ width: 4096, height: 4096 }),
        /Canvas-Dimensionen/,
    );
    assert.equal(getCreatedCanvases(), 0);
});

test('buildPdfBlob enforces custom MAX_IMAGE_PIXELS cap while allowing canvases within the pixel budget', () => {
    const { sandbox, getCreatedCanvases } = loadPdfBuilder(VALID_JPEG, { MAX_IMAGE_PIXELS: 1_000_000 });
    assert.throws(
        () => sandbox.buildPdfBlob({ width: 1001, height: 1000 }),
        /Canvas-Dimensionen/,
    );
    assert.equal(getCreatedCanvases(), 0);

    const blob = sandbox.buildPdfBlob({ width: 1000, height: 1000 });
    assert.equal(blob.type, 'application/pdf');
    assert.equal(getCreatedCanvases(), 1);
});

test('buildPdfBlob rejects unpadded base64 JPEG data URLs (length % 4 !== 0)', () => {
    // '/9j/2Q' is length 6 (unpadded base64 of FF D8 FF D9); browser/Node atob accepts it leniently
    const { sandbox } = loadPdfBuilder('data:image/jpeg;base64,/9j/2Q');
    assert.throws(
        () => sandbox.buildPdfBlob({ width: 128, height: 128 }),
        /JPEG-Kodierung/,
    );
});

test('buildPdfBlob rejects base64 JPEG data URLs containing whitespace or non-base64 characters', () => {
    // ' /9j/2Q=' has length 8 (multiple of 4) and decodes via lenient atob to FF D8 FF D9
    const { sandbox } = loadPdfBuilder('data:image/jpeg;base64, /9j/2Q=');
    assert.throws(
        () => sandbox.buildPdfBlob({ width: 128, height: 128 }),
        /JPEG-Kodierung/,
    );
});

test('buildPdfBlob rejects truncated JPEG missing final EOI byte (0xD9)', () => {
    const truncated = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0]).toString('base64');
    const { sandbox } = loadPdfBuilder(truncated);
    assert.throws(
        () => sandbox.buildPdfBlob({ width: 128, height: 128 }),
        /JPEG-Kodierung/,
    );
});

test('buildPdfBlob rejects truncated JPEG missing EOI marker prefix byte (0xFF)', () => {
    const truncated = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0x00, 0xd9]).toString('base64');
    const { sandbox } = loadPdfBuilder(truncated);
    assert.throws(
        () => sandbox.buildPdfBlob({ width: 128, height: 128 }),
        /JPEG-Kodierung/,
    );
});
