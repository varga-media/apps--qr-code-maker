const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { tmpdir } = require('node:os');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../script.js'), 'utf8');
const lib = fs.readFileSync(path.join(__dirname, '../vendor/qrcode.min.js'), 'utf8');
const section = (start, end) => source.slice(source.indexOf(start), source.indexOf(end));

const encoder = vm.createContext({ TextEncoder });
vm.runInContext(lib + '\n' + section('function truncateText', 'function escapeWifiField') +
    section('function createQRMatrix', 'function effectiveEcc'), encoder);
const matrix = value => {
    const qr = encoder.createQRMatrix(value, 'M');
    return Array.from({ length: qr.getModuleCount() }, (_, y) =>
        Array.from({ length: qr.getModuleCount() }, (_, x) => Number(qr.isDark(y, x))));
};

test('QR encodes distinct Unicode and ASCII as their original UTF-8 bytes', () => {
    assert.notDeepEqual(matrix('A'), matrix('Ł'));
    for (const value of ['ASCII', 'Wörthersee', 'Ł', '日本', '👩🏽‍💻', 'e\u0301\u0000', '\ud800A', '\udc00']) {
        matrix(value);
        assert.deepEqual(Array.from(encoder.qrcode.stringToBytes(value)), [...new TextEncoder().encode(value)]);
    }
    assert.deepEqual(matrix('\ud800A'), matrix('\ufffdA'));
    assert.deepEqual(matrix('\udc00'), matrix('\ufffd'));
    assert.equal(encoder.truncateText('12345🙂', 6), '12345');
    assert.equal(encoder.truncateText('1234🙂more', 6), '1234🙂');
});

test('QR capacity counts UTF-8 bytes at the version 40-H boundary', () => {
    const fits = '🙂'.repeat(318) + 'x';
    assert.equal(encoder.createQRMatrix(fits, 'H').getModuleCount(), 177);
    assert.throws(() => encoder.createQRMatrix(fits + 'x', 'H'), /code length overflow/);
});

