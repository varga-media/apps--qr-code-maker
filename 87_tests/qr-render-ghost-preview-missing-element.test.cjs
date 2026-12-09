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

function loadRenderGhostPreview(overrides = {}) {
    const sandbox = vm.createContext({
        GHOST_PAYLOAD: 'https://example.com',
        qrcodeDiv: null,
        getRenderOptions: () => ({}),
        prepareQrSymbol: () => ({ qr: {} }),
        renderToCanvas: () => ({
            canvas: {
                classList: {
                    added: [],
                    add(cls) { this.added.push(cls); },
                },
            },
        }),
        ...overrides,
    });
    vm.runInContext(
        section('function renderGhostPreview(', 'function renderPreview('),
        sandbox,
    );
    return sandbox.renderGhostPreview;
}

test('renderGhostPreview returns safely when qrcodeDiv is missing (null or undefined)', () => {
    for (const missingDiv of [null, undefined]) {
        let called = false;
        const renderGhostPreview = loadRenderGhostPreview({
            qrcodeDiv: missingDiv,
            getRenderOptions: () => {
                called = true;
                return {};
            },
        });
        assert.doesNotThrow(() => {
            renderGhostPreview();
        });
        assert.equal(called, false);
    }
});

test('renderGhostPreview renders ghost canvas into qrcodeDiv when present', () => {
    const appended = [];
    const qrcodeDiv = {
        innerHTML: 'old',
        appendChild(node) {
            appended.push(node);
        },
    };
    const canvas = {
        classList: {
            added: [],
            add(cls) { this.added.push(cls); },
        },
    };
    const renderGhostPreview = loadRenderGhostPreview({
        qrcodeDiv,
        renderToCanvas: () => ({ canvas }),
    });

    renderGhostPreview();

    assert.equal(qrcodeDiv.innerHTML, '');
    assert.deepEqual(canvas.classList.added, ['ghost']);
    assert.deepEqual(appended, [canvas]);
});

test('renderGhostPreview renders empty-state fallback when rendering throws and qrcodeDiv is present', () => {
    const qrcodeDiv = {
        innerHTML: 'old',
        appendChild() {},
    };
    const renderGhostPreview = loadRenderGhostPreview({
        qrcodeDiv,
        prepareQrSymbol: () => {
            throw new Error('qr failed');
        },
    });

    renderGhostPreview();

    assert.equal(qrcodeDiv.innerHTML, '<div class="empty-state">QR-Code wird hier angezeigt</div>');
});
