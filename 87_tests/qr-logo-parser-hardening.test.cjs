const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const scriptSource = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');

function section(startMarker, endMarker) {
    const start = scriptSource.indexOf(startMarker);
    const end = scriptSource.indexOf(endMarker, start);
    assert.notEqual(start, -1, `Missing start marker: ${startMarker}`);
    assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
    return scriptSource.slice(start, end);
}

function loadLogoParser() {
    const sandbox = vm.createContext({
        MAX_FILE_SIZE: 5 * 1024 * 1024,
        MAX_IMAGE_DIMENSION: 4096,
        MAX_IMAGE_PIXELS: 8_000_000,
        ALLOWED_IMAGE_TYPES: ['image/png', 'image/jpeg', 'image/gif', 'image/webp'],
    });
    vm.runInContext(section('function validateImageFile(', 'function stopLogoLoad('), sandbox);
    return sandbox;
}

function makePng(width, height) {
    const buf = Buffer.alloc(33);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
    buf.writeUInt32BE(13, 8);
    buf.write('IHDR', 12);
    buf.writeUInt32BE(width, 16);
    buf.writeUInt32BE(height, 20);
    return Uint8Array.from(buf).buffer;
}

function makeJpeg(width, height, prefixMarkers = []) {
    const sof = Buffer.from([
        0xff, 0xc0, 0x00, 0x0b, 0x08,
        (height >> 8) & 0xff, height & 0xff,
        (width >> 8) & 0xff, width & 0xff,
        0x01, 0x01, 0x11, 0x00,
    ]);
    const buf = Buffer.concat([Buffer.from([0xff, 0xd8]), ...prefixMarkers, sof, Buffer.from([0xff, 0xd9])]);
    return Uint8Array.from(buf).buffer;
}

function makeGif(width, height, frameCount) {
    const header = Buffer.alloc(13);
    header.write('GIF89a', 0);
    header.writeUInt16LE(width, 6);
    header.writeUInt16LE(height, 8);
    header[10] = 0x00; // no GCT
    const frame = Buffer.from([
        0x2c,
        0x00, 0x00, 0x00, 0x00, // left, top
        0x01, 0x00, 0x01, 0x00, // 1x1
        0x00, // packed (no LCT)
        0x02, // LZW min code size
        0x00, // block terminator
    ]);
    const parts = [header];
    for (let i = 0; i < frameCount; i++) parts.push(frame);
    parts.push(Buffer.from([0x3b]));
    return Uint8Array.from(Buffer.concat(parts)).buffer;
}

function u24le(n) {
    return Buffer.from([n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff]);
}

function makeWebpVp8x(canvasW, canvasH, extraChunks = []) {
    const vp8xPayload = Buffer.concat([
        Buffer.from([0x02, 0x00, 0x00, 0x00]), // animation flag
        u24le(canvasW - 1),
        u24le(canvasH - 1),
    ]);
    const vp8xChunk = Buffer.concat([Buffer.from('VP8X'), Buffer.from([10, 0, 0, 0]), vp8xPayload]);
    const body = Buffer.concat([Buffer.from('WEBP'), vp8xChunk, ...extraChunks]);
    const riff = Buffer.alloc(8);
    riff.write('RIFF', 0);
    riff.writeUInt32LE(body.length, 4);
    return Uint8Array.from(Buffer.concat([riff, body])).buffer;
}

function makeAnmfChunk(fx, fy, fw, fh) {
    const payload = Buffer.concat([
        u24le(Math.floor(fx / 2)),
        u24le(Math.floor(fy / 2)),
        u24le(fw - 1),
        u24le(fh - 1),
        u24le(10),
        Buffer.from([0x00]),
    ]);
    const hdr = Buffer.alloc(8);
    hdr.write('ANMF', 0);
    hdr.writeUInt32LE(payload.length, 4);
    return Buffer.concat([hdr, payload]);
}

function makeWebpVp8(width, height, frameTagByte0 = 0x00) {
    const payload = Buffer.alloc(10);
    payload[0] = frameTagByte0;
    payload[3] = 0x9d;
    payload[4] = 0x01;
    payload[5] = 0x2a;
    payload.writeUInt16LE(width, 6);
    payload.writeUInt16LE(height, 8);
    const hdr = Buffer.alloc(8);
    hdr.write('VP8 ', 0);
    hdr.writeUInt32LE(payload.length, 4);
    const body = Buffer.concat([Buffer.from('WEBP'), hdr, payload]);
    const riff = Buffer.alloc(8);
    riff.write('RIFF', 0);
    riff.writeUInt32LE(body.length, 4);
    return Uint8Array.from(Buffer.concat([riff, body])).buffer;
}

