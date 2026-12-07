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

function createStrictMockCtx() {
    const calls = [];
    function makeGradient(kind, args) {
        if (!args.every(Number.isFinite)) {
            throw new TypeError(`Non-finite argument to ${kind} gradient`);
        }
        if (kind === 'radial' && (args[2] < 0 || args[5] < 0)) {
            throw new RangeError('Negative radius in radial gradient');
        }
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

test('getModuleFill falls back to normalized fgColor when size is non-finite or non-positive in gradient mode', () => {
    const sandbox = loadSandbox();
    const ctx = createStrictMockCtx();
    const invalidSizes = [0, -100, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, null, undefined, '200'];

    for (const gradientType of ['linear', 'radial']) {
        for (const badSize of invalidSizes) {
            const result = sandbox.getModuleFill(ctx, badSize, {
                useGradient: true,
                gradientType,
                fgColor: '#1A2B3C',
                gradientColor: '#2563EB',
            });
            assert.equal(result, '#1a2b3c', `${gradientType} with size=${String(badSize)}`);
        }
    }
    assert.equal(ctx.calls.length, 0);
});

test('getModuleFill preserves valid linear, radial, and solid behavior for positive finite sizes', () => {
    const sandbox = loadSandbox();
    const ctx = createStrictMockCtx();

    assert.equal(
        sandbox.getModuleFill(ctx, 200, { useGradient: false, fgColor: '#111827' }),
        '#111827',
    );
    assert.equal(ctx.calls.length, 0);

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
