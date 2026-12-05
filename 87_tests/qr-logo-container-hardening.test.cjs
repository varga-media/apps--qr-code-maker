'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SCRIPT = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');

function section(startMarker, endMarker) {
    const start = SCRIPT.indexOf(startMarker);
    const end = SCRIPT.indexOf(endMarker, start);
    assert.notEqual(start, -1, `Missing start marker: ${startMarker}`);
    assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
    return SCRIPT.slice(start, end);
}

function loadLogoParser() {
    const sandbox = vm.createContext({
        ALLOWED_IMAGE_TYPES: ['image/png', 'image/jpeg', 'image/gif', 'image/webp'],
        MAX_FILE_SIZE: 5 * 1024 * 1024,
        MAX_IMAGE_DIMENSION: 4096,
        MAX_IMAGE_PIXELS: 16_000_000,
    });
    vm.runInContext(section('function validateImageFile(', 'function stopLogoLoad('), sandbox);
    return sandbox;
}

function makePngChunk(type, payload) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(payload.length, 0);
    const crc = Buffer.alloc(4);
    return Buffer.concat([len, Buffer.from(type, 'ascii'), payload, crc]);
}

function makePngWithChunks(width, height, extraChunks = []) {
    const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const ihdrPayload = Buffer.alloc(13);
    ihdrPayload.writeUInt32BE(width, 0);
    ihdrPayload.writeUInt32BE(height, 4);
    const buf = Buffer.concat([sig, makePngChunk('IHDR', ihdrPayload), ...extraChunks]);
    return Uint8Array.from(buf).buffer;
}

function makeActlChunk(numFrames) {
    const p = Buffer.alloc(8);
    p.writeUInt32BE(numFrames, 0);
    return makePngChunk('acTL', p);
}

function makeFctlChunk(fw, fh, fx = 0, fy = 0) {
    const p = Buffer.alloc(26);
    p.writeUInt32BE(fw, 4);
    p.writeUInt32BE(fh, 8);
    p.writeUInt32BE(fx, 12);
    p.writeUInt32BE(fy, 16);
    return makePngChunk('fcTL', p);
}

function u24le(n) {
    return Buffer.from([n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff]);
}

function makeWebpVp8x(canvasW, canvasH, extraChunks = [], omitOddPad = false) {
    const vp8xPayload = Buffer.concat([
        Buffer.from([0x00, 0x00, 0x00, 0x00]),
        u24le(canvasW - 1),
        u24le(canvasH - 1),
    ]);
    const chunks = [
        Buffer.from('VP8X', 'ascii'),
        Buffer.from([10, 0, 0, 0]),
        vp8xPayload,
    ];
    for (const [id, payload] of extraChunks) {
        const sizeBuf = Buffer.alloc(4);
        sizeBuf.writeUInt32LE(payload.length, 0);
        chunks.push(Buffer.from(id, 'ascii'), sizeBuf, payload);
        if ((payload.length & 1) && !omitOddPad) chunks.push(Buffer.from([0x00]));
    }
    const body = Buffer.concat(chunks);
    const riffSize = Buffer.alloc(4);
    riffSize.writeUInt32LE(4 + body.length, 0);
    const buf = Buffer.concat([Buffer.from('RIFF', 'ascii'), riffSize, Buffer.from('WEBP', 'ascii'), body]);
    return Uint8Array.from(buf).buffer;
}

function makeVp8Payload(w, h) {
    const p = Buffer.alloc(10);
    p[0] = 0x00; // keyframe
    p[3] = 0x9d; p[4] = 0x01; p[5] = 0x2a;
    p.writeUInt16LE(w, 6);
    p.writeUInt16LE(h, 8);
    return p;
}

function makeVp8lPayload(w, h) {
    const p = Buffer.alloc(5);
    p[0] = 47;
    const packed = ((w - 1) & 16383) | (((h - 1) & 16383) << 14);
    p.writeUInt32LE(packed >>> 0, 1);
    return p;
}

function makeSofSegment(marker, width, height) {
    return Buffer.from([
        0xff, marker, 0x00, 0x0b, 0x08,
        (height >> 8) & 0xff, height & 0xff,
        (width >> 8) & 0xff, width & 0xff,
        0x01, 0x01, 0x11, 0x00,
    ]);
}

// Fix 1: PNG / APNG chunk framing and animation-bomb hardening
test('logoDimensions rejects APNG acTL frame bomb exceeding 256 frames', () => {
    const { logoDimensions } = loadLogoParser();
    const buf = makePngWithChunks(64, 64, [makeActlChunk(257)]);
    assert.throws(() => logoDimensions(buf, 'image/png'), /Animationsframes/);
});

test('logoDimensions rejects APNG acTL with zero frames or invalid chunk length', () => {
    const { logoDimensions } = loadLogoParser();
    assert.throws(() => logoDimensions(makePngWithChunks(64, 64, [makeActlChunk(0)]), 'image/png'), /Bildkopf/);
    assert.throws(() => logoDimensions(makePngWithChunks(64, 64, [makePngChunk('acTL', Buffer.alloc(4))]), 'image/png'), /Bildkopf/);
});

test('logoDimensions rejects APNG fcTL frame exceeding canvas bounds, dimension ceiling, or truncated payload', () => {
    const { logoDimensions } = loadLogoParser();
    const outOfBounds = makePngWithChunks(64, 64, [makeFctlChunk(32, 32, 48, 0)]);
    assert.throws(() => logoDimensions(outOfBounds, 'image/png'), /Bildkopf/);
    const hugeFrame = makePngWithChunks(64, 64, [makeFctlChunk(5000, 5000, 0, 0)]);
    assert.throws(() => logoDimensions(hugeFrame, 'image/png'), /Logo zu gross oder ungueltig/);
    const shortFctl = makePngWithChunks(64, 64, [makePngChunk('fcTL', Buffer.alloc(10))]);
    assert.throws(() => logoDimensions(shortFctl, 'image/png'), /Bildkopf/);
});

