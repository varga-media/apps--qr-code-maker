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
vm.runInContext(lib + '\n' + section('const QR_MAX_BYTES', 'function effectiveEcc'), encoder);
const PayloadError = vm.runInContext('PayloadError', encoder);
const matrix = value => {
    const qr = encoder.createQRMatrix(value, 'M');
    return Array.from({ length: qr.getModuleCount() }, (_, y) =>
        Array.from({ length: qr.getModuleCount() }, (_, x) => Number(qr.isDark(y, x))));
};

test('QR encodes distinct Unicode and ASCII as their original UTF-8 bytes', () => {
    assert.notDeepEqual(matrix('A'), matrix('Ł'));
    for (const value of ['ASCII', 'Wörthersee', 'Ł', '日本', '🙂']) {
        assert.deepEqual(Array.from(encoder.qrcode.stringToBytes(value)), [...new TextEncoder().encode(value)]);
    }
});

test('all ECC levels accept the exact QR byte limit and reject one additional byte', () => {
    for (const [ecc, limit] of Object.entries({ L: 2953, M: 2331, Q: 1663, H: 1273 })) {
        const content = '🙂'.repeat(Math.floor(limit / 4)) + 'a'.repeat(limit % 4);
        assert.equal(encoder.createQRMatrix(content, ecc).getModuleCount(), 177);
        assert.throws(() => encoder.createQRMatrix(content + 'a', ecc), {
            message: new RegExp(`\\b${limit} UTF-8-Bytes`),
        });
    }
});

test('typed links reject active schemes while text mode preserves literal content', () => {
    vm.runInContext(section('function validateLinkScheme', '// --- File Upload Validation ---') +
        section('function getLinkInput', '// --- QR Code Rendering ---'), encoder);
    for (const value of ['javascript:', '\u0001JaVa\tScRiPt:', 'vbscript:', 'data:']) {
        encoder.qrText = { value };
        encoder.plainText = { value };
        assert.throws(() => encoder.getLinkInput(), PayloadError);
        assert.equal(encoder.getTextInput().payload, value);
    }
    encoder.qrText.value = 'https://example.test/Österreich';
    assert.equal(encoder.getLinkInput().payload, encoder.qrText.value);
    assert.equal(encoder.escapeVCardField('line\r\nsecond\rlast'), 'line\\nsecond\\nlast');
});

test('SVG serializes only the QR grid and escaped badge text', () => {
    vm.runInContext(section('function escapeXml', '// --- File Upload Validation ---') +
        section('function getCenterClearRect', 'function drawModule(') +
        section('function trimNumber', 'function hexToRgb'), encoder);
    const qr = encoder.createQRMatrix('javascript:synthetic-marker', 'M');
    const svg = encoder.buildSvg(qr, {
        outputSize: 512, quietZone: 4, fgColor: '#111827', bgColor: '#ffffff',
        moduleScale: 1, useBadge: true, badgeText: '<&"\u0001🙂', logoSize: 0.2,
    });
    assert.match(svg, /&lt;&amp;&quot;�🙂<\/text>/u);
    assert.doesNotMatch(svg, /synthetic-marker|<a[\s>]|href=|\u0001/);
});

