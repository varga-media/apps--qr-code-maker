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

function loadSandbox() {
    const sandbox = vm.createContext({});
    vm.runInContext(
        section('const HEX_COLOR_RE =', 'function readNumber(') +
        section('function getModuleFill(', 'function paintLightArea('),
        sandbox,
    );
    return sandbox;
}

function createMockCtx() {
    const calls = [];
    function makeGradient(kind, args) {
        const stops = [];
        const grad = {
            kind,
            args,
            stops,
            addColorStop(offset, color) {
                stops.push([offset, color]);
            },
        };
        calls.push(grad);
        return grad;
    }
    return {
        calls,
        createRadialGradient(...args) {
            return makeGradient('radial', args);
        },
        createLinearGradient(...args) {
            return makeGradient('linear', args);
        },
    };
}

test('getModuleFill handles null, undefined, or primitive options without throwing TypeError', () => {
    const sandbox = loadSandbox();
    const ctx = createMockCtx();
    for (const badOptions of [null, undefined, 'solid', 42]) {
        assert.equal(sandbox.getModuleFill(ctx, 256, badOptions), '#111827', String(badOptions));
    }
    assert.equal(ctx.calls.length, 0);
});

test('getModuleFill returns normalized fgColor for solid mode', () => {
    const sandbox = loadSandbox();
    const ctx = createMockCtx();
    assert.equal(sandbox.getModuleFill(ctx, 256, { useGradient: false, fgColor: '#1A2B3C' }), '#1a2b3c');
    assert.equal(sandbox.getModuleFill(ctx, 256, { useGradient: false, fgColor: 'invalid' }), '#111827');
});

test('getModuleFill builds radial and linear gradients with normalized colors', () => {
    const sandbox = loadSandbox();
    const ctx = createMockCtx();

    const radial = sandbox.getModuleFill(ctx, 200, {
        useGradient: true,
        gradientType: 'radial',
        fgColor: '#111827',
        gradientColor: '#2563EB',
    });
    assert.equal(radial.kind, 'radial');
    assert.deepEqual(radial.args, [100, 100, 20, 100, 100, 130]);
    assert.deepEqual(radial.stops, [[0, '#2563eb'], [1, '#111827']]);

    const linear = sandbox.getModuleFill(ctx, 200, {
        useGradient: true,
        gradientType: 'linear',
        fgColor: '#111827',
        gradientColor: 'not-a-color',
    });
    assert.equal(linear.kind, 'linear');
    assert.deepEqual(linear.args, [0, 0, 200, 200]);
    assert.deepEqual(linear.stops, [[0, '#111827'], [1, '#111827']]);
});