test('logoDimensions rejects null and non-buffer inputs with domain Error instead of TypeError', () => {
    const { logoDimensions } = loadLogoParser();
    for (const bad of [null, undefined, 'not-a-buffer', {}]) {
        assert.throws(
            () => logoDimensions(bad, 'image/png'),
            err => Boolean(err) && err.name === 'Error' && /Bildkopf/.test(err.message),
        );
    }
});

test('logoDimensions accepts Uint8Array subviews with non-zero byteOffset', () => {
    const { logoDimensions } = loadLogoParser();
    const pngBytes = new Uint8Array(makePng(64, 32));
    const padded = new Uint8Array(7 + pngBytes.length + 5);
    padded.set(pngBytes, 7);
    const subview = padded.subarray(7, 7 + pngBytes.length);
    assert.deepEqual(Array.from(logoDimensions(subview, 'image/png')), [64, 32]);
});

test('logoDimensions enforces dimension bounds on PNG headers directly', () => {
    const { logoDimensions } = loadLogoParser();
    assert.throws(() => logoDimensions(makePng(0, 64), 'image/png'), /Logo zu gross oder ungueltig/);
    assert.throws(() => logoDimensions(makePng(5000, 5000), 'image/png'), /Logo zu gross oder ungueltig/);
});

test('logoDimensions enforces dimension bounds on JPEG SOF headers directly', () => {
    const { logoDimensions } = loadLogoParser();
    assert.throws(() => logoDimensions(makeJpeg(0, 64), 'image/jpeg'), /Logo zu gross oder ungueltig/);
    assert.throws(() => logoDimensions(makeJpeg(5000, 5000), 'image/jpeg'), /Logo zu gross oder ungueltig/);
});

test('logoDimensions handles JPEG standalone markers (TEM/RST) before SOF without corrupting offset', () => {
    const { logoDimensions } = loadLogoParser();
    const jpeg = makeJpeg(64, 32, [Buffer.from([0xff, 0x01]), Buffer.from([0xff, 0xd0])]);
    assert.deepEqual(Array.from(logoDimensions(jpeg, 'image/jpeg')), [64, 32]);
});

test('logoDimensions rejects GIF frame bombs exceeding 256 frames', () => {
    const { logoDimensions } = loadLogoParser();
    const bomb = makeGif(16, 16, 300);
    assert.throws(() => logoDimensions(bomb, 'image/gif'), /Animationsframes/);
});

test('logoDimensions rejects WebP VP8X files with ANMF frames exceeding canvas bounds', () => {
    const { logoDimensions } = loadLogoParser();
    const webp = makeWebpVp8x(64, 64, [makeAnmfChunk(0, 0, 128, 128)]);
    assert.throws(() => logoDimensions(webp, 'image/webp'), /Bildkopf|Logo zu gross/);
});

test('logoDimensions rejects WebP VP8X files with truncated trailing chunks', () => {
    const { logoDimensions } = loadLogoParser();
    const badChunk = Buffer.alloc(12);
    badChunk.write('ANMF', 0);
    badChunk.writeUInt32LE(500, 4); // Claims 500 bytes, only 4 follow
    const webp = makeWebpVp8x(64, 64, [badChunk]);
    assert.throws(() => logoDimensions(webp, 'image/webp'), /Bildkopf/);
});

test('logoDimensions rejects WebP VP8 non-keyframe (interframe) headers', () => {
    const { logoDimensions } = loadLogoParser();
    const interframe = makeWebpVp8(64, 32, 0x01); // Bit 0 == 1 -> interframe
    assert.throws(() => logoDimensions(interframe, 'image/webp'), /Bildkopf/);
});

test('logoDimensions enforces dimension bounds on WebP VP8X headers directly', () => {
    const { logoDimensions } = loadLogoParser();
    const oversized = makeWebpVp8x(5000, 5000);
    assert.throws(() => logoDimensions(oversized, 'image/webp'), /Logo zu gross oder ungueltig/);
});
