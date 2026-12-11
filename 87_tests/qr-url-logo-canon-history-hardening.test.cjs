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

const serializers = section('// --- Input Sanitization ---', '// --- File Upload Validation ---');

function loadSanitizers() {
    const sandbox = vm.createContext({});
    vm.runInContext(serializers, sandbox);
    return sandbox;
}

function loadLogoCanonicalizer(dataUrl = 'data:image/png;base64,iVBORw0KGgo=') {
    let createdCanvases = 0;
    const sandbox = vm.createContext({
        MAX_IMAGE_DIMENSION: 4096,
        MAX_IMAGE_PIXELS: 8_000_000,
        document: {
            createElement() {
                createdCanvases += 1;
                return {
                    width: 0,
                    height: 0,
                    getContext: () => ({ drawImage() {} }),
                    toDataURL: () => dataUrl,
                };
            },
        },
    });
    vm.runInContext(
        serializers +
        section('function validateImageDimensions(', 'function logoDimensions(') +
        section('function canonicalizeLogoSource(', 'async function changeLogo('),
        sandbox,
    );
    return { sandbox, getCreatedCanvases: () => createdCanvases };
}

function loadChangeLogoContext({ buffer, fileName = 'logo.png' }) {
    const errors = [];
    const logoName = { textContent: '' };
    const sandbox = vm.createContext({
        AbortController,
        logoLoad: null,
        uploadedLogo: null,
        MAX_FILE_SIZE: 5 * 1024 * 1024,
        MAX_IMAGE_DIMENSION: 4096,
        MAX_IMAGE_PIXELS: 8_000_000,
        ALLOWED_IMAGE_TYPES: ['image/png'],
        logoName,
        logoInput: { value: '' },
        updateLogoState() {},
        scheduleRender() {},
        clearError() {},
        showError: msg => errors.push(msg),
        FileReader: class {
            readAsArrayBuffer() {
                this.result = buffer;
                this.onload();
                this.onloadend();
            }
            readAsDataURL() {
                this.result = 'data:image/png;base64,AA==';
                this.onload();
                this.onloadend();
            }
        },
        Image: class {
            naturalWidth = 64;
            naturalHeight = 32;
            removeAttribute() {}
            decode() { return Promise.resolve(); }
        },
    });
    vm.runInContext(
        serializers + section('function formatByteCount(', '// --- Content Type Selection'),
        sandbox,
    );
    const file = { name: fileName, size: 64, type: 'image/png' };
    return { sandbox, file, errors, logoName };
}

function loadHistoryContext() {
    const stored = new Map();
    const sandbox = vm.createContext({
        HISTORY_KEY: 'qr-history-test',
        historyList: { innerHTML: '', appendChild() {} },
        document: { createElement: () => ({ textContent: '', append() {} }) },
        localStorage: {
            getItem: k => (stored.has(k) ? stored.get(k) : null),
            setItem: (k, v) => stored.set(k, v),
        },
    });
    vm.runInContext(
        serializers + section('function getHistory(', '// --- Reset + Undo ---'),
        sandbox,
    );
    return { sandbox, stored };
}

function pngHeader(width, height) {
    const bytes = Buffer.alloc(33);
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(bytes);
    bytes.writeUInt32BE(13, 8);
    bytes.write('IHDR', 12);
    bytes.writeUInt32BE(width, 16);
    bytes.writeUInt32BE(height, 20);
    return Uint8Array.from(bytes).buffer;
}

test('isValidHttpUrl rejects dot-only, double-dot, and leading-hyphen hostnames', () => {
    const sandbox = loadSanitizers();
    for (const bad of ['https://..', 'https://.', 'https://a..b.com', 'https://-evil.com', 'https://evil-.com']) {
        assert.equal(sandbox.isValidHttpUrl(bad), false, bad);
    }
});

