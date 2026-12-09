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
        section('function trimNumber(', 'function buildSvg('),
        sandbox,
    );
    return sandbox;
}

test('svgFinder returns empty string for non-finite x or y coordinates', () => {
    const sandbox = loadSandbox();
    const styles = [{ finderStyle: 'square' }, { finderStyle: 'rounded' }, { finderStyle: 'circle' }];
    for (const style of styles) {
        for (const badCoord of [NaN, Infinity, -Infinity, undefined, null]) {
            assert.equal(
                sandbox.svgFinder(badCoord, 10, 70, style, '#111827', '#ffffff'),
                '',
                `svgFinder should return empty string for x=${String(badCoord)} (${style.finderStyle})`,
            );
            assert.equal(
                sandbox.svgFinder(10, badCoord, 70, style, '#111827', '#ffffff'),
                '',
                `svgFinder should return empty string for y=${String(badCoord)} (${style.finderStyle})`,
            );
        }
    }
});

test('svgFinder returns empty string for zero, negative, or non-finite size', () => {
    const sandbox = loadSandbox();
    const styles = [{ finderStyle: 'square' }, { finderStyle: 'rounded' }, { finderStyle: 'circle' }];
    for (const style of styles) {
        for (const badSize of [0, -70, NaN, Infinity, -Infinity, undefined, null]) {
            assert.equal(
                sandbox.svgFinder(10, 20, badSize, style, '#111827', '#ffffff'),
                '',
                `svgFinder should return empty string for size=${String(badSize)} (${style.finderStyle})`,
            );
        }
    }
});

test('svgFinder preserves valid coordinates and size identically', () => {
    const sandbox = loadSandbox();
    assert.equal(
        sandbox.svgFinder(0, 0, 70, { finderStyle: 'square' }, '#000000', '#ffffff'),
        '<rect x="0" y="0" width="70" height="70" fill="#000000"/>' +
        '<rect x="10" y="10" width="50" height="50" fill="#ffffff"/>' +
        '<rect x="20" y="20" width="30" height="30" fill="#000000"/>',
    );
    assert.equal(
        sandbox.svgFinder(0, 0, 70, { finderStyle: 'rounded' }, '#000000', '#ffffff'),
        '<rect x="0" y="0" width="70" height="70" rx="12.6" ry="12.6" fill="#000000"/>' +
        '<rect x="10" y="10" width="50" height="50" rx="12.6" ry="12.6" fill="#ffffff"/>' +
        '<rect x="20" y="20" width="30" height="30" rx="8.82" ry="8.82" fill="#000000"/>',
    );
    assert.equal(
        sandbox.svgFinder(0, 0, 70, { finderStyle: 'circle' }, '#000000', '#ffffff'),
        '<circle cx="35" cy="35" r="35" fill="#000000"/>' +
        '<circle cx="35" cy="35" r="25" fill="#ffffff"/>' +
        '<circle cx="35" cy="35" r="15" fill="#000000"/>',
    );
});
