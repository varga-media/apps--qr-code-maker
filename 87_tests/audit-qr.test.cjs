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
const encoding = lib + '\n' + section('// --- QR Code Rendering ---', 'function effectiveEcc');
const serializers = section('// --- Input Sanitization ---', '// --- File Upload Validation ---');

const encoder = vm.createContext({ TextEncoder });
vm.runInContext(encoding, encoder);
const matrix = value => {
    const qr = encoder.createQRMatrix(value, 'M');
    return Array.from({ length: qr.getModuleCount() }, (_, y) =>
        Array.from({ length: qr.getModuleCount() }, (_, x) => Number(qr.isDark(y, x))));
};

test('QR preserves UTF-8 and replaces lone surrogates', () => {
    assert.notDeepEqual(matrix('A'), matrix('Ł'));
    for (const value of ['ASCII', 'Wörthersee', 'Ł', '日本', '🙂', '\ud800x\udc00']) {
        assert.deepEqual(Array.from(encoder.qrcode.stringToBytes(value)), [...new TextEncoder().encode(value)]);
    }
    assert.deepEqual(matrix('\ud800x\udc00'), matrix('\ufffdx\ufffd'));
});

test('QR enforces the version 40 byte limit at each error-correction level', () => {
    for (const [ecc, limit] of Object.entries({ L: 2953, M: 2331, Q: 1663, H: 1273 })) {
        const payload = 'é'.repeat((limit - 1) / 2) + 'x';
        assert.equal(encoder.createQRMatrix(payload, ecc).getModuleCount(), 177);
        assert.throws(() => encoder.createQRMatrix(payload + 'x', ecc), new RegExp(`${limit} UTF-8-Bytes`));
    }
    assert.throws(() => encoder.createQRMatrix('x'.repeat(4297), 'M'), /2331 UTF-8-Bytes/);
});