test('logoDimensions rejects APNG with >256 fcTL chunks even without acTL', () => {
    const { logoDimensions } = loadLogoParser();
    const frames = Array.from({ length: 257 }, () => makeFctlChunk(16, 16, 0, 0));
    const buf = makePngWithChunks(64, 64, frames);
    assert.throws(() => logoDimensions(buf, 'image/png'), /Animationsframes/);
});

test('logoDimensions rejects PNG with truncated trailing chunk header or length', () => {
    const { logoDimensions } = loadLogoParser();
    const truncatedChunk = Buffer.from([0x00, 0x00, 0x01, 0x00, 0x49, 0x44, 0x41, 0x54, 0x00, 0x00, 0x00, 0x00]);
    assert.throws(() => logoDimensions(makePngWithChunks(64, 64, [truncatedChunk]), 'image/png'), /Bildkopf/);
    assert.throws(() => logoDimensions(makePngWithChunks(64, 64, [Buffer.from([0x00, 0x00, 0x00, 0x01])]), 'image/png'), /Bildkopf/);
});

// Fix 2: WebP VP8X embedded VP8/VP8L dimension-bomb & odd-chunk padding hardening
test('logoDimensions rejects WebP VP8X carrying an oversized embedded VP8 bitstream', () => {
    const { logoDimensions } = loadLogoParser();
    const bomb = makeWebpVp8x(64, 64, [['VP8 ', makeVp8Payload(5000, 5000)]]);
    assert.throws(() => logoDimensions(bomb, 'image/webp'), /Logo zu gross oder ungueltig/);
});

test('logoDimensions rejects WebP VP8X carrying an embedded VP8 bitstream exceeding canvas bounds', () => {
    const { logoDimensions } = loadLogoParser();
    const mismatch = makeWebpVp8x(64, 64, [['VP8 ', makeVp8Payload(128, 64)]]);
    assert.throws(() => logoDimensions(mismatch, 'image/webp'), /Bildkopf/);
});

test('logoDimensions rejects WebP VP8X carrying an oversized embedded VP8L bitstream', () => {
    const { logoDimensions } = loadLogoParser();
    const bomb = makeWebpVp8x(64, 64, [['VP8L', makeVp8lPayload(5000, 5000)]]);
    assert.throws(() => logoDimensions(bomb, 'image/webp'), /Logo zu gross oder ungueltig/);
});

test('logoDimensions rejects WebP VP8X carrying an embedded VP8L bitstream exceeding canvas bounds', () => {
    const { logoDimensions } = loadLogoParser();
    const mismatch = makeWebpVp8x(64, 64, [['VP8L', makeVp8lPayload(64, 128)]]);
    assert.throws(() => logoDimensions(mismatch, 'image/webp'), /Bildkopf/);
});

test('logoDimensions rejects WebP VP8X carrying a truncated or invalid embedded VP8 bitstream header', () => {
    const { logoDimensions } = loadLogoParser();
    const badVp8 = makeWebpVp8x(64, 64, [['VP8 ', Buffer.alloc(4)]]);
    assert.throws(() => logoDimensions(badVp8, 'image/webp'), /Bildkopf/);
});

test('logoDimensions rejects WebP VP8X carrying a truncated or invalid embedded VP8L bitstream header', () => {
    const { logoDimensions } = loadLogoParser();
    const badVp8l = makeWebpVp8x(64, 64, [['VP8L', Buffer.from([0x00, 0x00, 0x00, 0x00, 0x00])]]);
    assert.throws(() => logoDimensions(badVp8l, 'image/webp'), /Bildkopf/);
});

test('logoDimensions rejects WebP VP8X with odd-sized chunk missing RIFF padding byte', () => {
    const { logoDimensions } = loadLogoParser();
    const unpadded = makeWebpVp8x(64, 64, [['VP8L', makeVp8lPayload(32, 32)]], true);
    assert.throws(() => logoDimensions(unpadded, 'image/webp'), /Bildkopf/);
});

// Fix 3: JPEG multi-SOF & DHP dimension-bomb hardening
test('logoDimensions rejects JPEG smuggling a second oversized SOF segment after a decoy SOF', () => {
    const { logoDimensions } = loadLogoParser();
    const smuggled = Buffer.concat([
        Buffer.from([0xff, 0xd8]),
        makeSofSegment(0xc0, 32, 32),
        makeSofSegment(0xc2, 5000, 5000),
        Buffer.from([0xff, 0xd9]),
    ]);
    assert.throws(() => logoDimensions(Uint8Array.from(smuggled).buffer, 'image/jpeg'), /Bildkopf/);
});

test('logoDimensions rejects JPEG with oversized DHP (0xDE) hierarchical dimension header', () => {
    const { logoDimensions } = loadLogoParser();
    const dhpBomb = Buffer.concat([
        Buffer.from([0xff, 0xd8]),
        makeSofSegment(0xde, 5000, 5000),
        makeSofSegment(0xc0, 32, 32),
        Buffer.from([0xff, 0xd9]),
    ]);
    assert.throws(() => logoDimensions(Uint8Array.from(dhpBomb).buffer, 'image/jpeg'), /Logo zu gross oder ungueltig/);
});
