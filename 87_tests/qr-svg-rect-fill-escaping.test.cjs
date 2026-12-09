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
        [
            section('function trimNumber(', 'function svgCircle('),
        ].join('\n'),
        sandbox,
    );
    return sandbox;
}

test('svgRect escapes XML special characters in fill attribute', () => {
    const sandbox = loadSandbox();
    assert.equal(
        sandbox.svgRect(0, 0, 20, 20, 0, '#000" onload="alert(1)&<>\''),
        '<rect x="0" y="0" width="20" height="20" fill="#000&quot; onload=&quot;alert(1)&amp;&lt;&gt;&apos;"/>',
    );
});

test('svgRect handles null, undefined, and non-string fill safely', () => {
    const sandbox = loadSandbox();
    for (const badFill of [null, undefined, 123, {}]) {
        assert.equal(
            sandbox.svgRect(0, 0, 20, 20, 0, badFill),
            '<rect x="0" y="0" width="20" height="20" fill=""/>',
        );
    }
});

test('svgRect preserves valid hex and gradient fill values identically', () => {
    const sandbox = loadSandbox();
    assert.equal(
        sandbox.svgRect(0, 0, 30, 40, 0, '#111827'),
        '<rect x="0" y="0" width="30" height="40" fill="#111827"/>',
    );
    assert.equal(
        sandbox.svgRect(10, 10, 20, 20, 4, 'url(#qrGradient)'),
        '<rect x="10" y="10" width="20" height="20" rx="4" ry="4" fill="url(#qrGradient)"/>',
    );
});