test('structured payloads escape separators and normalize malformed Unicode', () => {
    const field = value => ({ value });
    const sandbox = vm.createContext({
        wifiSsid: field('Cafe, West; "Gast"'), wifiPassword: field('a:b\\c'),
        wifiHidden: { checked: false }, wifiSecurity: field('WPA'),
        vcardFirst: field('Ada'), vcardLast: field(''), vcardOrg: field('Lab\r\nNorth\rEast\nWest, Inc.;'),
        vcardPhone: field(''), vcardEmail: field(''), vcardUrl: field(''),
        emailTo: field('name@example.com'), emailSubject: field('A & B'), emailBody: field('\ud800x'),
    });
    vm.runInContext(serializers + section('// --- QR Code Input Extraction ---', '// --- QR Code Rendering ---'), sandbox);
    assert.equal(sandbox.getWifiInput().payload, 'WIFI:T:WPA;S:Cafe\\, West\\; \\"Gast\\";P:a\\:b\\\\c;H:false;;');
    assert.equal(sandbox.getVCardInput().payload, [
        'BEGIN:VCARD', 'VERSION:3.0', 'N:;Ada;;;', 'FN:Ada',
        'ORG:Lab\\nNorth\\nEast\\nWest\\, Inc.\\;', 'END:VCARD', '',
    ].join('\r\n'));
    assert.equal(sandbox.getEmailInput().payload, 'mailto:name%40example.com?subject=A%20%26%20B&body=%EF%BF%BDx');
    sandbox.emailBody.value = '€'.repeat(260);
    assert.throws(() => encoder.createQRMatrix(sandbox.getEmailInput().payload, 'M'), /2331 UTF-8-Bytes/);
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
    const statuses = [];
    let pending, input = { payload: 'new' };
    const sandbox = vm.createContext({
        TextEncoder,
        logoLoad: null, lastPayload: 'previous', lastQr: {}, lastOptions: {}, currentCanvas: {}, renderTimer: null,
        getInputResult: () => input, getRenderOptions: () => ({}), effectiveEcc: () => 'M',
        renderToCanvas: () => {
            if (input.payload === 'bad') throw new Error('render');
            return { canvas: {} };
        }, qrcodeDiv: { appendChild() {} },
        clearError() {}, runScanCheck: () => [], setStatus: (...status) => statuses.push(status),
        setExportEnabled: value => enabled.push(value),
        window: { clearTimeout() {}, setTimeout: fn => { pending = fn; } }, saveSettings() {}, renderGhostPreview() {},
    });
    vm.runInContext(serializers + encoding + section('function renderPreview()', '// --- Style Presets ---'), sandbox);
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
    input = { payload: 'ä'.repeat(1166) };
    sandbox.scheduleRender();
    pending();
    assert.equal(enabled.at(-1), false);
    assert.equal(statuses.at(-1)[1], 'Zu viele Daten');
    assert.match(statuses.at(-1)[2], /2331 UTF-8-Bytes/);
    input = { payload: 'bad' };
    sandbox.scheduleRender();
    pending();
    assert.equal(enabled.at(-1), false);
    assert.equal(sandbox.lastPayload, '');
    assert.equal(sandbox.currentCanvas, null);
    assert.equal(statuses.at(-1)[1], 'QR-Code konnte nicht erstellt werden');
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

test('SVG gradients span the whole symbol like the canvas preview', () => {
    const sandbox = vm.createContext({});
    vm.runInContext(
        serializers + section('function getCenterClearRect(', 'function drawModule(') +
        section('function trimNumber(', 'function hexToRgb('), sandbox,
    );
    const options = {
        outputSize: 512, quietZone: 4, fgColor: '#222222', bgColor: '#ffffff',
        moduleScale: 1, useGradient: true, gradientColor: '#555555',
    };
    const qr = encoder.createQRMatrix('gradient', 'M');
    const linear = sandbox.buildSvg(qr, { ...options, gradientType: 'linear' });
    assert.equal(linear.match(/<linearGradient[^>]+>/)?.[0],
        '<linearGradient id="qrGradient" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="512" y2="512">');
    const radial = sandbox.buildSvg(qr, { ...options, gradientType: 'radial' });
    assert.equal(radial.match(/<radialGradient[^>]+>/)?.[0],
        '<radialGradient id="qrGradient" gradientUnits="userSpaceOnUse" cx="256" cy="256" r="332.8">');
    const firstStop = radial.match(/<stop offset="([^"]+)" stop-color="#555555"/);
    assert.ok(firstStop);
    assert.ok(Math.abs(Number(firstStop[1]) * 332.8 - 51.2) < 0.001);
    assert.ok(/<rect [^>]+fill="url\(#qrGradient\)"/.test(radial));
});

test('SVG exports escape badge text and replace invalid XML characters', () => {
    const sandbox = vm.createContext({});
    vm.runInContext(
        serializers + section('function getCenterClearRect(', 'function drawModule(') +
        section('function trimNumber(', 'function hexToRgb('), sandbox,
    );
    const svg = sandbox.buildSvg(encoder.createQRMatrix('badge', 'M'), {
        outputSize: 512, quietZone: 4, fgColor: '#111827', bgColor: '#ffffff',
        moduleScale: 1, useBadge: true, badgeText: `A<&"'\u0001\ufffe\ud800🙂`, logoSize: 0.18,
    });
    const text = svg.match(/<text [^>]+>([^<]*)<\/text>/)?.[1];
    assert.equal(text, 'A&lt;&amp;&quot;&apos;\ufffd\ufffd\ufffd🙂');
});

test('canvas export rejects empty blobs and unexpected media types', async () => {
    const sandbox = vm.createContext({});
    vm.runInContext(section('function canvasToBlob(', 'function downloadBlob('), sandbox);
    const png = new Blob(['image'], { type: 'image/png' });
    const exportBlob = blob => sandbox.canvasToBlob({ toBlob: callback => callback(blob) }, 'image/png');
    assert.equal(await exportBlob(png), png);
    for (const invalid of [null, new Blob([], { type: 'image/png' }), new Blob(['image'], { type: 'image/jpeg' })]) {
        await assert.rejects(exportBlob(invalid), /Canvas export failed/);
    }
});

test('an invalid saved export format falls back to PNG', () => {
    const sandbox = vm.createContext({
        FORMAT_HINTS: { png: 'PNG', svg: 'SVG' }, selectedFormat: 'svg',
        downloadBtn: {}, formatHint: {}, pixelSize: {}, document: { querySelectorAll: () => [] }, saveSettings() {},
    });
    vm.runInContext(section('function setSelectedFormat(', 'function getHistory('), sandbox);
    for (const invalid of [42, ['svg'], 'constructor']) {
        sandbox.setSelectedFormat(invalid);
        assert.equal(sandbox.selectedFormat, 'png');
        assert.equal(sandbox.downloadBtn.textContent, 'Herunterladen (PNG)');
        assert.equal(sandbox.pixelSize.disabled, false);
    }
});

test('PNG export history records the tab active when the download started', async () => {
    let click, finishEncoding;
    const history = [], downloads = [];
    const canvas = {};
    const sandbox = vm.createContext({
        downloadBtn: { disabled: false, addEventListener: (_, listener) => { click = listener; } },
        currentCanvas: canvas, lastQr: {}, lastOptions: {}, selectedFormat: 'png', currentTab: 'wifi',
        TYPE_LABELS: { wifi: 'WLAN', text: 'Text' },
        getTimestampSuffix: () => 'timestamp',
        canvasToBlob: (sourceCanvas, mime) => {
            assert.equal(sourceCanvas, canvas);
            assert.equal(mime, 'image/png');
            return new Promise(resolve => { finishEncoding = resolve; });
        },
        downloadBlob: (blob, filename) => downloads.push({ blob, filename }),
        getHistory: () => [],
        saveHistory: items => history.push(...items),
        renderHistory() {},
        showError: message => assert.fail(message),
    });
    vm.runInContext(section('function recordExport(', '// --- Reset + Undo ---') +
        section("downloadBtn.addEventListener('click'", "shareBtn.addEventListener('click'"), sandbox);
    const pending = click();
    sandbox.currentTab = 'text';
    sandbox.currentCanvas = {};
    sandbox.selectedFormat = 'svg';
    const blob = {};
    finishEncoding(blob);
    await pending;
    assert.deepEqual(downloads, [{ blob, filename: 'qrcode-timestamp.png' }]);
    assert.equal(history.length, 1);
    assert.equal(history[0].format, 'png');
    assert.equal(history[0].type, 'WLAN');
});
