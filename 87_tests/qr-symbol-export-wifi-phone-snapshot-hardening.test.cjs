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

const serializers = section('// --- Input Sanitization ---', '// --- File Upload Validation ---');

function loadEncoder() {
    const sandbox = vm.createContext({ TextEncoder });
    vm.runInContext(
        qrcodeSource + '\n' + serializers + section('// --- QR Code Rendering ---', 'function effectiveEcc'),
        sandbox,
    );
    return sandbox;
}

function loadInputBuilders(overrides = {}) {
    const field = value => ({ value });
    const sandbox = vm.createContext({
        qrTextEncoder: new TextEncoder(),
        wifiSsid: field('Office'),
        wifiPassword: field('secret123'),
        wifiSecurity: field('WPA'),
        wifiHidden: { checked: false },
        phoneNumber: field('+43 660 1234567'),
        ...overrides,
    });
    vm.runInContext(
        serializers + section('// --- QR Code Input Extraction ---', '// --- QR Code Rendering ---'),
        sandbox,
    );
    return sandbox;
}

function loadVectorBuilders() {
    const sandbox = vm.createContext({ TextEncoder });
    vm.runInContext(
        qrcodeSource + '\n' +
        serializers +
        section('function getCenterDecoration(', 'function drawModule(') +
        section('function trimNumber(', 'function buildPdfBlob('),
        sandbox,
    );
    const qr = sandbox.qrcode(0, 'M');
    qr.addData('https://example.com', 'Byte');
    qr.make();
    return { sandbox, qr };
}

function loadDownloadContext() {
    let createdUrls = 0;
    const sandbox = vm.createContext({
        document: {
            createElement: () => ({ click() {}, remove() {} }),
            body: { appendChild() {} },
        },
        URL: {
            createObjectURL: () => { createdUrls += 1; return 'blob:test'; },
            revokeObjectURL() {},
        },
        setTimeout() {},
    });
    vm.runInContext(section('function downloadBlob(', '// --- Scan Check'), sandbox);
    return { sandbox, getCreatedUrls: () => createdUrls };
}

function loadExportBlobContext() {
    const sandbox = vm.createContext({ Blob });
    vm.runInContext(section('function canvasToBlob(', 'function downloadBlob('), sandbox);
    return sandbox;
}

function loadSnapshotContext() {
    let stopCalls = 0;
    let queryCalls = [];
    const logoInput = { value: 'keep.png' };
    const sandbox = vm.createContext({
        TYPE_LABELS: { link: 'Link', text: 'Text' },
        logoInput,
        stopLogoLoad() { stopCalls += 1; },
        document: {
            querySelector(sel) {
                queryCalls.push(sel);
                return null;
            },
        },
        activateTab() {},
        wifiHidden: { checked: false },
        logoEnabled: { checked: false },
        useBadge: { checked: false },
        uploadedLogo: null,
        logoName: { textContent: '' },
        currentPreset: 'orchid',
        setColorMode() {},
        markPreset() {},
        setSelectedFormat() {},
        updateCharacterCount() {},
        updateTypeSuggestion() {},
        updateLogoState() {},
        updateBrandingSummary() {},
        moduleScale: { value: '92' },
        moduleScaleVal: { textContent: '' },
        logoSize: { value: '20' },
        logoSizeVal: { textContent: '' },
        scheduleRender() {},
    });
    vm.runInContext(section('function restoreSnapshot(', 'function showUndoToast('), sandbox);
    return { sandbox, logoInput, getStopCalls: () => stopCalls, queryCalls };
}

test('prepareQrSymbol rejects non-string and empty payloads with RangeError', () => {
    const encoder = loadEncoder();
    for (const bad of [null, undefined, 123, {}, '']) {
        assert.throws(
            () => encoder.prepareQrSymbol(bad, 'M'),
            err => Boolean(err) && err.name === 'RangeError' && /QR-Inhalt/.test(err.message),
            String(bad),
        );
    }
});

test('getWifiInput normalizes lone UTF-16 surrogates in SSID and password', () => {
    const sandbox = loadInputBuilders({
        wifiSsid: { value: 'Cafe\ud800Net' },
        wifiPassword: { value: 'pass\udc00word' },
    });
    const res = sandbox.getWifiInput();
    assert.equal(res.payload, 'WIFI:T:WPA;S:Cafe\ufffdNet;P:pass\ufffdword;H:false;;');
});

test('getWifiInput rejects empty password for WPA/WEP and oversized WEP keys (>64 bytes)', () => {
    for (const sec of ['WPA', 'WEP']) {
        const sandbox = loadInputBuilders({
            wifiSecurity: { value: sec },
            wifiPassword: { value: '' },
        });
        const res = sandbox.getWifiInput();
        assert.equal(res.payload, null, sec);
        assert.match(res.hint, /Passwort/);
    }
    const sandboxWep = loadInputBuilders({
        wifiSecurity: { value: 'WEP' },
        wifiPassword: { value: 'a'.repeat(65) },
    });
    const resWep = sandboxWep.getWifiInput();
    assert.equal(resWep.payload, null);
    assert.match(resWep.hint, /64 UTF-8-Bytes/);
});

