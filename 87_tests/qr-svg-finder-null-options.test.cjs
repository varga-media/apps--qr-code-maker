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
        section('function trimNumber(', 'function svgModule(') +
        section('function svgFinder(', 'function buildSvg('),
        sandbox,
    );
    return sandbox;
}

test('svgFinder handles null, undefined, or primitive options without throwing TypeError', () => {
    const sandbox = loadSandbox();
    const expected = [
        '<rect x="0" y="0" width="70" height="70" fill="#111827"/>',
        '<rect x="10" y="10" width="50" height="50" fill="#ffffff"/>',
        '<rect x="20" y="20" width="30" height="30" fill="#111827"/>',
    ].join('');

    for (const badOptions of [null, undefined, 'circle', 42, false, {}]) {
        assert.equal(
            sandbox.svgFinder(0, 0, 70, badOptions, '#111827', '#ffffff'),
            expected,
            String(badOptions),
        );
    }
});

test('svgFinder preserves valid square, rounded, and circle finder styles', () => {
    const sandbox = loadSandbox();

    assert.equal(
        sandbox.svgFinder(0, 0, 70, { finderStyle: 'square' }, '#000000', '#ffffff'),
        [
            '<rect x="0" y="0" width="70" height="70" fill="#000000"/>',
            '<rect x="10" y="10" width="50" height="50" fill="#ffffff"/>',
            '<rect x="20" y="20" width="30" height="30" fill="#000000"/>',
        ].join(''),
    );

    assert.equal(
        sandbox.svgFinder(0, 0, 70, { finderStyle: 'rounded' }, '#000000', '#ffffff'),
        [
            '<rect x="0" y="0" width="70" height="70" rx="12.6" ry="12.6" fill="#000000"/>',
            '<rect x="10" y="10" width="50" height="50" rx="12.6" ry="12.6" fill="#ffffff"/>',
            '<rect x="20" y="20" width="30" height="30" rx="8.82" ry="8.82" fill="#000000"/>',
        ].join(''),
    );

    assert.equal(
        sandbox.svgFinder(0, 0, 70, { finderStyle: 'circle' }, '#000000', '#ffffff'),
        [
            '<circle cx="35" cy="35" r="35" fill="#000000"/>',
            '<circle cx="35" cy="35" r="25" fill="#ffffff"/>',
            '<circle cx="35" cy="35" r="15" fill="#000000"/>',
        ].join(''),
    );
});