test('an independent offline scanner reads the generated UTF-8 symbol', t => {
    const probe = spawnSync('zbarimg', ['--version'], { stdio: 'ignore' });
    if (probe.error?.code === 'ENOENT') return t.skip('zbarimg is not installed');
    assert.equal(probe.status, 0);
    const dir = fs.mkdtempSync(path.join(tmpdir(), 'qr-readback-'));
    try {
        const value = 'Wörthersee · Ł · 日本 · 🙂', cells = matrix(value);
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
        PayloadError, clearError() {}, updateCharacterCount() {},
        runScanCheck: () => [], setStatus() {}, setExportEnabled: value => enabled.push(value),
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

test('logo validation enforces raw upload size, allowed MIME and total GIF canvas pixels', () => {
    const sandbox = vm.createContext({
        MAX_FILE_SIZE: 5 * 1024 * 1024, MAX_IMAGE_DIMENSION: 4096, MAX_IMAGE_PIXELS: 8_000_000,
        ALLOWED_IMAGE_TYPES: ['image/gif', 'image/png'],
    });
    vm.runInContext(section('function validateImageFile(', 'function stopLogoLoad('), sandbox);
    const file = (size, type = 'image/gif') => ({ size, type });
    assert.equal(sandbox.validateImageFile(file(0)).valid, false);
    assert.equal(sandbox.validateImageFile(file(5 * 1024 * 1024)).valid, true);
    assert.equal(sandbox.validateImageFile(file(5 * 1024 * 1024 + 1)).valid, false);
    assert.equal(sandbox.validateImageFile(file(128, 'image/svg+xml')).valid, false);
    const gif = count => {
        const header = Buffer.alloc(13);
        header.write('GIF89a');
        header.writeUInt16LE(4000, 6);
        header.writeUInt16LE(2000, 8);
        const frame = Buffer.from([0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x44, 1, 0]);
        return Uint8Array.from(Buffer.concat([header, ...Array(count).fill(frame), Buffer.from([0x3b])])).buffer;
    };
    assert.deepEqual(Array.from(sandbox.logoDimensions(gif(4), 'image/gif')), [4000, 2000]);
    assert.throws(() => sandbox.logoDimensions(gif(5), 'image/gif'), /animierte GIF-Logo/);
    assert.throws(() => sandbox.logoDimensions(gif(1), 'image/png'), /Bildkopf/);
});

test('logo uploads cancel old readers and ignore older decodes and removals', async () => {
    const reads = [], decodes = [], errors = [];
    const sandbox = vm.createContext({
        AbortController, logoLoad: null, uploadedLogo: null,
        MAX_IMAGE_DIMENSION: 4096, MAX_IMAGE_PIXELS: 8_000_000, MAX_FILE_SIZE: 5 * 1024 * 1024,
        ALLOWED_IMAGE_TYPES: ['image/png'],
        logoName: {}, logoInput: {}, updateLogoState() {}, scheduleRender() {},
        showError: value => errors.push(value), clearError() {},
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
    const wrongSignature = load({ ...file('wrong.png'), header: new ArrayBuffer(33) });
    await readLatest();
    await wrongSignature;
    assert.equal(decodes.length, previousDecodes, 'bad headers must fail before decoding');
    assert.equal(errors.length, 2);
    assert.match(errors[0], /8 Millionen Pixel/);
    assert.match(errors[1], /Bildkopf/);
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

test('styled EPS exports retain continuous finder patterns at print resolution', t => {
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
    const value = 'https://example.com/synthetic-marker';
    const dir = fs.mkdtempSync(path.join(tmpdir(), 'qr-eps-readback-'));
    try {
        const eps = path.join(dir, 'symbol.eps'), raster = path.join(dir, 'symbol.png');
        fs.writeFileSync(eps, encoder.buildEps(encoder.createQRMatrix(value, 'H'), {
            outputSize: 512, quietZone: 4, fgColor: '#6c5ce7', bgColor: '#ffffff',
            moduleScale: 0.92, qrStyle: 'rounded', transparentBackground: false,
        }));
        const render = spawnSync('gs', [
            '-q', '-dSAFER', '-dBATCH', '-dNOPAUSE', '-dEPSCrop', '-sDEVICE=pnggray', '-r144', '-o', raster, eps,
        ], { encoding: 'utf8' });
        assert.equal(render.status, 0, render.stderr);
        const decoder = spawnSync('zbarimg', ['--nodbus', '--raw', '--quiet', raster], { encoding: 'utf8' });
        assert.equal(decoder.status, 0, decoder.stderr);
        assert.equal(decoder.stdout, value + '\n');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
