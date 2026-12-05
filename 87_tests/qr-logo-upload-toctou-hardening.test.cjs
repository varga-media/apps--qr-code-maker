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

function pngHeader(width, height) {
    const buf = Buffer.alloc(33);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
    buf.writeUInt32BE(13, 8);
    buf.write('IHDR', 12);
    buf.writeUInt32BE(width, 16);
    buf.writeUInt32BE(height, 20);
    return Uint8Array.from(buf).buffer;
}

function loadChangeLogoContext({
    headerW = 64,
    headerH = 32,
    decodedW = 64,
    decodedH = 32,
    dataUrl = 'data:image/png;base64,iVBORw0KGgo=',
    fileType = 'image/png',
} = {}) {
    const errors = [];
    let imageCreated = 0;
    const sandbox = vm.createContext({
        AbortController,
        logoLoad: null,
        uploadedLogo: null,
        MAX_IMAGE_DIMENSION: 4096,
        MAX_IMAGE_PIXELS: 8_000_000,
        MAX_FILE_SIZE: 5 * 1024 * 1024,
        ALLOWED_IMAGE_TYPES: ['image/png', 'image/jpeg', 'image/gif', 'image/webp'],
        logoName: { textContent: '' },
        logoInput: { value: 'logo.png' },
        updateLogoState() {},
        scheduleRender() {},
        showError: msg => errors.push(msg),
        clearError() {},
        document: {
            createElement: () => ({
                width: 0,
                height: 0,
                getContext: () => ({ drawImage() {} }),
                toDataURL: () => 'data:image/png;base64,Q0xFQU4=',
            }),
        },
        FileReader: class {
            readAsArrayBuffer(file) {
                this.result = file.header;
                this.onload();
                this.onloadend();
            }
            readAsDataURL() {
                this.result = dataUrl;
                this.onload();
                this.onloadend();
            }
        },
        Image: class {
            constructor() {
                imageCreated++;
                this.naturalWidth = decodedW;
                this.naturalHeight = decodedH;
            }
            removeAttribute() {}
            decode() { return Promise.resolve(); }
        },
    });
    vm.runInContext(section('function validateImageFile(', '// --- Content Type Selection'), sandbox);
    const file = { name: 'logo.png', size: 33, type: fileType, header: pngHeader(headerW, headerH) };
    return { sandbox, file, errors, getImageCreated: () => imageCreated };
}

// Fix 1: Read-2 data URL scheme & empty/non-string rejection before touching Image
for (const [label, badSource] of [
    ['empty string', ''],
    ['null', null],
    ['SVG data URL', 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='],
    ['HTML data URL', 'data:text/html;base64,PHNjcmlwdD48L3NjcmlwdD4='],
    ['javascript URI', 'javascript:alert(1)'],
    ['remote https URL', 'https://evil.example/tracker.png'],
]) {
    test(`changeLogo rejects unsafe or empty Read-2 source (${label}) before constructing Image`, async () => {
        const { sandbox, file, errors, getImageCreated } = loadChangeLogoContext({ dataUrl: badSource });
        await sandbox.changeLogo(file);
        assert.equal(sandbox.uploadedLogo, null);
        assert.equal(getImageCreated(), 0);
        assert.equal(errors.length, 1);
    });
}

// Fix 2: Read-2 TOCTOU size-limit enforcement on data URL length
test('changeLogo rejects Read-2 data URL exceeding base64 ceiling for MAX_FILE_SIZE before constructing Image', async () => {
    const maxDataUrlLen = Math.ceil((5 * 1024 * 1024) * 4 / 3) + 64;
    const hugeDataUrl = 'data:image/png;base64,' + 'A'.repeat(maxDataUrlLen);
    const { sandbox, file, errors, getImageCreated } = loadChangeLogoContext({ dataUrl: hugeDataUrl });
    await sandbox.changeLogo(file);
    assert.equal(sandbox.uploadedLogo, null);
    assert.equal(getImageCreated(), 0);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /5MB|zu gross/i);
});

// Fix 3: Binary-header vs decoded-image dimension parity check
test('changeLogo rejects decoded image whose naturalWidth differs from validated binary header', async () => {
    const { sandbox, file, errors } = loadChangeLogoContext({ headerW: 64, headerH: 32, decodedW: 128, decodedH: 32 });
    await sandbox.changeLogo(file);
    assert.equal(sandbox.uploadedLogo, null);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /Bildkopf/);
});

test('changeLogo rejects decoded image whose naturalHeight differs from validated binary header', async () => {
    const { sandbox, file, errors } = loadChangeLogoContext({ headerW: 64, headerH: 32, decodedW: 64, decodedH: 96 });
    await sandbox.changeLogo(file);
    assert.equal(sandbox.uploadedLogo, null);
    assert.equal(errors.length, 1);
    assert.match(errors[0], /Bildkopf/);
});
