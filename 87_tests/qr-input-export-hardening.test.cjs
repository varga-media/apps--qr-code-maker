const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const scriptSource = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const qrcodeSource = fs.readFileSync(path.join(__dirname, '..', 'vendor', 'qrcode.min.js'), 'utf8');

function section(startMarker, endMarker) {
    const start = scriptSource.indexOf(startMarker);
    const end = scriptSource.indexOf(endMarker, start);
    assert.notEqual(start, -1, `Missing start marker: ${startMarker}`);
    assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
    return scriptSource.slice(start, end);
}

const serializers = section('// --- Input Sanitization ---', '// --- File Upload Validation ---');

function loadEmailContext(to, subject = '', body = '') {
    const sandbox = vm.createContext({
        emailTo: { value: to },
        emailSubject: { value: subject },
        emailBody: { value: body },
    });
    vm.runInContext(serializers + section('function getEmailInput(', 'function isValidPhoneSyntax('), sandbox);
    return sandbox;
}

function loadVCardContext(url) {
    const field = value => ({ value });
    const sandbox = vm.createContext({
        vcardFirst: field('Ada'),
        vcardLast: field('Lovelace'),
        vcardOrg: field(''),
        vcardPhone: field(''),
        vcardEmail: field(''),
        vcardUrl: field(url),
    });
    vm.runInContext(serializers + section('function getVCardInput(', 'function getPaypalInput('), sandbox);
    return sandbox;
}

function loadSvgAndDecoration() {
    const sandbox = vm.createContext({ TextEncoder });
    vm.runInContext(
        qrcodeSource + '\n' +
        serializers +
        section('function getCenterDecoration(', 'function drawModule(') +
        section('function trimNumber(', 'function hexToRgb('),
        sandbox,
    );
    const qr = sandbox.qrcode(0, 'M');
    qr.addData('https://example.com', 'Byte');
    qr.make();
    return { sandbox, qr };
}

function loadPdfBuilder(dataUrl) {
    const sandbox = vm.createContext({
        atob: value => Buffer.from(value, 'base64').toString('binary'),
        Blob,
        Uint8Array,
        document: {
            createElement: () => ({
                width: 0,
                height: 0,
                getContext: () => ({ fillStyle: '', fillRect() {}, drawImage() {} }),
                toDataURL: () => dataUrl,
            }),
        },
    });
    vm.runInContext(section('function buildPdfBlob(', 'function canvasToBlob('), sandbox);
    return sandbox;
}

function loadRestoreSettings(rawJson) {
    const select = (value, ...allowed) => ({ value, options: [value, ...allowed].map(v => ({ value: v })) });
    const sandbox = vm.createContext({
        SETTINGS_KEY: 'qr-maker-settings-v2',
        suppressPersist: false,
        currentPreset: 'orchid',
        selectedFormat: 'png',
        STYLE_PRESETS: { klassik: {}, orchid: {} },
        setColorMode: mode => { sandbox.colorMode = mode; },
        fgColor: { value: '#6c5ce7' },
        bgColor: { value: '#ffffff' },
        gradientColor: { value: '#9a8cff' },
        moduleScale: { value: '92' },
        useBadge: { checked: true },
        gradientType: select('linear', 'radial'),
        qrStyle: select('rounded', 'square'),
        finderStyle: select('rounded', 'square'),
        eccLevel: select('auto', 'H'),
        quietZone: select('4', '2', '6'),
        pixelSize: select('512', '256', '1024'),
        localStorage: { getItem: () => rawJson },
    });
    vm.runInContext(serializers + section('function restoreSettings(', '// --- Format / Export ---'), sandbox);
    sandbox.restoreSettings();
    return sandbox;
}

test('getEmailInput rejects CRLF header injection in recipient address', () => {
    const sandbox = loadEmailContext('alice@example.com\r\nBcc:evil@attacker.test');
    const result = sandbox.getEmailInput();
    assert.equal(result.payload, null);
    assert.match(result.hint, /E-Mail/);
});

test('getEmailInput rejects NUL and control characters in recipient address', () => {
    for (const bad of ['alice@example.com\u0000', 'alice\u001b@example.com', 'alice@example.com\u2028x']) {
        const sandbox = loadEmailContext(bad);
        assert.equal(sandbox.getEmailInput().payload, null, JSON.stringify(bad));
    }
});

test('getEmailInput rejects query/comma delimiter injection and malformed addresses', () => {
    for (const bad of [
        'alice@example.com?bcc=evil@attacker.test',
        'alice@example.com,evil@attacker.test',
        'not-an-email',
        'alice @example.com',
        '@example.com',
    ]) {
        const sandbox = loadEmailContext(bad);
        assert.equal(sandbox.getEmailInput().payload, null, bad);
    }
});

