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
vm.runInContext(lib + '\n' + section('function createQRMatrix', 'function effectiveEcc'), encoder);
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

test('Wi-Fi payloads preserve the SSID and omit credentials for open networks', () => {
    const form = vm.createContext({
        wifiSsid: { value: ' A;B,C:D"E\\F ' },
        wifiPassword: { value: ' sample;key,123 ' },
        wifiSecurity: { value: 'WPA' },
        wifiHidden: { checked: true },
    });
    vm.runInContext(
        section('function escapeWifiField(', 'function escapeVCardField(') +
        section('function getWifiInput(', 'function getEmailInput('),
        form,
    );
    assert.equal(form.getWifiInput().payload, String.raw`WIFI:T:WPA;S: A\;B\,C\:D\"E\\F ;P: sample\;key\,123 ;H:true;;`);

    form.wifiSecurity.value = 'nopass';
    assert.equal(form.getWifiInput().payload, String.raw`WIFI:T:nopass;S: A\;B\,C\:D\"E\\F ;H:true;;`);

    form.wifiSsid.value = '';
    assert.equal(form.getWifiInput().payload, null);
});

const exportSource = section('const MAX_FILE_SIZE', 'const STYLE_PRESETS') +
    section('function sanitizeInput(', '// --- File Upload Validation') +
    section('function getRenderOptions(', 'function hexToRgb(');
const exportOptions = {
    outputSize: 290, quietZone: 4, fgColor: '#112233', bgColor: '#ffffff',
    qrStyle: 'square', finderStyle: 'square', moduleScale: 1, useBadge: false,
};

test('PNG and SVG fit wide and tall logos and clear only the matching center modules', () => {
    const moduleRects = [], images = [];
    const ctx = {
        clearRect() {}, save() {}, restore() {}, beginPath() {}, closePath() {},
        moveTo() {}, lineTo() {}, quadraticCurveTo() {}, fill() {},
        fillRect(...rect) { moduleRects.push(rect); },
        drawImage(...args) { images.push(args); },
    };
    const values = {
        fgColor: '#112233', bgColor: '#ffffff', gradientColor: '#556677', gradientType: 'linear',
        qrStyle: 'square', finderStyle: 'square', pixelSize: '290', quietZone: '4',
        moduleScale: '100', logoSize: '20', badgeText: '',
    };
    const renderers = vm.createContext({
        ...Object.fromEntries(Object.entries(values).map(([field, value]) => [field, { value }])),
        colorMode: 'transparent', logoEnabled: { checked: true }, useBadge: { checked: false },
        document: { createElement: () => ({ getContext: () => ctx, setAttribute() {} }) },
    });
    vm.runInContext(exportSource, renderers);
    const qr = { getModuleCount: () => 21, isDark: () => true };
    for (const [naturalWidth, naturalHeight, expected, outside] of [
        [100, 25, [116, 137.75, 58, 14.5], [140, 110]],
        [25, 100, [137.75, 116, 14.5, 58], [110, 140]],
    ]) {
        const logo = {
            src: 'data:image/png;base64,fixture', naturalWidth, naturalHeight,
            width: naturalWidth, height: naturalHeight,
        };
        renderers.uploadedLogo = logo;
        const options = renderers.getRenderOptions();
        moduleRects.length = 0;
        images.length = 0;
        renderers.renderToCanvas(qr, options);
        assert.deepEqual(images, [[logo, ...expected]]);
        assert.ok(moduleRects.some(([x, y]) => x === outside[0] && y === outside[1]));
        assert.ok(!moduleRects.some(([x, y]) => x === 140 && y === 140));

        const [x, y, width, height] = expected;
        const svg = renderers.buildSvg(qr, options);
        assert.ok(svg.includes(`<image href="${logo.src}" x="${x}" y="${y}" width="${width}" height="${height}"`));
        assert.ok(svg.includes(`<rect x="${outside[0]}" y="${outside[1]}" width="10" height="10" fill="#112233"/>`));
        assert.ok(!svg.includes('<rect x="140" y="140" width="10" height="10"'));
    }
});

test('SVG gradients use the same image-wide coordinates as the canvas', () => {
    const renderers = vm.createContext();
    vm.runInContext(exportSource, renderers);
    const qr = encoder.createQRMatrix('gradient fixture', 'M');
    const options = { ...exportOptions, gradientColor: '#556677', useGradient: true };
    const linear = renderers.buildSvg(qr, { ...options, gradientType: 'linear' });
    assert.match(linear.match(/<linearGradient[^>]*>/)[0], /gradientUnits="userSpaceOnUse"[^>]*x1="0" y1="0" x2="290" y2="290"/);
    const radial = renderers.buildSvg(qr, { ...options, gradientType: 'radial' });
    assert.match(radial.match(/<radialGradient[^>]*>/)[0], /gradientUnits="userSpaceOnUse"[^>]*cx="145" cy="145" r="188\.5"/);
    const start = Number(radial.match(/<stop offset="([\d.]+)"/)[1]);
    assert.ok(Math.abs(start * 188.5 - 29) < 0.001);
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