test('getPhoneInput rejects control whitespace and oversized phone numbers (>32 chars)', () => {
    for (const bad of ['+43\t6601234', '+43\v6601234', '+43\f6601234', '+43\u20286601234', '1'.repeat(33)]) {
        const sandbox = loadInputBuilders({ phoneNumber: { value: bad } });
        assert.equal(sandbox.getPhoneInput().payload, null, JSON.stringify(bad));
    }
});

test('trimNumber never emits NaN, Infinity, -Infinity, or -0', () => {
    const { sandbox } = loadVectorBuilders();
    assert.equal(sandbox.trimNumber(Number.NaN), '0');
    assert.equal(sandbox.trimNumber(Number.POSITIVE_INFINITY), '0');
    assert.equal(sandbox.trimNumber(Number.NEGATIVE_INFINITY), '0');
    assert.equal(sandbox.trimNumber(-0.0001), '0');
});

test('buildSvg falls back to QR badge text when badgeText is missing or non-string', () => {
    const { sandbox, qr } = loadVectorBuilders();
    for (const badBadge of [undefined, null, '   ', 123]) {
        const svg = sandbox.buildSvg(qr, {
            outputSize: 256, quietZone: 4, moduleScale: 1,
            fgColor: '#111827', bgColor: '#ffffff', useBadge: true, logoSize: 0.2,
            badgeText: badBadge,
        });
        const text = svg.match(/<text [^>]+>([^<]*)<\/text>/)?.[1];
        assert.equal(text, 'QR', String(badBadge));
    }
});

test('buildSvg and buildEps accept null or undefined options without throwing TypeError', () => {
    const { sandbox, qr } = loadVectorBuilders();
    for (const missing of [null, undefined]) {
        const svg = sandbox.buildSvg(qr, missing);
        assert.ok(svg.startsWith('<svg '));
        assert.ok(!/\bNaN\b|\bInfinity\b/.test(svg));
        const eps = sandbox.buildEps(qr, missing);
        assert.ok(eps.startsWith('%!PS-Adobe-3.0 EPSF-3.0'));
        assert.ok(!/\bNaN\b|\bInfinity\b/.test(eps));
    }
});

test('downloadBlob rejects path-traversal and control-character filenames before creating object URLs', () => {
    const { sandbox, getCreatedUrls } = loadDownloadContext();
    const blob = new Blob(['ok'], { type: 'image/png' });
    for (const badName of ['', '   ', '../evil.svg', 'dir/file.png', 'dir\\file.png', 'qr\r\n.png', 'qr\u0000.png', 'a'.repeat(129)]) {
        assert.throws(
            () => sandbox.downloadBlob(blob, badName),
            err => Boolean(err) && err.name === 'Error' && /Dateiname/.test(err.message),
            JSON.stringify(badName),
        );
    }
    assert.equal(getCreatedUrls(), 0);
});

test('downloadBlob rejects null, non-object, or empty blobs before creating object URLs', () => {
    const { sandbox, getCreatedUrls } = loadDownloadContext();
    for (const badBlob of [null, undefined, 'data', new Blob([], { type: 'image/png' })]) {
        assert.throws(
            () => sandbox.downloadBlob(badBlob, 'qrcode.png'),
            err => Boolean(err) && err.name === 'Error' && /Exportdaten/.test(err.message),
        );
    }
    assert.equal(getCreatedUrls(), 0);
});

test('buildExportBlob rejects null or malformed preview objects with a clear domain error', () => {
    const sandbox = loadExportBlobContext();
    for (const badPreview of [null, undefined, 'preview']) {
        assert.throws(
            () => sandbox.buildExportBlob(badPreview, 'svg'),
            err => Boolean(err) && err.name === 'Error' && /Export-Vorschau/.test(err.message),
        );
    }
});

test('restoreSnapshot rejects malformed snapshots and CSS-selector injection in snap.tab without mutating state', () => {
    const { sandbox, logoInput, getStopCalls, queryCalls } = loadSnapshotContext();
    for (const badSnap of [
        null,
        {},
        { tab: 'link"], body[data-x="', fields: [], values: [], checks: [false, false, false] },
        { tab: 'constructor', fields: [], values: [], checks: [false, false, false] },
    ]) {
        assert.doesNotThrow(() => sandbox.restoreSnapshot(badSnap));
    }
    assert.equal(getStopCalls(), 0);
    assert.equal(logoInput.value, 'keep.png');
    assert.deepEqual(queryCalls, []);
});
