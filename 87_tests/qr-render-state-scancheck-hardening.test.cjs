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

function loadScanCheckContext() {
    const sandbox = vm.createContext({
        ECC_CAPACITY: { L: 7, M: 15, Q: 25, H: 30 },
    });
    vm.runInContext(
        serializers +
        section('function getCenterDecoration(', 'function cellIntersectsRect(') +
        section('function hexToRgb(', 'function buildEps(') +
        section('function relativeLuminance(', '// --- Live Rendering ---'),
        sandbox,
    );
    return sandbox;
}

function loadStateContext() {
    const tabPanels = new Map([
        ['linkTab', { classList: { added: [], add(c) { this.added.push(c); }, remove() {} } }],
    ]);
    const sandbox = vm.createContext({
        STYLE_PRESETS: {
            klassik: { label: 'Klassik', qrStyle: 'square', finderStyle: 'square', colorMode: 'solid', fg: '#111827', bg: '#ffffff', gradient: '#111827' },
        },
        TYPE_LABELS: { link: 'Link', text: 'Text' },
        MENU_TYPE_LABELS: { more: 'Eigener Inhalt' },
        PRIMARY_TYPES: ['link', 'wifi', 'text'],
        currentTab: 'link',
        currentPreset: 'klassik',
        colorMode: 'solid',
        suppressPersist: false,
        qrStyle: { value: 'square' },
        finderStyle: { value: 'square' },
        fgColor: { value: '#111827' },
        bgColor: { value: '#ffffff' },
        gradientColor: { value: '#111827' },
        badgeText: { value: 'LINK' },
        gradientField: { hidden: true },
        bgField: { hidden: false },
        moreTypesMenu: { hidden: true },
        moreTypesBtn: { setAttribute() {}, classList: { toggle() {} } },
        moreTypesLabel: { textContent: 'Mehr' },
        document: {
            querySelectorAll: () => [],
            getElementById: id => tabPanels.get(id) || null,
        },
        clearError() {},
        scheduleRender() {},
    });
    vm.runInContext(
        section('function closeMoreMenu(', 'function initTabs(') +
        section('function markPreset(', 'function initStylePresets(') +
        section('function setColorMode(', 'function initColorSwatches('),
        sandbox,
    );
    return sandbox;
}

function loadSuggestionContext(value) {
    const activated = [];
    const sandbox = vm.createContext({
        qrText: { value },
        phoneNumber: { value: '' },
        emailTo: { value: '' },
        emailSubject: { value: '' },
        emailBody: { value: '' },
        customPayload: { value: '' },
        typeSuggestion: { hidden: true },
        typeSuggestionText: { textContent: '' },
        document: { querySelector: sel => ({ dataset: { tab: sel.split('"')[1] } }) },
        activateTab: tab => { activated.push(tab.dataset.tab); sandbox.currentTab = tab.dataset.tab; },
        updateCharacterCount() {},
    });
    vm.runInContext(
        serializers +
        section('// --- QR Code Input Extraction ---', '// --- QR Code Rendering ---') +
        section('// --- Type Auto-Detection', '// --- Settings Persistence'),
        sandbox,
    );
    return { sandbox, activated };
}

function loadCanvasRenderer(ctxOverride) {
    const createdCanvases = [];
    const sandbox = vm.createContext({
        TextEncoder,
        document: {
            createElement() {
                const canvas = {
                    width: 0,
                    height: 0,
                    attrs: {},
                    setAttribute(k, v) { this.attrs[k] = v; },
                    getContext() {
                        if (ctxOverride !== undefined) return ctxOverride;
                        return {
                            imageSmoothingEnabled: true,
                            fillStyle: '',
                            save() {}, restore() {}, clearRect() {}, fillRect() {},
                            beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {},
                            closePath() {}, fill() {}, arc() {}, drawImage() {}, fillText() {},
                            createLinearGradient: () => ({ addColorStop() {} }),
                            createRadialGradient: () => ({ addColorStop() {} }),
                        };
                    },
                };
                createdCanvases.push(canvas);
                return canvas;
            },
        },
    });
    vm.runInContext(
        qrcodeSource + '\n' +
        serializers +
        section('function roundedRectPath(', '// --- Export Builders ---') +
        section('function trimNumber(', 'function buildPdfBlob('),
        sandbox,
    );
    const qr = sandbox.qrcode(0, 'M');
    qr.addData('https://example.com', 'Byte');
    qr.make();
    return { sandbox, qr, createdCanvases };
}

test('runScanCheck does not crash when logo has invalid zero dimensions and badge is disabled', () => {
    const sandbox = loadScanCheckContext();
    const warnings = sandbox.runScanCheck(20, {
        fgColor: '#111827',
        bgColor: '#ffffff',
        outputSize: 512,
        quietZone: 4,
        logo: { naturalWidth: 0, naturalHeight: 0 },
        logoSize: 0.2,
        useBadge: false,
    }, 'M', 25);
    assert.deepEqual(Array.from(warnings), []);
});

