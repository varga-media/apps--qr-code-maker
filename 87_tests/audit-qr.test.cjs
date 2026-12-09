const assert = require('node:assert/strict');
const { File, resolveObjectURL } = require('node:buffer');
const fs = require('node:fs');
const path = require('node:path');
const { tmpdir } = require('node:os');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../script.js'), 'utf8');
const lib = fs.readFileSync(path.join(__dirname, '../vendor/qrcode.min.js'), 'utf8');
function section(start, end) {
    const first = source.indexOf(start);
    const last = source.indexOf(end, first + start.length);
    assert.ok(first >= 0 && last > first, `Missing script section from ${start} to ${end}`);
    return source.slice(first, last);
}
const serializers = section('// --- Input Sanitization ---', '// --- File Upload Validation ---');
const encoding = lib + '\n' + serializers + section('// --- QR Code Rendering ---', 'function effectiveEcc');

const encoder = vm.createContext({ TextEncoder });
vm.runInContext(encoding, encoder);
const createMatrix = (value, ecc = 'M') => encoder.prepareQrSymbol(value, ecc).qr;
const matrix = value => {
    const qr = createMatrix(value);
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

test('symbol preparation returns the exact text and byte count for export', () => {
    const { payload, byteLength } = encoder.prepareQrSymbol('Aé日🙂\ud800x\udc00', 'M');
    assert.equal(payload, 'Aé日🙂\ufffdx\ufffd');
    assert.equal(byteLength, 17);
    assert.throws(() => encoder.prepareQrSymbol('x', 'constructor'), /Ungueltige Fehlerkorrekturstufe/);
});

function versionOneDataPrefix(qr) {
    assert.equal(qr.getModuleCount(), 21);
    // The mask ID is stored in format bits 10–12, XORed with the format mask.
    const format = [16, 17, 18].reduce((value, row, bit) => value | (Number(qr.isDark(row, 8)) << bit), 0);
    const mask = format ^ 0b101;
    const masked = [
        (row, col) => (row + col) % 2 === 0,
        row => row % 2 === 0,
        (row, col) => col % 3 === 0,
        (row, col) => (row + col) % 3 === 0,
        (row, col) => (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0,
        (row, col) => (row * col) % 2 + (row * col) % 3 === 0,
        (row, col) => ((row * col) % 2 + (row * col) % 3) % 2 === 0,
        (row, col) => ((row + col) % 2 + (row * col) % 3) % 2 === 0,
    ][mask];
    let bits = '';
    // Version 1 stores its first 24 data bits bottom-up in the rightmost two columns.
    for (let row = 20; row >= 9; row--) {
        for (const col of [20, 19]) {
            bits += Number(qr.isDark(row, col) !== masked(row, col));
        }
    }
    return bits;
}

test('non-ASCII QR matrices declare UTF-8 before the byte segment', () => {
    assert.equal(versionOneDataPrefix(createMatrix('é')), '0111' + '00011010' + '0100' + '00000010');
    assert.equal(versionOneDataPrefix(createMatrix('🙂')), '0111' + '00011010' + '0100' + '00000100');
    assert.equal(versionOneDataPrefix(createMatrix('A')).slice(0, 12), '0100' + '00000001');
});

test('QR enforces the version 40 byte limit at each error-correction level', () => {
    for (const [ecc, limit] of Object.entries({ L: 2953, M: 2331, Q: 1663, H: 1273 })) {
        const payload = 'x'.repeat(limit);
        const prepared = encoder.prepareQrSymbol(payload, ecc);
        assert.equal(prepared.byteLength, limit);
        assert.equal(prepared.qr.getModuleCount(), 177);
        assert.throws(() => createMatrix(payload + 'x', ecc), new RegExp(`${limit} UTF-8-Bytes`));
    }
    assert.throws(() => createMatrix('x'.repeat(4297)), /2331 UTF-8-Bytes/);
    assert.throws(() => createMatrix('\ud800'.repeat(778)), /2330 UTF-8-Bytes/);
});

test('QR enforces the version 40 byte limit including UTF-8 ECI', () => {
    for (const [ecc, limit] of Object.entries({ L: 2952, M: 2330, Q: 1662, H: 1272 })) {
        const payload = '🙂'.repeat(Math.floor(limit / 4)) + 'x'.repeat(limit % 4);
        const prepared = encoder.prepareQrSymbol(payload, ecc);
        assert.equal(prepared.byteLength, limit);
        assert.equal(prepared.qr.getModuleCount(), 177);
        assert.throws(() => createMatrix(payload + 'x', ecc), new RegExp(`${limit} UTF-8-Bytes`));
    }
});

test('compact QR symbols have enough modules for a center badge without lowering byte capacity', () => {
    for (const [ecc, limit] of Object.entries({ L: 106, M: 84, Q: 60, H: 44 })) {
        assert.equal(createMatrix('hello', ecc).getModuleCount(), 21);
        assert.equal(encoder.prepareQrSymbol('hello', ecc, true).qr.getModuleCount(), 37);
        for (const atLimit of ['x'.repeat(limit), 'é'.repeat((limit - 2) / 2) + 'x']) {
            assert.equal(encoder.prepareQrSymbol(atLimit, ecc, true).qr.getModuleCount(), 37);
            assert.equal(encoder.prepareQrSymbol(atLimit + 'x', ecc, true).qr.getModuleCount(), 41);
        }
    }
});

test('structured payloads escape separators and normalize malformed Unicode', () => {
    const field = value => ({ value });
    const sandbox = vm.createContext({
        qrTextEncoder: new TextEncoder(),
        wifiSsid: field('Cafe, West; "Gast"'), wifiPassword: field('a:b\\c1234'),
        wifiHidden: { checked: false }, wifiSecurity: field('WPA'),
        vcardFirst: field('Ada'), vcardLast: field(''), vcardOrg: field('Lab\r\nNorth\rEast\nWest, Inc.;'),
        vcardPhone: field(''), vcardEmail: field(''), vcardUrl: field(''),
        emailTo: field('name@example.com'), emailSubject: field('A & B'), emailBody: field('\ud800x'),
    });
    vm.runInContext(serializers + section('// --- QR Code Input Extraction ---', '// --- QR Code Rendering ---'), sandbox);
    assert.equal(sandbox.getWifiInput().payload, 'WIFI:T:WPA;S:Cafe\\, West\\; \\"Gast\\";P:a\\:b\\\\c1234;H:false;;');
    assert.equal(sandbox.getVCardInput().payload, [
        'BEGIN:VCARD', 'VERSION:3.0', 'N:;Ada;;;', 'FN:Ada',
        'ORG:Lab\\nNorth\\nEast\\nWest\\, Inc.\\;', 'END:VCARD', '',
    ].join('\r\n'));
    assert.equal(sandbox.getEmailInput().payload, 'mailto:name%40example.com?subject=A%20%26%20B&body=%EF%BF%BDx');
    sandbox.emailBody.value = '€'.repeat(260);
    assert.throws(() => createMatrix(sandbox.getEmailInput().payload), /2331 UTF-8-Bytes/);
});

function takeMailtoSuggestion(value) {
    const sandbox = vm.createContext({
        qrText: { value },
        emailTo: { value: 'old@example.com' },
        emailSubject: { value: 'Old subject' },
        emailBody: { value: 'Old body' },
        customPayload: { value: '' },
        typeSuggestion: {},
        typeSuggestionText: {},
        document: { querySelector: selector => ({ dataset: { tab: selector.split('"')[1] } }) },
        activateTab: tab => { sandbox.currentTab = tab.dataset.tab; },
        updateCharacterCount() {},
    });
    vm.runInContext(
        serializers + section('// --- QR Code Input Extraction ---', '// --- QR Code Rendering ---') +
        section('// --- Type Auto-Detection', '// --- Settings Persistence'), sandbox,
    );
    sandbox.updateTypeSuggestion();
    assert.equal(sandbox.typeSuggestion.hidden, false);
    sandbox.applyTypeSuggestion();
    return sandbox;
}

test('taking over a mailto link preserves headers, escaped addresses and multiple recipients', () => {
    for (const value of [
        'mailto:name@example.com?subject=Caf%C3%A9%20%26%20Tea&body=One%0D%0ATwo&cc=other@example.com',
        'MAILTO:label%2Btest@example.com',
        'mailto:first@example.com,second@example.com',
    ]) {
        const sandbox = takeMailtoSuggestion(value);
        assert.equal(sandbox.currentTab, 'more');
        const { qr, payload } = encoder.prepareQrSymbol(sandbox.getInputResult().payload, 'M');
        assert.equal(payload, value);
        assert.ok(qr.getModuleCount() > 0);
    }
});

test('a bare mailto suggestion replaces the old email rather than adding its subject or body', () => {
    const sandbox = takeMailtoSuggestion('mailto:name@example.com');
    assert.equal(sandbox.currentTab, 'email');
    assert.equal(sandbox.emailTo.value, 'name@example.com');
    assert.equal(sandbox.emailSubject.value, '');
    assert.equal(sandbox.emailBody.value, '');
    assert.equal(sandbox.getInputResult().payload, 'mailto:name%40example.com');
});

test('Wi-Fi keeps SSID whitespace and omits the password for open networks', () => {
    const sandbox = vm.createContext({
        qrTextEncoder: new TextEncoder(),
        wifiSsid: { value: '  Gäste; West  ' }, wifiPassword: { value: 'p:assword' },
        wifiHidden: { checked: true }, wifiSecurity: { value: 'WPA' },
    });
    vm.runInContext(serializers + section('function getWifiInput(', 'function getEmailInput('), sandbox);
    assert.equal(sandbox.getWifiInput().payload, 'WIFI:T:WPA;S:  Gäste\\; West  ;P:p\\:assword;H:true;;');
    sandbox.wifiSecurity.value = 'nopass';
    assert.equal(sandbox.getWifiInput().payload, 'WIFI:T:nopass;S:  Gäste\\; West  ;H:true;;');
    sandbox.wifiSsid.value = '';
    assert.equal(sandbox.getWifiInput().payload, null);
});

function loadScanCheck() {
    const sandbox = vm.createContext({});
    vm.runInContext(
        section('function hexToRgb(', 'function buildEps(') +
        section('function relativeLuminance(', '// --- Live Rendering ---'), sandbox,
    );
    return sandbox.runScanCheck;
}

test('scan density warning uses UTF-8 bytes at the 1000-byte boundary', () => {
    const check = loadScanCheck();
    const options = { fgColor: '#111827', bgColor: '#ffffff' };
    const emoji = '🙂'.repeat(250);
    const scan = text => check(encoder.prepareQrSymbol(text, 'M').byteLength, options, 'M');
    assert.equal(scan(emoji).length, 0);
    assert.match(scan(emoji + 'x')[0], /Sehr viele Daten/);
});

test('scan check distinguishes weak and inverted contrast across both gradient stops', () => {
    const check = loadScanCheck();
    const scan = options => check(10, { fgColor: '#000000', bgColor: '#808080', ...options }, 'M');
    assert.equal(scan({ useGradient: true, gradientColor: '#222222' }).length, 0);
    assert.match(scan({ useGradient: true, gradientColor: '#707070' })[0], /Kontrast ist gering/);
    assert.match(scan({ useGradient: true, gradientColor: '#ffffff' })[0], /Kontrast ist gering/);
    assert.match(scan({ fgColor: '#ffffff', useGradient: true, gradientColor: '#000000' })[0], /Kontrast ist gering/);
    assert.match(scan({ fgColor: '#eeeeee', useGradient: true, gradientColor: '#ffffff' })[0], /invertierte Codes/);
    assert.match(scan({ fgColor: '#808080' })[0], /Kontrast ist gering/);
    assert.equal(scan({ transparentBackground: true, bgColor: '#000000' }).length, 0);
});

test('an independent offline scanner reads the generated UTF-8 symbol', t => {
    const probe = spawnSync('zbarimg', ['--version'], { stdio: 'ignore' });
    if (probe.error?.code === 'ENOENT') return t.skip('zbarimg is not installed');
    assert.equal(probe.status, 0);
    const dir = fs.mkdtempSync(path.join(tmpdir(), 'qr-readback-'));
    try {
        const file = path.join(dir, 'symbol.pgm');
        for (const value of ['Café', '日本', '🙂', 'Wörthersee · Ł · 日本 · 🙂']) {
            const cells = matrix(value);
            const scale = 8, quiet = 4, side = (cells.length + 2 * quiet) * scale;
            const pixels = Buffer.alloc(side * side, 255);
            for (let y = 0; y < side; y++) {
                for (let x = 0; x < side; x++) {
                    if (cells[Math.floor(y / scale) - quiet]?.[Math.floor(x / scale) - quiet]) pixels[y * side + x] = 0;
                }
            }
            fs.writeFileSync(file, Buffer.concat([Buffer.from(`P5\n${side} ${side}\n255\n`), pixels]));
            const decoded = spawnSync('zbarimg', ['--nodbus', '--raw', '--quiet', file], { encoding: 'utf8' });
            assert.equal(decoded.status, 0, decoded.stderr);
            assert.equal(decoded.stdout, value + '\n');
        }
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('pending and failed renders cannot export a previous snapshot', () => {
    const enabled = [];
    const statuses = [];
    const scanLengths = [];
    let pending, input = { payload: 'neu🙂' };
    const options = {};
    const canvas = {};
    const sandbox = vm.createContext({
        TextEncoder,
        logoLoad: null, exportPreview: { payload: 'previous' }, renderTimer: null,
        TYPE_LABELS: { text: 'Text' }, currentTab: 'text',
        getInputResult: () => input, getRenderOptions: () => options, effectiveEcc: () => 'M',
        renderToCanvas: () => {
            if (input.payload === 'bad') throw new Error('render');
            return { canvas };
        }, qrcodeDiv: { appendChild() {} },
        clearError() {},
        runScanCheck: byteLength => {
            scanLengths.push(byteLength);
            return [];
        },
        setStatus: (...status) => statuses.push(status),
        setExportEnabled: value => enabled.push(value),
        window: { clearTimeout() {}, setTimeout: fn => { pending = fn; } }, saveSettings() {}, renderGhostPreview() {},
    });
    vm.runInContext(
        encoding + section('function invalidatePreview()', 'function renderGhostPreview()') +
        section('function renderPreview()', '// --- Style Presets ---'), sandbox,
    );
    sandbox.scheduleRender();
    assert.equal(enabled.at(-1), false);
    assert.equal(sandbox.exportPreview, null);
    pending();
    assert.equal(enabled.at(-1), true);
    assert.equal(sandbox.exportPreview.payload, 'neu🙂');
    assert.equal(sandbox.exportPreview.canvas, canvas);
    assert.equal(sandbox.exportPreview.options, options);
    assert.equal(sandbox.exportPreview.type, 'Text');
    assert.deepEqual(scanLengths, [7]);
    sandbox.logoLoad = {};
    sandbox.scheduleRender();
    pending();
    assert.equal(enabled.at(-1), false, 'a pending logo must not export a provisional symbol');
    assert.equal(sandbox.exportPreview, null);
    sandbox.logoLoad = null;
    input = { payload: 'ä'.repeat(1166) };
    sandbox.scheduleRender();
    pending();
    assert.equal(enabled.at(-1), false);
    assert.equal(sandbox.exportPreview, null);
    assert.equal(statuses.at(-1)[1], 'Zu viele Daten');
    assert.match(statuses.at(-1)[2], /2330 UTF-8-Bytes/);
    input = { payload: 'bad' };
    sandbox.scheduleRender();
    pending();
    assert.equal(enabled.at(-1), false);
    assert.equal(sandbox.exportPreview, null);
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

function readSavedHistory(items) {
    const sandbox = vm.createContext({
        HISTORY_KEY: 'test',
        localStorage: { getItem: () => JSON.stringify(items) },
    });
    vm.runInContext(section('function getHistory(', 'function saveHistory('), sandbox);
    return JSON.parse(JSON.stringify(sandbox.getHistory()));
}

test('export history limits the list to eight valid entries', () => {
    const valid = Array.from({ length: 9 }, (_, i) => ({ type: 'Link', format: 'png', time: `10:0${i}` }));
    const saved = [null, ...valid.slice(0, 5), { ...valid[0], format: 'invalid' }, ...valid.slice(5)];
    assert.deepEqual(readSavedHistory(saved).map(entry => entry.time), valid.slice(0, 8).map(entry => entry.time));
});

test('export history ignores entries with blank labels or times', () => {
    const valid = { type: 'WLAN', format: 'svg', time: '10:00' };
    for (const blank of ['', ' \t\u00a0']) {
        assert.deepEqual(readSavedHistory([{ ...valid, type: blank }, { ...valid, time: blank }]), []);
    }
});

test('export history preserves repeated exports and list order across the year boundary', () => {
    const newest = { type: 'Text', format: 'svg', time: '01.01., 00:01' };
    const older = { type: 'WLAN', format: 'png', time: '31.12., 23:59' };
    const saved = [newest, null, older, older];
    assert.deepEqual(readSavedHistory(saved), [newest, older, older]);
});

test('export history keeps literal labels and accepts only exact format keys', () => {
    const valid = { type: ' Café + WLAN [#1] <b> & ', format: 'share', time: '10:00' };
    const invalid = ['', ' png ', 'constructor', '__proto__', 'png/../svg', 'svg\u0000']
        .map(format => ({ ...valid, format }));
    assert.deepEqual(readSavedHistory([...invalid, valid]), [valid]);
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
        fs.writeFileSync(eps, encoder.buildEps(createMatrix(value, 'H'), {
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

function loadSvgBuilder() {
    const sandbox = vm.createContext({});
    vm.runInContext(
        serializers + section('function paintLightArea(', 'function drawModule(') +
        section('function trimNumber(', 'function hexToRgb('), sandbox,
    );
    return sandbox.buildSvg;
}

test('SVG gradients span the whole symbol like the canvas preview', () => {
    const buildSvg = loadSvgBuilder();
    const options = {
        outputSize: 512, quietZone: 4, fgColor: '#222222', bgColor: '#ffffff',
        moduleScale: 1, useGradient: true, gradientColor: '#555555',
    };
    const qr = createMatrix('gradient');
    const linear = buildSvg(qr, { ...options, gradientType: 'linear' });
    assert.equal(linear.match(/<linearGradient[^>]+>/)?.[0],
        '<linearGradient id="qrGradient" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="512" y2="512">');
    const radial = buildSvg(qr, { ...options, gradientType: 'radial' });
    assert.equal(radial.match(/<radialGradient[^>]+>/)?.[0],
        '<radialGradient id="qrGradient" gradientUnits="userSpaceOnUse" cx="256" cy="256" r="332.8">');
    const firstStop = radial.match(/<stop offset="([^"]+)" stop-color="#555555"/);
    assert.ok(firstStop);
    assert.ok(Math.abs(Number(firstStop[1]) * 332.8 - 51.2) < 0.001);
    assert.ok(/<rect [^>]+fill="url\(#qrGradient\)"/.test(radial));
});

test('SVG exports escape badge text and replace invalid XML characters', () => {
    const buildSvg = loadSvgBuilder();
    const svg = buildSvg(createMatrix('badge'), {
        outputSize: 512, quietZone: 4, fgColor: '#111827', bgColor: '#ffffff',
        moduleScale: 1, useBadge: true, badgeText: `A<&"'\u0001\ufffe\ud800🙂`, logoSize: 0.18,
    });
    const text = svg.match(/<text [^>]+>([^<]*)<\/text>/)?.[1];
    assert.equal(text, 'A&lt;&amp;&quot;&apos;\ufffd\ufffd\ufffd🙂');
});

test('SVG fits portrait and landscape logos and sizes the matte to the fitted logo', () => {
    const buildSvg = loadSvgBuilder();
    const qr = createMatrix('logo');
    const src = 'data:image/png;base64,QQ==';
    const options = {
        outputSize: 400, quietZone: 4, fgColor: '#111827', bgColor: '#ffffff',
        moduleScale: 1, useBadge: true, badgeText: 'QR', logoSize: 0.25,
    };
    for (const [naturalWidth, naturalHeight, image, matte] of [
        [32, 256, 'x="193.75" y="150" width="12.5" height="100"', 'x="185.75" y="142" width="28.5" height="116"'],
        [256, 32, 'x="150" y="193.75" width="100" height="12.5"', 'x="142" y="185.75" width="116" height="28.5"'],
    ]) {
        const svg = buildSvg(qr, { ...options, logo: { src, naturalWidth, naturalHeight } });
        assert.ok(svg.includes(`<image href="${src}" ${image}`));
        assert.ok(svg.includes(`<rect ${matte} rx="14" ry="14" fill="#ffffff"/>`));
        assert.ok(!svg.includes('<text '));
    }
});

test('canvas export rejects empty blobs and unexpected media types', async () => {
    const sandbox = vm.createContext({});
    vm.runInContext(section('function canvasToBlob(', 'function buildExportBlob('), sandbox);
    const png = new Blob(['image'], { type: 'image/png' });
    const exportBlob = blob => sandbox.canvasToBlob({ toBlob: callback => callback(blob) }, 'image/png');
    assert.equal(await exportBlob(png), png);
    for (const invalid of [null, new Blob([], { type: 'image/png' }), new Blob(['image'], { type: 'image/jpeg' })]) {
        await assert.rejects(exportBlob(invalid), /Canvas export failed/);
    }
});

function loadDownloadBlob(t, click = () => {}) {
    const anchors = [];
    const attached = new Set();
    const timers = [];
    const document = {
        createElement() {
            const link = { click, remove: () => attached.delete(link) };
            anchors.push(link);
            return link;
        },
        body: { appendChild: link => attached.add(link) },
    };
    t.after(() => anchors.forEach(link => URL.revokeObjectURL(link.href)));
    const sandbox = vm.createContext({
        document, URL,
        setTimeout: (callback, delay) => timers.push({ callback, delay }),
    });
    vm.runInContext(section('function downloadBlob(', '// --- Scan Check'), sandbox);
    return { downloadBlob: sandbox.downloadBlob, anchors, attached, document, timers };
}

test('download passes an attached link with readable blob data and releases it after a delay', async t => {
    let downloadUrl;
    const { downloadBlob, attached, timers } = loadDownloadBlob(t, function () {
        assert.ok(attached.has(this));
        assert.equal(this.download, 'qrcode.svg');
        downloadUrl = this.href;
    });
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"/>';
    downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), 'qrcode.svg');
    assert.equal(attached.size, 0);
    const blob = resolveObjectURL(downloadUrl);
    assert.equal(blob.type, 'image/svg+xml');
    assert.equal(await blob.text(), svg);
    assert.ok(timers[0].delay > 0);
    timers[0].callback();
    assert.equal(resolveObjectURL(downloadUrl), undefined);
});

for (const step of ['attachment', 'activation']) {
    test(`download cleans up after failed link ${step}`, t => {
        const error = new DOMException('Download link failed', 'InvalidStateError');
        const fail = () => { throw error; };
        const click = step === 'activation' ? fail : undefined;
        const { downloadBlob, anchors, attached, document, timers } = loadDownloadBlob(t, click);
        if (step === 'attachment') document.body.appendChild = fail;

        assert.throws(() => downloadBlob(new Blob(['export']), 'qrcode.svg'), cause => cause === error);
        assert.equal(attached.size, 0);
        assert.equal(timers.length, 1);
        const url = anchors[0].href;
        assert.ok(resolveObjectURL(url));
        timers[0].callback();
        assert.equal(resolveObjectURL(url), undefined);
    });
}

test('cleanup of one download leaves the next download URL usable', async t => {
    const { downloadBlob, anchors, timers } = loadDownloadBlob(t);
    downloadBlob(new Blob(['first']), 'qrcode.svg');
    downloadBlob(new Blob(['second']), 'qrcode.svg');

    const [firstUrl, secondUrl] = anchors.map(link => link.href);
    timers[0].callback();
    assert.equal(resolveObjectURL(firstUrl), undefined);
    assert.equal(await resolveObjectURL(secondUrl).text(), 'second');
    timers[1].callback();
    assert.equal(resolveObjectURL(secondUrl), undefined);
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

function loadSavedSettings(saved) {
    const select = (value, ...allowed) => ({ value, options: [value, ...allowed].map(value => ({ value })) });
    const sandbox = vm.createContext({
        SETTINGS_KEY: 'test', suppressPersist: false, currentPreset: 'orchid', selectedFormat: 'png',
        STYLE_PRESETS: { klassik: {}, orchid: {} },
        setColorMode: mode => { sandbox.colorMode = mode; },
        fgColor: { value: '#6c5ce7' }, bgColor: { value: '#ffffff' }, gradientColor: { value: '#9a8cff' },
        moduleScale: { value: '92' }, useBadge: { checked: true },
        gradientType: select('linear', 'radial'), qrStyle: select('rounded', 'square'),
        finderStyle: select('rounded', 'square'), eccLevel: select('auto', 'H'),
        quietZone: select('4', '2', '6'), pixelSize: select('512', '256', '1024', '2048'),
        localStorage: { getItem: () => JSON.stringify(saved) },
    });
    vm.runInContext(serializers + section('function restoreSettings(', '// --- Format / Export ---'), sandbox);
    sandbox.restoreSettings();
    return sandbox;
}

test('invalid saved render selections keep defaults and valid legacy values restore', () => {
    const sandbox = loadSavedSettings({
        quietZone: 6, pixelSize: '9999', finderStyle: 'square', qrStyle: ['square'], gradientType: 'unknown',
    });
    assert.equal(sandbox.pixelSize.value, '512');
    assert.equal(sandbox.quietZone.value, '6');
    assert.equal(sandbox.finderStyle.value, 'square');
    assert.equal(sandbox.qrStyle.value, 'rounded');
    assert.equal(sandbox.gradientType.value, 'linear');
});

test('saved short hex colors are expanded before assignment to color inputs', () => {
    const sandbox = loadSavedSettings({ fg: ' #aBc ', bg: '#DDEEFF', gradient: '#e57' });
    assert.equal(sandbox.fgColor.value, '#aabbcc');
    assert.equal(sandbox.bgColor.value, '#ddeeff');
    assert.equal(sandbox.gradientColor.value, '#ee5577');
});

test('malformed saved module fill cannot interrupt restoration or override the default', () => {
    for (const moduleScale of [{ toString: null }, [65], '80px']) {
        const sandbox = loadSavedSettings({ moduleScale, useBadge: false, colorMode: 'solid', format: 'svg' });
        assert.equal(sandbox.moduleScale.value, '92');
        assert.equal(sandbox.useBadge.checked, false);
        assert.equal(sandbox.colorMode, 'solid');
        assert.equal(sandbox.selectedFormat, 'svg');
        assert.equal(sandbox.suppressPersist, false);
    }
    assert.equal(loadSavedSettings({ moduleScale: 65 }).moduleScale.value, '65');
    assert.equal(loadSavedSettings({ moduleScale: '100' }).moduleScale.value, '100');
});

function loadExportActions(overrides = {}) {
    const clicks = {};
    const history = [], downloads = [];
    const errors = [], statuses = [];
    const sandbox = vm.createContext({
        Blob, File,
        downloadBtn: { disabled: false, addEventListener: (_, listener) => { clicks.download = listener; } },
        shareBtn: { disabled: false, addEventListener: (_, listener) => { clicks.share = listener; } },
        exportPreview: { canvas: {}, qr: {}, options: {}, type: 'WLAN', payload: 'Café 🙂' },
        sharePending: false,
        selectedFormat: 'png',
        getTimestampSuffix: () => 'timestamp',
        downloadBlob: (blob, filename) => downloads.push({ blob, filename }),
        getHistory: () => history.slice(),
        saveHistory: items => history.splice(0, history.length, ...items),
        renderHistory() {},
        showError: message => errors.push(message),
        setStatus: (...status) => statuses.push(status),
        ...overrides,
    });
    vm.runInContext(
        section('function canvasToBlob(', 'function downloadBlob(') +
        section('function recordExport(', '// --- Reset + Undo ---') +
        section("downloadBtn.addEventListener('click'", '// --- Init ---'), sandbox,
    );
    return { sandbox, clicks, history, downloads, errors, statuses };
}

test('PNG download keeps the format and history type of its starting preview', async () => {
    let finishEncoding;
    const { sandbox, clicks, history, downloads, errors } = loadExportActions();
    sandbox.exportPreview.canvas.toBlob = (callback, mime) => {
        assert.equal(mime, 'image/png');
        finishEncoding = callback;
    };
    const pending = clicks.download();
    sandbox.exportPreview = { canvas: {}, type: 'Text' };
    sandbox.selectedFormat = 'svg';
    const blob = new Blob(['image'], { type: 'image/png' });
    finishEncoding(blob);
    await pending;
    assert.deepEqual(errors, []);
    assert.deepEqual(downloads, [{ blob, filename: 'qrcode-timestamp.png' }]);
    assert.equal(history.length, 1);
    assert.equal(history[0].format, 'png');
    assert.equal(history[0].type, 'WLAN');
});

test('download reports failures only for the current preview', async () => {
    const { sandbox, clicks, errors, downloads, history } = loadExportActions();
    let finishEncoding;
    sandbox.exportPreview.canvas.toBlob = callback => { finishEncoding = callback; };
    const stale = clicks.download();
    sandbox.exportPreview = { canvas: { toBlob: callback => callback(null) } };
    finishEncoding(null);
    await stale;
    assert.deepEqual(errors, []);

    await clicks.download();
    assert.match(errors[0], /Fehler beim Download/);
    assert.equal(downloads.length, 0);
    assert.equal(history.length, 0);
});

test('clipboard-only browsers can share text without encoding a PNG', async () => {
    const copied = [];
    const { sandbox, clicks, errors, statuses } = loadExportActions({
        navigator: { clipboard: { writeText: value => copied.push(value) } },
    });
    let encodes = 0;
    sandbox.exportPreview.canvas.toBlob = callback => {
        encodes++;
        callback(null);
    };
    await clicks.share();
    assert.deepEqual(copied, ['Café 🙂']);
    assert.equal(encodes, 0);
    assert.equal(statuses[0][1], 'Inhalt kopiert');
    assert.deepEqual(errors, []);
});

test('native sharing uses the preview PNG and falls back when file sharing is declined', async () => {
    const copied = [], shared = [];
    let supportsFiles = true;
    const { sandbox, clicks, errors } = loadExportActions({
        navigator: {
            canShare: () => supportsFiles,
            share: content => shared.push(content),
            clipboard: { writeText: value => copied.push(value) },
        },
    });
    const blob = new Blob(['image'], { type: 'image/png' });
    sandbox.exportPreview.canvas.toBlob = callback => callback(blob);
    await clicks.share();
    const [file] = shared[0].files;
    assert.equal(file.name, 'qrcode-timestamp.png');
    assert.equal(file.type, 'image/png');
    assert.equal(await file.text(), 'image');
    assert.deepEqual(copied, []);

    supportsFiles = false;
    await clicks.share();
    assert.equal(shared.length, 1);
    assert.deepEqual(copied, ['Café 🙂']);
    assert.deepEqual(errors, []);
});

test('completed clipboard work cannot set feedback on a newer preview', async () => {
    let finish;
    const navigator = {
        clipboard: {
            writeText: () => new Promise((resolve, reject) => { finish = { resolve, reject }; }),
        },
    };
    const { sandbox, clicks, errors, statuses } = loadExportActions({ navigator });
    for (const error of [null, new Error('clipboard unavailable')]) {
        const copying = clicks.share();
        sandbox.exportPreview = { payload: 'Neuer Inhalt' };
        if (error) finish.reject(error);
        else finish.resolve();
        await copying;
    }
    assert.deepEqual(statuses, []);
    assert.deepEqual(errors, []);

    const current = clicks.share();
    finish.reject(new Error('clipboard unavailable'));
    await current;
    assert.match(errors[0], /Teilen ist in diesem Browser nicht verfuegbar/);
});

test('share: repeat clicks start only one encoding and one native dialog', async () => {
    let openDialog, closeDialog, finishEncoding;
    const dialogOpened = new Promise(resolve => { openDialog = resolve; });
    const dialogClosed = new Promise(resolve => { closeDialog = resolve; });
    const shared = [];
    const { sandbox, clicks, errors } = loadExportActions({ navigator: {
        canShare: () => true,
        share: ({ files }) => {
            shared.push(files[0]);
            openDialog();
            return dialogClosed;
        },
    } });
    const blob = new Blob(['image'], { type: 'image/png' });
    let encodes = 0;
    sandbox.exportPreview.canvas.toBlob = callback => {
        if (++encodes === 1) finishEncoding = callback;
        else callback(blob);
    };

    const first = clicks.share();
    const duringEncoding = clicks.share();
    finishEncoding(blob);
    await dialogOpened;
    const duringDialog = clicks.share();
    closeDialog();
    await Promise.all([first, duringEncoding, duringDialog]);

    assert.equal(encodes, 1);
    assert.equal(shared.length, 1);
    assert.equal(shared[0].type, 'image/png');
    assert.equal(sandbox.shareBtn.disabled, false);
    assert.deepEqual(errors, []);
});

function loadAppActions(navigator) {
    function element() {
        const listeners = new Map();
        return {
            value: '', dataset: {}, checked: false, textContent: '',
            classList: { add() {}, remove() {}, toggle() {} },
            addEventListener: (event, listener) => listeners.set(event, listener),
            click: () => listeners.get('click')(),
            appendChild() {}, setAttribute() {}, scrollIntoView() {},
        };
    }

    const fields = new Map();
    const field = id => {
        if (!fields.has(id)) fields.set(id, element());
        return fields.get(id);
    };
    const tabs = ['link', 'text', 'wifi', 'email', 'sms', 'vcard', 'more', 'paypal'].map(name => {
        const tab = element();
        tab.dataset.tab = name;
        return tab;
    });
    const canvasContext = {
        clearRect() {}, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {},
        quadraticCurveTo() {}, closePath() {}, fill() {}, save() {}, restore() {},
        fillText() {}, drawImage() {}, createLinearGradient: () => ({ addColorStop() {} }),
    };
    const timers = new Map();
    let timerId = 0;
    const sandbox = vm.createContext({
        TextEncoder, AbortController, Blob, navigator,
        document: {
            getElementById: field,
            querySelector: selector => tabs.find(tab => selector === `.tab[data-tab="${tab.dataset.tab}"]`) ?? null,
            querySelectorAll: selector => selector === '.tab' ? tabs : [],
            createElement: () => ({ ...element(), getContext: () => canvasContext }),
            addEventListener() {},
        },
        window: {
            setTimeout: fn => { timers.set(++timerId, fn); return timerId; },
            clearTimeout: id => timers.delete(id),
        },
        localStorage: { setItem() {} },
        FileReader: class {
            async readAsArrayBuffer(file) {
                this.result = await file.arrayBuffer();
                this.onload();
                this.onloadend();
            }
        },
    });
    const evaluate = code => vm.runInContext(code, sandbox);
    evaluate(lib + '\n' + section('// DOM Elements', '// --- Init ---'));
    sandbox.initTabs();
    field('resetBtn').click();

    return {
        field, sandbox, evaluate,
        select: name => tabs.find(tab => tab.dataset.tab === name).click(),
        render() {
            const id = evaluate('renderTimer');
            const draw = timers.get(id);
            assert.equal(typeof draw, 'function');
            timers.delete(id);
            draw();
            return evaluate('exportPreview');
        },
    };
}

function loadClipboardActions(writeText) {
    const app = loadAppActions({ clipboard: { writeText } });
    app.field('qrText').value = 'https://example.test/';
    app.render();
    return app;
}

test('share: a new preview stays disabled for sharing while a clipboard write is pending', async () => {
    let finishCopy;
    const clipboardWrite = new Promise(resolve => { finishCopy = resolve; });
    const copied = [];
    const app = loadClipboardActions(value => {
        copied.push(value);
        return clipboardWrite;
    });
    const share = app.field('shareBtn');
    const first = share.click();
    app.select('text');
    app.field('plainText').value = 'Café 🙂';
    app.render();

    const disabledWhileBusy = share.disabled;
    assert.equal(app.field('downloadBtn').disabled, false);
    const duplicate = share.click();
    finishCopy();
    await Promise.all([first, duplicate]);

    assert.deepEqual(copied, ['https://example.test/']);
    assert.equal(disabledWhileBusy, true);
    assert.equal(share.disabled, false);
    await share.click();
    assert.deepEqual(copied, ['https://example.test/', 'Café 🙂']);
});

test('share: a failed clipboard write releases the current preview for retry', async () => {
    let failCopy;
    const clipboardWrite = new Promise((_, reject) => { failCopy = reject; });
    let attempts = 0;
    const app = loadClipboardActions(() => { if (++attempts === 1) return clipboardWrite; });
    const share = app.field('shareBtn');
    const pending = share.click();
    const disabledWhileBusy = share.disabled;
    failCopy(new Error('clipboard unavailable'));
    await pending;

    assert.equal(disabledWhileBusy, true);
    assert.match(app.field('errorMessage').textContent, /Teilen ist in diesem Browser nicht verfuegbar/);
    assert.equal(share.disabled, false);
    await share.click();
    assert.equal(attempts, 2);
    assert.equal(app.field('statusText').textContent, 'Inhalt kopiert');
});

test('share: completion after reset leaves the empty preview disabled', async () => {
    let finishCopy;
    const clipboardWrite = new Promise(resolve => { finishCopy = resolve; });
    const app = loadClipboardActions(() => clipboardWrite);
    const share = app.field('shareBtn');
    const pending = share.click();
    app.field('resetBtn').click();
    assert.equal(app.render(), null);
    finishCopy();
    await pending;

    assert.equal(share.disabled, true);
    assert.equal(app.field('downloadBtn').disabled, true);
    assert.equal(app.field('statusText').textContent, 'Warte auf Inhalt');
});

test('free text and custom QR exports preserve whitespace while links are still trimmed', () => {
    const app = loadAppActions();
    for (const [tab, id, value, expected] of [
        ['text', 'plainText', '  Café · 日本 · 🙂\n  ', '  Café · 日本 · 🙂\n  '],
        ['more', 'customPayload', '\n  indented\n', '\n  indented\n'],
        ['text', 'plainText', ' \t\n', ' \t\n'],
        ['link', 'qrText', '  https://example.com  ', 'https://example.com'],
    ]) {
        app.field(id).value = value;
        app.select(tab);
        assert.equal(app.render()?.payload, expected, tab);
    }
    app.field('qrText').value = '  ';
    app.select('link');
    assert.equal(app.render(), null);
    app.field('plainText').value = '';
    app.select('text');
    assert.equal(app.render(), null);
});

test('Wi-Fi measures the raw SSID in bytes before escaping and disables export beyond 32', () => {
    const app = loadAppActions();
    const ssid = app.field('wifiSsid');
    app.field('wifiSecurity').value = 'nopass';
    ssid.value = 'é;🙂'.repeat(4) + '🙂';
    app.select('wifi');
    assert.equal(app.render().payload, 'WIFI:T:nopass;S:' + 'é\\;🙂'.repeat(4) + '🙂;H:false;;');
    assert.equal(app.field('downloadBtn').disabled, false);

    ssid.value += 'x';
    app.select('wifi');
    assert.equal(app.render(), null);
    assert.match(app.field('statusSubtext').textContent, /32 UTF-8-Bytes/);
    assert.equal(app.field('downloadBtn').disabled, true);
    assert.equal(app.field('shareBtn').disabled, true);
});

test('WPA passphrase at 63 UTF-8 bytes can be exported after escaping', () => {
    const app = loadAppActions();
    const prefix = 'é'.repeat(30);
    app.field('wifiSsid').value = 'Guest';
    app.field('wifiPassword').value = `${prefix};:x`;
    app.select('wifi');

    assert.equal(app.render().payload, `WIFI:T:WPA;S:Guest;P:${prefix}\\;\\:x;H:false;;`);
    assert.equal(app.field('downloadBtn').disabled, false);
});

test('WPA passphrase at 64 UTF-8 bytes blocks export and clears a previous QR', () => {
    const app = loadAppActions();
    const password = app.field('wifiPassword');
    app.field('wifiSsid').value = 'Guest';
    password.value = 'é'.repeat(31) + 'x';
    app.select('wifi');
    assert.ok(app.render());

    password.value += 'x';
    app.sandbox.scheduleRender();
    assert.equal(app.render(), null);
    assert.match(app.field('statusSubtext').textContent, /63 UTF-8-Bytes/);
    assert.equal(app.field('downloadBtn').disabled, true);
    assert.equal(app.field('shareBtn').disabled, true);
});

test('WPA passphrase above the ASCII field limit blocks export', () => {
    const app = loadAppActions();
    app.field('wifiSsid').value = 'Guest';
    app.field('wifiPassword').value = 'x'.repeat(64);
    app.select('wifi');

    assert.equal(app.render(), null);
    assert.match(app.field('statusSubtext').textContent, /63 UTF-8-Bytes/);
    assert.equal(app.field('downloadBtn').disabled, true);
});

test('switching to open Wi-Fi recovers export with an oversized password still in the field', () => {
    const app = loadAppActions();
    app.field('wifiSsid').value = 'Guest';
    app.field('wifiPassword').value = '界'.repeat(22);
    app.select('wifi');
    assert.equal(app.render(), null);

    app.field('wifiSecurity').value = 'nopass';
    app.sandbox.scheduleRender();
    assert.equal(app.render().payload, 'WIFI:T:nopass;S:Guest;H:false;;');
    assert.equal(app.field('downloadBtn').disabled, false);
});

test('email QR preserves message whitespace and encodes line breaks as CRLF', () => {
    const app = loadAppActions();
    app.field('emailTo').value = 'name@example.com';
    app.field('emailSubject').value = 'Café & Tee';
    app.field('emailBody').value = '  Erste Zeile 🙂\nZweite &?\rDritte\r\n  ';
    app.select('email');
    const url = new URL(app.render().payload);
    assert.equal(url.searchParams.get('subject'), 'Café & Tee');
    assert.equal(url.searchParams.get('body'), '  Erste Zeile 🙂\r\nZweite &?\r\nDritte\r\n  ');
    assert.match(url.search, /%0D%0A/);
});

test('SMS QR preserves the original message whitespace and emoji', () => {
    const app = loadAppActions();
    app.field('smsPhone').value = '+43 660 0000000';
    app.field('smsMessage').value = '  Café: 🙂\n ';
    app.select('sms');
    assert.equal(app.render().payload, 'SMSTO:+436600000000:  Café: 🙂\n ');
});

test('a center badge at low ECC warns, while higher ECC and no branding can pass', () => {
    const app = loadAppActions();
    app.field('qrText').value = 'hello';
    app.field('eccLevel').value = 'L';
    app.field('pixelSize').value = '256';
    app.select('link');
    assert.ok(app.render());
    assert.match(app.field('statusSubtext').textContent, /Badge verdeckt viel Flaeche/);
    assert.equal(app.field('statusCard').dataset.state, 'warn');

    app.field('eccLevel').value = 'H';
    app.select('link');
    assert.ok(app.render());
    assert.equal(app.field('statusCard').dataset.state, 'ok');

    app.field('eccLevel').value = 'L';
    app.field('useBadge').checked = false;
    app.select('link');
    assert.ok(app.render());
    assert.equal(app.field('statusCard').dataset.state, 'ok');
});

test('logo coverage includes the matte and uses the fitted image dimensions', () => {
    const app = loadAppActions();
    app.field('qrText').value = 'hello';
    app.field('eccLevel').value = 'M';
    app.field('logoEnabled').checked = true;
    app.field('logoSize').value = '30';
    app.field('useBadge').checked = false;
    app.evaluate('uploadedLogo = { naturalWidth: 32, naturalHeight: 32 }');
    app.select('link');
    assert.ok(app.render());
    assert.match(app.field('statusSubtext').textContent, /Logo verdeckt viel Flaeche/);

    app.evaluate('uploadedLogo = { naturalWidth: 32, naturalHeight: 128 }');
    app.select('link');
    assert.ok(app.render());
    assert.equal(app.field('statusCard').dataset.state, 'ok');
});

test('pasted PayPal.me URLs keep the intended profile and the separately entered amount', () => {
    const app = loadAppActions();
    const profile = app.field('paypalHandle');
    const amount = app.field('paypalAmount');
    app.select('paypal');
    profile.value = 'https://www.paypal.me/ExampleUser?source=copy#note';
    amount.value = '12,50';
    const preview = app.render();
    assert.ok(preview, 'a copied PayPal.me URL must be exportable');
    const target = new URL(preview.payload);
    assert.equal(target.origin, 'https://paypal.me');
    assert.equal(target.pathname, '/ExampleUser/12.50');
    assert.equal(target.search + target.hash, '');
    profile.value = '@ExampleUser';
    amount.value = '';
    app.sandbox.scheduleRender();
    assert.equal(app.render().payload, 'https://paypal.me/ExampleUser');
});

test('invalid PayPal.me recipient and amount segments cannot be exported', () => {
    const app = loadAppActions();
    for (const [profile, amount] of [['..', '12.50'], ['ExampleUser', '..'], ['https://example.com/name', '']]) {
        app.field('paypalHandle').value = profile;
        app.field('paypalAmount').value = amount;
        app.select('paypal');
        assert.equal(app.render(), null, `${profile} / ${amount}`);
        assert.equal(app.field('downloadBtn').disabled, true);
    }
});

test('reset and undo restore the custom badge and the suggestion for the restored input', () => {
    const app = loadAppActions();
    const input = app.field('qrText');
    const badge = app.field('badgeText');
    const suggestion = app.field('typeSuggestion');
    input.value = 'mailto:name@example.com?subject=Caf%C3%A9';
    badge.value = 'EIGEN';
    app.sandbox.updateTypeSuggestion();
    assert.equal(suggestion.hidden, false);

    app.field('resetBtn').click();
    assert.equal(suggestion.hidden, true);
    assert.equal(app.evaluate('suggestionTarget'), null);
    assert.equal(app.render(), null);
    app.field('undoResetBtn').click();
    const preview = app.render();
    assert.equal(preview.payload, 'mailto:name@example.com?subject=Caf%C3%A9');
    assert.equal(preview.options.badgeText, 'EIGEN');
    assert.equal(suggestion.hidden, false);
    app.field('typeSuggestionBtn').click();
    assert.equal(app.render().payload, preview.payload);
    assert.equal(app.field('customPayload').value, preview.payload);
});

test('a rejected logo stays visible as an error after the fallback QR renders', async () => {
    const app = loadAppActions();
    app.field('qrText').value = 'https://example.com';
    app.field('logoEnabled').checked = true;
    app.select('link');
    assert.ok(app.render());
    await app.sandbox.changeLogo(new File(['not a PNG'], 'invalid.png', { type: 'image/png' }));
    assert.equal(app.field('downloadBtn').disabled, true);
    const preview = app.render();
    assert.equal(preview.options.logo, null);
    assert.equal(app.field('downloadBtn').disabled, false);
    assert.equal(app.field('errorMessage').hidden, false);
    assert.match(app.field('errorMessage').textContent, /Bildkopf/);
    await app.sandbox.changeLogo();
    assert.ok(app.render());
    assert.equal(app.field('errorMessage').hidden, true);
});

test('a short QR with only a logo uses extra codewords while an unbranded QR stays compact', () => {
    const app = loadAppActions();
    app.field('qrText').value = 'yes';
    app.field('useBadge').checked = false;
    app.field('logoEnabled').checked = true;
    app.field('logoSize').value = '30';
    app.evaluate('uploadedLogo = { naturalWidth: 32, naturalHeight: 32 }');
    app.select('link');
    const withLogo = app.render();
    assert.equal(withLogo.payload, 'yes');
    assert.equal(withLogo.qr.getModuleCount(), 37);
    app.field('logoEnabled').checked = false;
    app.sandbox.scheduleRender();
    assert.equal(app.render().qr.getModuleCount(), 21);
});

test('Wi-Fi rejects line breaks or NUL bytes and falls back to WPA on invalid security mode', () => {
    const sandbox = vm.createContext({
        qrTextEncoder: new TextEncoder(),
        wifiSsid: { value: 'Buero\nGast' }, wifiPassword: { value: 'geheim' },
        wifiHidden: { checked: false }, wifiSecurity: { value: 'WPA;P:injected' },
    });
    vm.runInContext(serializers + section('function getWifiInput(', 'function getEmailInput('), sandbox);
    assert.equal(sandbox.getWifiInput().payload, null);
    assert.match(sandbox.getWifiInput().hint, /Zeilenumbrueche/);

    sandbox.wifiSsid.value = 'Buero';
    sandbox.wifiPassword.value = 'pass\r\nword';
    assert.equal(sandbox.getWifiInput().payload, null);
    assert.match(sandbox.getWifiInput().hint, /Zeilenumbrueche/);

    sandbox.wifiPassword.value = 'pass\u0000word';
    assert.equal(sandbox.getWifiInput().payload, null);

    sandbox.wifiPassword.value = 'geheim;1';
    assert.equal(sandbox.getWifiInput().payload, 'WIFI:T:WPA;S:Buero;P:geheim\\;1;H:false;;');

    sandbox.wifiSecurity.value = 'nopass';
    sandbox.wifiPassword.value = 'ignored\nsecret';
    assert.equal(sandbox.getWifiInput().payload, 'WIFI:T:nopass;S:Buero;H:false;;');
});

test('Wi-Fi blocks control characters in credentials before export', () => {
    const app = loadAppActions();
    const ssid = app.field('wifiSsid');
    const password = app.field('wifiPassword');
    ssid.value = 'Café; West';
    password.value = ' pass:word ';
    app.select('wifi');
    assert.equal(app.render().payload, 'WIFI:T:WPA;S:Café\\; West;P: pass\\:word ;H:false;;');

    for (const field of [ssid, password]) {
        const valid = field.value;
        for (const control of ['\t', '\x1b', '\x7f', '\u0085', '\u2028', '\u2029']) {
            field.value = `West${control}East`;
            app.sandbox.scheduleRender();
            assert.equal(app.render(), null, `Rejected U+${control.codePointAt(0).toString(16)}`);
            assert.match(app.field('statusSubtext').textContent, /Steuerzeichen/);
            assert.equal(app.field('downloadBtn').disabled, true);
            assert.equal(app.field('shareBtn').disabled, true);
        }
        field.value = valid;
    }
    password.value = 'ignored\tpassword';
    app.field('wifiSecurity').value = 'nopass';
    app.sandbox.scheduleRender();
    assert.equal(app.render().payload, 'WIFI:T:nopass;S:Café\\; West;H:false;;');
});

test('phone-only vCard populates a non-empty FN and rejects NUL and lone surrogates', () => {
    const field = value => ({ value });
    const sandbox = vm.createContext({
        vcardFirst: field(''), vcardLast: field(''), vcardOrg: field(''),
        vcardPhone: field('+43 1 55501'), vcardEmail: field(''), vcardUrl: field(''),
    });
    vm.runInContext(serializers + section('function getVCardInput(', 'function getPaypalInput('), sandbox);
    assert.equal(sandbox.getVCardInput().payload, [
        'BEGIN:VCARD',
        'VERSION:3.0',
        'N:;;;;',
        'FN:+43 1 55501',
        'TEL:+43 1 55501',
        'END:VCARD',
        '',
    ].join('\r\n'));
    for (const bad of ['+43 1 555\u000001', '+43 1 55501\ud800', '+43 1 555\u000001\ud800']) {
        sandbox.vcardPhone.value = bad;
        const result = sandbox.getVCardInput();
        assert.equal(result.payload, null, JSON.stringify(bad));
        assert.match(result.hint, /Telefonnummer/);
    }
});

test('vCard selects required fields and FN after sanitizing text', () => {
    const app = loadAppActions();
    app.field('vcardFirst').value = '\u0000 \x1b';
    app.field('vcardOrg').value = '\u0000';
    app.select('vcard');
    assert.equal(app.render(), null);
    assert.equal(app.field('downloadBtn').disabled, true);

    app.field('vcardEmail').value = 'ada@example.com';
    app.sandbox.scheduleRender();
    assert.deepEqual(app.render().payload.split('\r\n'), [
        'BEGIN:VCARD', 'VERSION:3.0', 'N:;;;;', 'FN:ada@example.com',
        'EMAIL:ada@example.com', 'END:VCARD', '',
    ]);

    app.field('vcardFirst').value = 'Ad\x00a';
    app.field('vcardLast').value = 'Löwe, Jr.;';
    app.field('vcardOrg').value = 'Lab\\East\r\nWest\u2028Nord';
    app.sandbox.scheduleRender();
    assert.deepEqual(app.render().payload.split('\r\n').slice(2, 5), [
        'N:Löwe\\, Jr.\\;;Ada;;;', 'FN:Ada Löwe\\, Jr.\\;', 'ORG:Lab\\\\East\\nWest\\nNord',
    ]);
});

test('vCard preserves URI delimiters and rejects raw line breaks in the URL', () => {
    const app = loadAppActions();
    app.field('vcardFirst').value = 'Ada';
    const url = app.field('vcardUrl');
    url.value = 'https://example.com/a;b,c?tag=x%2Cy&a=b;c#part';
    app.select('vcard');
    assert.deepEqual(app.render().payload.split('\r\n'), [
        'BEGIN:VCARD', 'VERSION:3.0', 'N:;Ada;;;', 'FN:Ada',
        'URL:https://example.com/a;b,c?tag=x%2Cy&a=b;c#part', 'END:VCARD', '',
    ]);

    for (const invalid of ['a\r\nNOTE:split', 'a\u2028NOTE:split', 'a\nb', 'a b', 'a\\b']) {
        url.value = 'https://example.com/' + invalid;
        app.sandbox.scheduleRender();
        assert.equal(app.render(), null, JSON.stringify(invalid));
        assert.match(app.field('statusSubtext').textContent, /vCard-URL/);
        assert.equal(app.field('downloadBtn').disabled, true);
    }
});

test('SVG builder normalizes malformed colors and clamps invalid sizes without emitting NaN', () => {
    const buildSvg = loadSvgBuilder();
    const qr = createMatrix('svg-hardening');
    const svg = buildSvg(qr, {
        outputSize: -50,
        quietZone: Number.NaN,
        moduleScale: 0,
        logoSize: 5,
        fgColor: 'red" onclick="alert(1)',
        bgColor: '#ABC',
        useGradient: true,
        gradientColor: '#zzzzzz',
        gradientType: 'radial',
        useBadge: true,
        badgeText: 'OK',
    });
    assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"'));
    assert.ok(svg.endsWith('</svg>'));
    assert.ok(!/\bNaN\b|\bInfinity\b|onclick/i.test(svg));
    assert.ok(svg.includes('fill="#aabbcc"'));
    assert.ok(svg.includes('stop-color="#111827"'));

    const fallbackSize = buildSvg(qr, {
        outputSize: Number.NaN, quietZone: -3, moduleScale: Number.NaN,
        fgColor: '#0f0', bgColor: 'invalid',
    });
    assert.ok(fallbackSize.includes('width="512" height="512" viewBox="0 0 512 512"'));
    assert.ok(fallbackSize.includes('fill="#ffffff"'));
    assert.ok(fallbackSize.includes('fill="#00ff00"'));
});

test('EPS builder and hexToRgb fall back safely on invalid colors and out-of-range sizes', () => {
    const sandbox = vm.createContext({});
    vm.runInContext(
        serializers + section('function isFinderZone(', 'function drawModule(') +
        section('function trimNumber(', 'function svgRect(') +
        section('function hexToRgb(', 'function buildPdfBlob('), sandbox,
    );
    assert.deepEqual({ ...sandbox.hexToRgb('not-a-hex', '#ffffff') }, { r: 1, g: 1, b: 1 });
    assert.deepEqual({ ...sandbox.hexToRgb('#0f0') }, { r: 0, g: 1, b: 0 });
    const eps = sandbox.buildEps(createMatrix('eps-hardening'), {
        outputSize: Number.NaN, quietZone: -2, moduleScale: 99,
        fgColor: 'bad', bgColor: '#ggg', transparentBackground: false,
    });
    assert.ok(eps.includes('%%BoundingBox: 0 0 512 512'));
    assert.ok(eps.includes('1.0000 1.0000 1.0000 setrgbcolor'));
    assert.ok(!/NaN|Infinity/.test(eps));
});

test('SVG and EPS exports use default geometry for blank or non-numeric sizes', async () => {
    const { sandbox } = loadAppActions();
    const qr = createMatrix('geometry');
    const options = { fgColor: '#123456', bgColor: '#ffffff', qrStyle: 'square', finderStyle: 'square' };
    const defaults = { outputSize: 512, quietZone: 4, moduleScale: 0.92 };
    const malformed = { outputSize: null, quietZone: '  ', moduleScale: [1] };
    const exportBlob = (format, sizes) => sandbox.buildExportBlob({ qr, options: { ...options, ...sizes } }, format);

    const svgBlob = exportBlob('svg', malformed);
    assert.equal(svgBlob.type, 'image/svg+xml;charset=utf-8');
    const svg = await svgBlob.text();
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="512" height="512" viewBox="0 0 512 512"/);
    assert.ok(svg.includes('<rect x="70.621" y="70.621" width="123.586" height="123.586" fill="#123456"/>'));
    assert.ok(svg.endsWith('</svg>'));
    assert.equal(svg, await exportBlob('svg', defaults).text());

    const eps = await exportBlob('eps', malformed).text();
    assert.match(eps, /^%%BoundingBox: 0 0 512 512$/m);
    assert.equal(eps, await exportBlob('eps', defaults).text());

    const compact = await exportBlob('svg', { outputSize: '256', quietZone: 0, moduleScale: 1 }).text();
    assert.ok(compact.includes('width="256" height="256" viewBox="0 0 256 256"'));
    assert.ok(compact.includes('<rect x="0" y="0" width="85.333" height="85.333" fill="#123456"/>'));
});

test('restoreSettings ignores malformed colors, out-of-range moduleScale, and invalid modes or presets', () => {
    const sandbox = loadSavedSettings({
        fg: 'javascript:alert(1)', bg: '#12', gradient: '#ffffff',
        moduleScale: '999', colorMode: 'invalid', preset: 'constructor',
    });
    assert.equal(sandbox.fgColor.value, '#6c5ce7');
    assert.equal(sandbox.bgColor.value, '#ffffff');
    assert.equal(sandbox.gradientColor.value, '#ffffff');
    assert.equal(sandbox.moduleScale.value, '92');
    assert.equal(sandbox.colorMode, undefined);
    assert.equal(sandbox.currentPreset, 'orchid');
});

test('scan check handles malformed hex colors without producing NaN contrast bypasses', () => {
    const check = loadScanCheck();
    const warnings = check(10, { fgColor: 'invalid', bgColor: '#000000' }, 'M');
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /Kontrast ist gering/);
});

test('logo canonicalization strips raw file metadata before SVG embedding and rejects non-raster hrefs', async () => {
    const rawWithExif = 'data:image/jpeg;base64,RAW_EXIF_GPS_MARKER';
    const cleanPng = 'data:image/png;base64,Q0xFQU4=';
    const drawn = [];
    const sandbox = vm.createContext({
        AbortController, logoLoad: null, uploadedLogo: null,
        MAX_IMAGE_DIMENSION: 4096, MAX_IMAGE_PIXELS: 8_000_000, MAX_FILE_SIZE: 5 * 1024 * 1024,
        ALLOWED_IMAGE_TYPES: ['image/png'],
        logoName: {}, logoInput: {}, updateLogoState() {}, scheduleRender() {},
        showError() {}, clearError() {},
        document: {
            createElement(tag) {
                assert.equal(tag, 'canvas');
                return {
                    width: 0, height: 0,
                    getContext: () => ({ drawImage: (...args) => drawn.push(args) }),
                    toDataURL: mime => (mime === 'image/png' ? cleanPng : ''),
                };
            },
        },
        FileReader: class {
            readAsArrayBuffer(file) { this.result = file.header; this.onload(); this.onloadend(); }
            readAsDataURL() { this.result = rawWithExif; this.onload(); this.onloadend(); }
        },
        Image: class {
            naturalWidth = 64;
            naturalHeight = 32;
            removeAttribute() {}
            decode() { return Promise.resolve(); }
        },
    });
    vm.runInContext(section('function validateImageFile(', '// --- Content Type Selection'), sandbox);
    await sandbox.changeLogo({ name: 'photo.png', size: 33, type: 'image/png', header: pngHeader(64, 32) });
    assert.equal(drawn.length, 1);
    assert.equal(sandbox.uploadedLogo.svgSrc, cleanPng);

    const buildSvg = loadSvgBuilder();
    const qr = createMatrix('logo-metadata-strip');
    const options = {
        outputSize: 400, quietZone: 4, fgColor: '#111827', bgColor: '#ffffff',
        moduleScale: 1, useBadge: false, logoSize: 0.25,
    };
    const svg = buildSvg(qr, { ...options, logo: sandbox.uploadedLogo });
    assert.ok(svg.includes(`href="${cleanPng}"`));
    assert.ok(!svg.includes('RAW_EXIF_GPS_MARKER'));

    const unsafeSvg = buildSvg(qr, {
        ...options,
        logo: { src: 'javascript:alert(1)', naturalWidth: 64, naturalHeight: 32 },
    });
    assert.ok(!unsafeSvg.includes('<image '));
    assert.ok(!unsafeSvg.includes('javascript:'));
});

test('phone and SMS builders reject delimiter injection and non-phone strings', () => {
    const field = value => ({ value });
    const sandbox = vm.createContext({
        emailTo: field(''), emailSubject: field(''), emailBody: field(''),
        phoneNumber: field('+43 660 1234567'),
        smsPhone: field('+43 660 1234567'),
        smsMessage: field('Hallo: Welt'),
    });
    vm.runInContext(
        section('function getEmailInput(', 'function getVCardInput('),
        sandbox,
    );
    assert.equal(sandbox.getPhoneInput().payload, 'tel:+436601234567');
    assert.equal(sandbox.getSmsInput().payload, 'SMSTO:+436601234567:Hallo: Welt');

    for (const bad of ['+43660:injected', '+43660\r\nfoo', 'abc-not-a-phone', '---', '+43660\u00001']) {
        sandbox.phoneNumber.value = bad;
        sandbox.smsPhone.value = bad;
        assert.equal(sandbox.getPhoneInput().payload, null, bad);
        assert.equal(sandbox.getSmsInput().payload, null, bad);
    }
});

test('PDF builder rejects non-JPEG data URLs and missing canvas contexts instead of emitting corrupt PDFs', () => {
    let fakeDataUrl = 'data:image/png;base64,iVBORw0KGgo=';
    const sandbox = vm.createContext({
        atob: value => Buffer.from(value, 'base64').toString('binary'),
        Blob,
        Uint8Array,
        document: {
            createElement: () => ({
                width: 0, height: 0,
                getContext: () => ({ fillStyle: '', fillRect() {}, drawImage() {} }),
                toDataURL: () => fakeDataUrl,
            }),
        },
    });
    vm.runInContext(section('function buildPdfBlob(', 'function downloadBlob('), sandbox);
    assert.throws(() => sandbox.buildPdfBlob({ width: 128, height: 128 }), /JPEG-Kodierung/);

    fakeDataUrl = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64');
    const blob = sandbox.buildPdfBlob({ width: 128, height: 128 });
    assert.equal(blob.type, 'application/pdf');
});

test('nginx.conf uses exact /health with security headers and 404 for unknown paths', () => {
    const nginx = fs.readFileSync(path.join(__dirname, '..', 'nginx.conf'), 'utf8');
    assert.match(nginx, /location\s*=\s*\/health\s*\{/);
    assert.doesNotMatch(nginx, /location\s+\/health\s*\{/);
    const healthBlock = nginx.match(/location\s*=\s*\/health\s*\{([\s\S]*?)\}/)?.[1] || '';
    assert.match(healthBlock, /default_type\s+text\/plain;/);
    assert.match(healthBlock, /add_header\s+Cache-Control\s+"no-store"\s+always;/);
    assert.match(healthBlock, /add_header\s+X-Content-Type-Options\s+"nosniff"\s+always;/);
    assert.match(healthBlock, /add_header\s+Content-Security-Policy\s+"[^"]*connect-src 'none'"\s+always;/);
    assert.match(nginx, /location\s+\/\s*\{\s*try_files\s+\$uri\s+\$uri\/\s+=404;\s*\}/);
});