test('getEmailInput rejects CRLF and control characters in subject line', () => {
    for (const badSubject of ['Hi\r\nBcc:evil@attacker.test', 'Hi\nInjected', 'Hi\u0000Null', 'Hi\u2029Sep']) {
        const sandbox = loadEmailContext('alice@example.com', badSubject, 'Hello');
        const result = sandbox.getEmailInput();
        assert.equal(result.payload, null, JSON.stringify(badSubject));
        assert.match(result.hint, /Betreff/);
    }
});

test('getVCardInput rejects javascript: URI scheme in URL field', () => {
    const sandbox = loadVCardContext('javascript:alert(1)');
    const result = sandbox.getVCardInput();
    assert.equal(result.payload, null);
    assert.match(result.hint, /vCard-URL/);
});

test('getVCardInput rejects data: and file: URI schemes in URL field', () => {
    for (const badUrl of ['data:text/html,<svg/onload=alert(1)>', 'file:///etc/passwd', 'vbscript:msgbox(1)']) {
        const sandbox = loadVCardContext(badUrl);
        const result = sandbox.getVCardInput();
        assert.equal(result.payload, null, badUrl);
        assert.match(result.hint, /vCard-URL/);
    }
});

test('getVCardInput rejects scheme-only or invalid-port http(s) URLs', () => {
    for (const badUrl of ['https://', 'http://', 'https://example.com:99999/path', 'https://example.com:0/path']) {
        const sandbox = loadVCardContext(badUrl);
        const result = sandbox.getVCardInput();
        assert.equal(result.payload, null, badUrl);
        assert.match(result.hint, /vCard-URL/);
    }
});

test('getCenterDecoration and buildSvg ignore logos with zero natural dimensions instead of emitting NaN', () => {
    const { sandbox, qr } = loadSvgAndDecoration();
    const zeroLogo = { src: 'data:image/png;base64,AA==', naturalWidth: 0, naturalHeight: 0 };
    assert.equal(sandbox.getCenterDecoration(512, { logo: zeroLogo, useBadge: false, logoSize: 0.2 }), null);
    const svg = sandbox.buildSvg(qr, {
        outputSize: 512,
        quietZone: 4,
        moduleScale: 0.92,
        fgColor: '#111827',
        bgColor: '#ffffff',
        logo: zeroLogo,
        logoSize: 0.2,
        useBadge: false,
    });
    assert.ok(!/\bNaN\b|\bInfinity\b/.test(svg));
    assert.ok(!svg.includes('<image '));
});

test('getCenterDecoration and buildSvg ignore logos with negative or NaN natural dimensions', () => {
    const { sandbox, qr } = loadSvgAndDecoration();
    for (const badLogo of [
        { src: 'data:image/png;base64,AA==', naturalWidth: -32, naturalHeight: 32 },
        { src: 'data:image/png;base64,AA==', naturalWidth: Number.NaN, naturalHeight: 32 },
        { src: 'data:image/png;base64,AA==', naturalWidth: Number.POSITIVE_INFINITY, naturalHeight: 32 },
    ]) {
        assert.equal(sandbox.getCenterDecoration(512, { logo: badLogo, useBadge: false, logoSize: 0.2 }), null);
        const svg = sandbox.buildSvg(qr, {
            outputSize: 512,
            quietZone: 4,
            moduleScale: 0.92,
            fgColor: '#111827',
            bgColor: '#ffffff',
            logo: badLogo,
            logoSize: 0.2,
            useBadge: false,
        });
        assert.ok(!/\bNaN\b|\bInfinity\b/.test(svg));
        assert.ok(!svg.includes('<image '));
    }
});

test('buildPdfBlob rejects canvases with non-positive, non-finite, or oversized dimensions', () => {
    const validJpeg = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64');
    const sandbox = loadPdfBuilder(validJpeg);
    for (const badCanvas of [
        { width: 0, height: 128 },
        { width: -10, height: 128 },
        { width: Number.NaN, height: 128 },
        { width: Number.POSITIVE_INFINITY, height: 128 },
        { width: 8192, height: 128 },
    ]) {
        assert.throws(() => sandbox.buildPdfBlob(badCanvas), /Canvas-Dimensionen/);
    }
});

test('buildPdfBlob rejects non-JPEG payload bytes disguised under a JPEG data URL prefix', () => {
    const fakeJpeg = 'data:image/jpeg;base64,' + Buffer.from('NOTJPEG!').toString('base64');
    const sandbox = loadPdfBuilder(fakeJpeg);
    assert.throws(() => sandbox.buildPdfBlob({ width: 128, height: 128 }), /JPEG-Kodierung/);
});

test('restoreSettings ignores invalid export formats and non-object JSON payloads', () => {
    for (const payload of [
        JSON.stringify({ format: 'constructor' }),
        JSON.stringify({ format: '__proto__' }),
        JSON.stringify({ format: 'exe' }),
        JSON.stringify(['png']),
        JSON.stringify('svg'),
    ]) {
        const sandbox = loadRestoreSettings(payload);
        assert.equal(sandbox.selectedFormat, 'png', payload);
    }
});
