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
        section('function readNumber(', 'function escapeWifiField(') +
        section('function trimNumber(', 'function svgFinder('),
        sandbox,
    );
    return sandbox;
}

test('svgModule returns empty string for non-finite x or y coordinates', () => {
    const sandbox = loadSandbox();
    const styles = [{ qrStyle: 'square' }, { qrStyle: 'dots' }, { qrStyle: 'rounded' }, { qrStyle: 'classy' }];
    for (const style of styles) {
        for (const badCoord of [NaN, Infinity, -Infinity, undefined, null]) {
            assert.equal(
                sandbox.svgModule(badCoord, 20, 10, style, '#111827'),
                '',
                `svgModule should return empty string for x=${String(badCoord)} (${style.qrStyle})`,
            );
            assert.equal(
                sandbox.svgModule(10, badCoord, 10, style, '#111827'),
                '',
                `svgModule should return empty string for y=${String(badCoord)} (${style.qrStyle})`,
            );
        }
    }
});

test('svgModule returns empty string for zero, negative, or non-finite cellSize', () => {
    const sandbox = loadSandbox();
    for (const badSize of [0, -5, NaN, Infinity, -Infinity, undefined, null]) {
        assert.equal(
            sandbox.svgModule(10, 20, badSize, { qrStyle: 'square' }, '#111827'),
            '',
            `svgModule should return empty string for cellSize=${String(badSize)}`,
        );
    }
});

test('svgModule preserves valid coordinates and cellSize identically', () => {
    const sandbox = loadSandbox();
    assert.equal(
        sandbox.svgModule(0, 0, 10, { qrStyle: 'square', moduleScale: 0.8 }, '#000000'),
        '<rect x="1" y="1" width="8" height="8" fill="#000000"/>',
    );
    assert.equal(
        sandbox.svgModule(10, 20, 10, { qrStyle: 'dots', moduleScale: 1 }, '#111827'),
        '<circle cx="15" cy="25" r="5" fill="#111827"/>',
    );
    assert.equal(
        sandbox.svgModule(0, 0, 10, { qrStyle: 'rounded', moduleScale: 0.9 }, '#000000'),
        '<rect x="0.5" y="0.5" width="9" height="9" rx="2.52" ry="2.52" fill="#000000"/>',
    );
    assert.equal(
        sandbox.svgModule(0, 0, 10, { qrStyle: 'classy', moduleScale: 0.9 }, '#000000'),
        '<rect x="0.5" y="0.5" width="9" height="9" rx="4.32" ry="4.32" fill="#000000"/>',
    );
});