test('isValidHttpUrl rejects malformed IPv6 brackets and control characters', () => {
    const sandbox = loadSanitizers();
    for (const bad of [
        'https://[:::]',
        'https://[1:2:3:4:5:6:7:8:9]',
        'https://[1::2::3]',
        'https://example.com/\u0000evil',
        'https://example.com/\x1b[31m',
    ]) {
        assert.equal(sandbox.isValidHttpUrl(bad), false, JSON.stringify(bad));
    }
    // Leading-zero ports are browser-valid (WHATWG URL normalizes :00080 to :80); see
    // qr-url-leading-zero-port*.test.cjs for the canonical rule.
    assert.equal(sandbox.isValidHttpUrl('https://example.com:00080'), true);
});

test('wellFormedText, escapeWifiField, and normalizePaypalHandle handle non-string inputs without throwing', () => {
    const sandbox = loadSanitizers();
    for (const bad of [null, undefined, 123, {}]) {
        assert.equal(sandbox.wellFormedText(bad), '', String(bad));
        assert.equal(sandbox.escapeWifiField(bad), '', String(bad));
        assert.equal(sandbox.normalizePaypalHandle(bad), '', String(bad));
    }
});

test('canonicalizeLogoSource rejects invalid or oversized image dimensions before allocating a canvas', () => {
    const { sandbox, getCreatedCanvases } = loadLogoCanonicalizer();
    for (const badImg of [
        null,
        { naturalWidth: 0, naturalHeight: 64 },
        { naturalWidth: 10000, naturalHeight: 10000 },
        { naturalWidth: 4096, naturalHeight: 4096 },
    ]) {
        assert.throws(
            () => sandbox.canonicalizeLogoSource(badImg),
            err => Boolean(err) && err.name === 'Error' && /Logo/.test(err.message),
        );
    }
    assert.equal(getCreatedCanvases(), 0);
});

test('canonicalizeLogoSource rejects empty or non-base64 PNG data URL payloads', () => {
    for (const badUrl of ['data:image/png;base64,', 'data:image/png;base64," onload="alert(1)']) {
        const { sandbox } = loadLogoCanonicalizer(badUrl);
        assert.throws(
            () => sandbox.canonicalizeLogoSource({ naturalWidth: 64, naturalHeight: 64 }),
            err => Boolean(err) && err.name === 'Error' && /Rasterbild/.test(err.message),
            badUrl,
        );
    }
});

test('changeLogo rejects buffers exceeding MAX_FILE_SIZE even when file.size metadata is spoofed small', async () => {
    const huge = new ArrayBuffer(5 * 1024 * 1024 + 16);
    const { sandbox, file, errors } = loadChangeLogoContext({ buffer: huge });
    await sandbox.changeLogo(file);
    assert.equal(sandbox.uploadedLogo, null);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /Maximum: 5 MiB\.$/);
    const displayedCount = errors[0].match(/\((.+) Bytes\)/)?.[1];
    assert.ok(displayedCount, errors[0]);
    assert.equal(Number(displayedCount.replace(/\D/g, '')), huge.byteLength);
});

test('changeLogo sanitizes control characters and excessive length in displayed logo filename', async () => {
    const { sandbox, file, logoName } = loadChangeLogoContext({
        buffer: pngHeader(64, 32),
        fileName: 'evil\r\n\u0000' + 'a'.repeat(200) + '.png',
    });
    await sandbox.changeLogo(file);
    assert.ok(sandbox.uploadedLogo);
    assert.ok(!/[\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(logoName.textContent));
    assert.ok(logoName.textContent.length <= 128);
});

test('saveHistory ignores non-array arguments instead of writing truncated strings to localStorage', () => {
    const { sandbox, stored } = loadHistoryContext();
    sandbox.saveHistory('not-an-array');
    sandbox.saveHistory(null);
    sandbox.saveHistory({ length: 1 });
    assert.equal(stored.size, 0);
});

test('recordExport ignores invalid export formats and control-character type labels', () => {
    const { sandbox, stored } = loadHistoryContext();
    sandbox.recordExport('constructor', 'Link');
    sandbox.recordExport('exe', 'Link');
    sandbox.recordExport('png', '');
    sandbox.recordExport('png', 'Link\r\nEvil');
    assert.equal(stored.size, 0);
});