test('runScanCheck rejects prototype-key ECC names instead of disabling coverage warning', () => {
    const sandbox = loadScanCheckContext();
    const warnings = sandbox.runScanCheck(20, {
        fgColor: '#111827',
        bgColor: '#ffffff',
        outputSize: 512,
        quietZone: 4,
        logo: null,
        logoSize: 0.35,
        useBadge: true,
    }, 'constructor', 25);
    assert.ok(warnings.some(w => /Badge verdeckt viel Flaeche/.test(w)));
});

test('applyStylePreset ignores prototype keys such as constructor and toString', () => {
    const sandbox = loadStateContext();
    for (const key of ['constructor', 'toString', '__proto__']) {
        sandbox.applyStylePreset(key);
        assert.equal(sandbox.currentPreset, 'klassik', key);
        assert.equal(sandbox.qrStyle.value, 'square', key);
        assert.equal(sandbox.fgColor.value, '#111827', key);
        assert.equal(sandbox.colorMode, 'solid', key);
    }
});

test('setColorMode ignores invalid color modes instead of corrupting state', () => {
    const sandbox = loadStateContext();
    for (const bad of ['bogus', '', undefined, 'constructor']) {
        sandbox.setColorMode(bad, { silent: true });
        assert.equal(sandbox.colorMode, 'solid', String(bad));
    }
});

test('activateTab safely ignores null targets and prototype/unknown tab names', () => {
    const sandbox = loadStateContext();
    assert.doesNotThrow(() => sandbox.activateTab(null));
    assert.doesNotThrow(() => sandbox.activateTab({ dataset: { tab: 'constructor' } }));
    assert.doesNotThrow(() => sandbox.activateTab({ dataset: { tab: 'nonexistent' } }));
    assert.equal(sandbox.currentTab, 'link');
    assert.equal(sandbox.badgeText.value, 'LINK');
});

test('updateTypeSuggestion ignores empty scheme-only mailto: and tel: values', () => {
    for (const emptyScheme of ['mailto:', 'MAILTO:   ', 'tel:', 'TEL:   ']) {
        const { sandbox } = loadSuggestionContext(emptyScheme);
        sandbox.updateTypeSuggestion();
        assert.equal(sandbox.typeSuggestion.hidden, true, emptyScheme);
    }
});

test('updateTypeSuggestion routes parameterized tel: and header-injected mailto: URIs to custom tab', () => {
    for (const uri of ['tel:+43123456;ext=99', 'mailto:alice@example.com#anchor', 'mailto:alice@example.com\nBcc:evil@x.test']) {
        const { sandbox, activated } = loadSuggestionContext(uri);
        sandbox.updateTypeSuggestion();
        assert.equal(sandbox.typeSuggestion.hidden, false, uri);
        sandbox.applyTypeSuggestion();
        assert.deepEqual(activated, ['more'], uri);
        assert.equal(sandbox.customPayload.value, uri, uri);
    }
});

test('renderToCanvas clamps extreme outputSize and negative quietZone to safe bounds', () => {
    const { sandbox, qr, createdCanvases } = loadCanvasRenderer();
    const { canvas } = sandbox.renderToCanvas(qr, {
        fgColor: '#111827',
        bgColor: '#ffffff',
        outputSize: 1_000_000,
        quietZone: -100,
        moduleScale: 5,
        logo: null,
        logoSize: 0.2,
        useBadge: false,
        badgeText: 'QR',
    });
    assert.equal(createdCanvases.length, 1);
    assert.equal(canvas.width, 4096);
    assert.equal(canvas.height, 4096);
});

test('renderToCanvas throws a domain error when 2D canvas context is unavailable', () => {
    const { sandbox, qr } = loadCanvasRenderer(null);
    assert.throws(
        () => sandbox.renderToCanvas(qr, {
            fgColor: '#111827',
            bgColor: '#ffffff',
            outputSize: 256,
            quietZone: 4,
            moduleScale: 0.92,
            logo: null,
            logoSize: 0.2,
            useBadge: false,
            badgeText: 'QR',
        }),
        err => Boolean(err) && err.name === 'Error' && /Canvas-Kontext/.test(err.message),
    );
});

test('renderToCanvas, buildSvg, and buildEps reject invalid QR matrix module counts', () => {
    const { sandbox } = loadCanvasRenderer();
    const badQr = { getModuleCount: () => 0, isDark: () => false };
    const opts = {
        fgColor: '#111827',
        bgColor: '#ffffff',
        outputSize: 256,
        quietZone: 4,
        moduleScale: 0.92,
        logo: null,
        logoSize: 0.2,
        useBadge: false,
        badgeText: 'QR',
    };
    assert.throws(() => sandbox.renderToCanvas(badQr, opts), /Ungueltige QR-Matrix/);
    assert.throws(() => sandbox.buildSvg(badQr, opts), /Ungueltige QR-Matrix/);
    assert.throws(() => sandbox.buildEps(badQr, opts), /Ungueltige QR-Matrix/);
});
