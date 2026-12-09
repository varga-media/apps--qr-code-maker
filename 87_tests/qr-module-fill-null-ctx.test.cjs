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
    function makeGradient(kind, args) {
        const stops = [];
        return {
            kind,
            args,
            stops,
            addColorStop(offset, color) {
                stops.push([offset, color]);
            },
        };
    }
    return {
        createRadialGradient(...args) {
            return makeGradient('radial', args);
        },
        createLinearGradient(...args) {
            return makeGradient('linear', args);
        },
    };
}

test('getModuleFill falls back to normalized fgColor when ctx is null, undefined, or lacks gradient factory', () => {
    const sandbox = loadSandbox();
    const invalidContexts = [null, undefined, 'ctx', 42, {}];

    for (const gradientType of ['linear', 'radial']) {
        for (const badCtx of invalidContexts) {
            const result = sandbox.getModuleFill(badCtx, 256, {
                useGradient: true,
                gradientType,
                fgColor: '#1A2B3C',
                gradientColor: '#2563EB',
            });
            assert.equal(result, '#1a2b3c', `${gradientType} with ctx=${String(badCtx)}`);
        }
    }
});

test('getModuleFill preserves valid linear, radial, and solid behavior with valid ctx', () => {
    const sandbox = loadSandbox();
    const ctx = createMockCtx();

    assert.equal(
        sandbox.getModuleFill(ctx, 200, { useGradient: false, fgColor: '#111827' }),
        '#111827',
    );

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
        gradientColor: '#2563EB',
    });
    assert.equal(linear.kind, 'linear');
    assert.deepEqual(linear.args, [0, 0, 200, 200]);
    assert.deepEqual(linear.stops, [[0, '#2563eb'], [1, '#111827']]);
});