test('an independent offline scanner reads the generated UTF-8 symbol', t => {
    const probe = spawnSync('zbarimg', ['--version'], { stdio: 'ignore' });
    if (probe.error?.code === 'ENOENT') return t.skip('zbarimg is not installed');
    assert.equal(probe.status, 0);
    const dir = fs.mkdtempSync(path.join(tmpdir(), 'qr-readback-'));
    try {
        const value = 'Wörthersee · Ł · 日本 · 👩🏽‍💻 · e\u0301', cells = matrix(value);
        const scale = 8, quiet = 4, side = (cells.length + 2 * quiet) * scale;
        const pixels = Buffer.alloc(side * side, 255);
        for (let y = 0; y < side; y++) {
            for (let x = 0; x < side; x++) {
                if (cells[Math.floor(y / scale) - quiet]?.[Math.floor(x / scale) - quiet]) pixels[y * side + x] = 0;
            }
        }
        const file = path.join(dir, 'symbol.pgm');
        fs.writeFileSync(file, Buffer.concat([Buffer.from(`P5\n${side} ${side}\n255\n`), pixels]));
        const decoded = spawnSync('zbarimg', ['--nodbus', '--raw', '--quiet', file], { encoding: 'utf8' });
        assert.equal(decoded.status, 0, decoded.stderr);
        assert.equal(decoded.stdout, value + '\n');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('pending and failed renders cannot export a previous snapshot', () => {
    const enabled = [];
    let pending, input = { payload: 'new' };
    const sandbox = vm.createContext({
        logoLoad: null, lastPayload: 'previous', lastQr: {}, lastOptions: {}, currentCanvas: {}, renderTimer: null,
        getInputResult: () => input, getRenderOptions: () => ({}), effectiveEcc: () => 'M',
        createQRMatrix: () => { if (input.payload === 'bad') throw Error('encode'); return {}; },
        renderToCanvas: () => ({ canvas: {} }), qrcodeDiv: { appendChild() {} },
        clearError() {}, runScanCheck: () => [], setStatus() {}, setExportEnabled: value => enabled.push(value),
        window: { clearTimeout() {}, setTimeout: fn => { pending = fn; } }, saveSettings() {}, renderGhostPreview() {},
    });
    vm.runInContext(section('function renderPreview()', '// --- Style Presets ---'), sandbox);
    sandbox.scheduleRender();
    assert.equal(enabled.at(-1), false);
    pending();
    assert.equal(enabled.at(-1), true);
    assert.equal(sandbox.lastPayload, 'new');
    sandbox.logoLoad = {};
    sandbox.scheduleRender();
    pending();
    assert.equal(enabled.at(-1), false, 'a pending logo must not export a provisional symbol');
    sandbox.logoLoad = null;
    input = { payload: 'bad' };
    sandbox.scheduleRender();
    pending();
    assert.equal(enabled.at(-1), false);
    assert.equal(sandbox.lastPayload, '');
    assert.equal(sandbox.currentCanvas, null);
});

function pngHeader(width, height) {
    const bytes = Buffer.alloc(33);
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(bytes);
    bytes.writeUInt32BE(13, 8);
    bytes.write('IHDR', 12);
    bytes.writeUInt32BE(width, 16);
    bytes.writeUInt32BE(height, 20);
    return Uint8Array.from(bytes).buffer;
}

function webpChunk(kind, data) {
    const chunk = Buffer.alloc(8 + data.length + (data.length % 2));
    chunk.write(kind);
    chunk.writeUInt32LE(data.length, 4);
    data.copy(chunk, 8);
    return chunk;
}

function riff(...chunks) {
    const bytes = Buffer.concat([Buffer.from('RIFF\x00\x00\x00\x00WEBP'), ...chunks]);
    bytes.writeUInt32LE(bytes.length - 8, 4);
    return bytes;
}

test('logo header validation rejects incomplete or inconsistent extended WebP before decode', () => {
    const parser = vm.createContext({ MAX_IMAGE_DIMENSION: 4096, MAX_IMAGE_PIXELS: 8_000_000 });
    vm.runInContext(section('function validateImageDimensions', 'function stopLogoLoad'), parser);
    const parse = bytes => Array.from(parser.logoDimensions(Uint8Array.from(bytes).buffer, 'image/webp'));

    const bitmap = Buffer.from([47, 1, 0x80, 0, 0]); // 2×3 lossless header.
    const lossless = webpChunk('VP8L', bitmap);
    const canvas = Buffer.from([0, 0, 0, 0, 1, 0, 0, 2, 0, 0]);
    assert.deepEqual(parse(riff(lossless)), [2, 3]);
    assert.deepEqual(parse(riff(webpChunk('VP8X', canvas), lossless)), [2, 3]);
    assert.throws(() => parse(riff(webpChunk('VP8X', canvas))), /Bildkopf/);

    const mismatched = Buffer.from(canvas);
    mismatched[4] = 0;
    assert.throws(() => parse(riff(webpChunk('VP8X', mismatched), lossless)), /Bildkopf/);
    const unpadded = riff(lossless.subarray(0, -1));
    assert.throws(() => parse(unpadded), /Bildkopf/);
    const wrongVersion = webpChunk('VP8L', Buffer.from([47, 1, 0x80, 0, 0x20]));
    assert.throws(() => parse(riff(wrongVersion)), /Bildkopf/);

    canvas[0] = 2;
    const frame = Buffer.alloc(16);
    frame[6] = 1;
    frame[9] = 2;
    const extended = webpChunk('VP8X', canvas);
    const animation = webpChunk('ANIM', Buffer.alloc(6));
    const frameChunk = () => webpChunk('ANMF', Buffer.concat([frame, lossless]));
    assert.deepEqual(parse(riff(extended, animation, frameChunk())), [2, 3]);
    assert.throws(() => parse(riff(extended, frameChunk())), /Bildkopf/);
    frame[0] = 1;
    assert.throws(() => parse(riff(extended, animation, frameChunk())), /Bildkopf/);
});

test('deterministic logo header fuzz exercises four formats without bounds errors', () => {
    const parser = vm.createContext({ MAX_IMAGE_DIMENSION: 4096, MAX_IMAGE_PIXELS: 8_000_000 });
    vm.runInContext(section('function validateImageDimensions', 'function stopLogoLoad'), parser);
    const seeds = {
        'image/png': Buffer.from(pngHeader(2, 3)),
        'image/jpeg': Buffer.from('ffd8ffc0000b080003000201011100ffd9', 'hex'),
        'image/gif': Buffer.from('474946383961020003000000002c00000000020003000002003b', 'hex'),
        'image/webp': riff(webpChunk('VP8L', Buffer.from([47, 1, 0x80, 0, 0]))),
    };
    let state = 0xcafe1234;
    const randomByte = () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state >>> 24;
    };
    const check = (buffer, mime) => {
        try {
            const dimensions = parser.logoDimensions(Uint8Array.from(buffer).buffer, mime);
            parser.validateImageDimensions(...dimensions);
            assert.equal(dimensions.length, 2);
            return Array.from(dimensions);
        } catch (error) {
            assert.equal(error.name, 'Error');
            assert.match(error.message, /Bildkopf|8 Millionen Pixel/);
            return null;
        }
    };
    let accepted = 0;
    let rejected = 0;
    for (const [mime, seed] of Object.entries(seeds)) {
        assert.deepEqual(check(seed, mime), [2, 3]);
        for (let length = 0; length < seed.length; length++) check(seed.subarray(0, length), mime);
        for (let i = 0; i < 2048; i++) {
            const mutated = Buffer.from(seed);
            mutated[randomByte() % mutated.length] ^= randomByte() || 1;
            const input = i % 2 ? mutated : Buffer.from(Array.from({ length: randomByte() }, randomByte));
            if (check(input, mime)) accepted++;
            else rejected++;
        }
        for (const wrongMime of Object.keys(seeds).filter(other => other !== mime)) {
            assert.equal(check(seed, wrongMime), null);
        }
    }
    assert.ok(accepted > 0);
    assert.ok(rejected > 4096);
});

test('logo uploads cancel old readers and ignore older decodes and removals', async () => {
    const reads = [], decodes = [];
    const sandbox = vm.createContext({
        AbortController, logoLoad: null, uploadedLogo: null,
        MAX_IMAGE_DIMENSION: 4096, MAX_IMAGE_PIXELS: 8_000_000, MAX_FILE_SIZE: 5 * 1024 * 1024,
        ALLOWED_IMAGE_TYPES: ['image/png'],
        logoName: {}, logoInput: {}, updateLogoState() {}, scheduleRender() {},
        clearError() {},
        FileReader: class {
            readAsArrayBuffer(file) { reads.push({ file, reader: this }); }
            readAsDataURL(file) { this.finish(file.name); }
            finish(value) { this.result = value; this.onload(); this.onloadend(); }
            abort() { this.cancelled = true; this.onabort(); this.onloadend(); }
        },
        Image: class {
            naturalWidth = 64;
            naturalHeight = 32;
            removeAttribute() { this.cancelled = true; }
            decode() {
                return new Promise((resolve, reject) => decodes.push({ image: this, resolve, reject }));
            }
        },
    });
    vm.runInContext(section('function validateImageFile(', '// --- Content Type Selection'), sandbox);
    const file = (name, width = 64, height = 32) => ({
        name, size: 33, type: 'image/png', header: pngHeader(width, height),
    });
    const load = value => sandbox.changeLogo(value);
    const readLatest = async () => {
        const { file: current, reader } = reads.at(-1);
        reader.finish(current.header);
        await Promise.resolve();
        await Promise.resolve();
    };
    const superseded = load(file('first.png'));
    const firstReader = reads.at(-1).reader;
    const old = load(file('old.png'));
    await superseded;
    assert.equal(firstReader.cancelled, true);
    await readLatest();
    const oldDecode = decodes.at(-1);
    const newest = load(file('new.png'));
    await readLatest();
    decodes.at(-1).resolve();
    await newest;
    oldDecode.reject(new Error('stale failure'));
    await old;
    assert.equal(oldDecode.image.cancelled, true);
    assert.equal(sandbox.uploadedLogo.src, 'new.png');
    assert.equal(sandbox.logoName.textContent, 'new.png');

    const beforeRemove = load(file('before-remove.png'));
    await readLatest();
    const removed = decodes.at(-1);
    await load(undefined);
    removed.resolve();
    await beforeRemove;
    assert.equal(sandbox.uploadedLogo, null);
    assert.equal(sandbox.logoLoad, null);

    const previousDecodes = decodes.length;
    const oversized = load(file('huge.png', 4096, 4096));
    await readLatest();
    await oversized;
    assert.match(sandbox.logoName.textContent, /8 Millionen Pixel/);
    const wrongSignature = load({ ...file('wrong.png'), header: new ArrayBuffer(33) });
    await readLatest();
    await wrongSignature;
    assert.equal(decodes.length, previousDecodes, 'bad headers must fail before decoding');
    assert.match(sandbox.logoName.textContent, /Bildkopf/);
});

test('export history tolerates malformed records and unavailable storage', () => {
    const valid = { type: 'WLAN', format: 'png', time: '10:00' };
    let value = '{}';
    const sandbox = vm.createContext({
        HISTORY_KEY: 'test',
        localStorage: { getItem: () => value, setItem() { throw new Error('full'); } },
    });
    vm.runInContext(section('function getHistory(', 'function renderHistory('), sandbox);
    assert.equal(sandbox.getHistory().length, 0);
    value = JSON.stringify([null, { format: 1 }, { ...valid, format: 'bogus' }, valid]);
    assert.deepEqual(JSON.parse(JSON.stringify(sandbox.getHistory())), [valid]);
    assert.doesNotThrow(() => sandbox.saveHistory([valid]));
    sandbox.localStorage.getItem = () => { throw new Error('disabled'); };
    assert.equal(sandbox.getHistory().length, 0);
});

test('EPS reserves quiet zones and scans with solid or transparent styled output', t => {
    for (const program of ['gs', 'zbarimg']) {
        const probe = spawnSync(program, ['--version'], { stdio: 'ignore' });
        if (probe.error?.code === 'ENOENT') return t.skip(program + ' is not installed');
        assert.equal(probe.status, 0);
    }
    vm.runInContext(
        section('function isFinderZone(', 'function drawModule(') +
        section('function trimNumber(', 'function svgRect(') +
        section('function hexToRgb(', 'function buildPdfBlob('), encoder,
    );
    const value = 'Wörthersee · 日本 · 👩🏽‍💻';
    const dir = fs.mkdtempSync(path.join(tmpdir(), 'qr-eps-readback-'));
    try {
        const eps = path.join(dir, 'symbol.eps'), raster = path.join(dir, 'symbol.png');
        const qr = encoder.createQRMatrix(value, 'H');
        for (const [qrStyle, moduleScale, quietZone, transparentBackground] of [
            ['rounded', 0.92, 4, false], ['dots', 0.65, 6, true], ['square', 1, 2, true],
        ]) {
            const content = encoder.buildEps(qr, {
                outputSize: 257, quietZone, fgColor: '#211640', bgColor: '#fff',
                moduleScale, qrStyle, transparentBackground,
            });
            assert.match(content, /^%%BoundingBox: 0 0 257 257$/m);
            assert.match(content, new RegExp(`^257 ${qr.getModuleCount() + quietZone * 2} div dup scale$`, 'm'));
            assert.equal(content.includes('0 0 257 257 rectfill'), !transparentBackground);
            assert.equal((content.match(/eofill/g) || []).length, 3);
            fs.writeFileSync(eps, content);
            const render = spawnSync('gs', [
                '-q', '-dSAFER', '-dBATCH', '-dNOPAUSE', '-dEPSCrop', '-sDEVICE=pnggray', '-r144', '-o', raster, eps,
            ], { encoding: 'utf8' });
            assert.equal(render.status, 0, render.stderr);
            const decoder = spawnSync('zbarimg', ['--nodbus', '--raw', '--quiet', raster], { encoding: 'utf8' });
            assert.equal(decoder.status, 0, qrStyle + ': ' + decoder.stderr);
            assert.equal(decoder.stdout, value + '\n');
        }
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
