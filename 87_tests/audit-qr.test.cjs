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

test('pending and failed renders cannot export a previous snapshot', () => {
    const enabled = [];
    let pending, input = { payload: 'new' };
    const sandbox = vm.createContext({
        lastPayload: 'previous', lastQr: {}, lastOptions: {}, currentCanvas: {}, renderTimer: null,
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
    input = { payload: 'bad' };
    sandbox.scheduleRender();
    pending();
    assert.equal(enabled.at(-1), false);
    assert.equal(sandbox.lastPayload, '');
    assert.equal(sandbox.currentCanvas, null);
});
