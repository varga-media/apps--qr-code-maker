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
            section('function trimNumber(', 'function svgModule('),
        ].join('\n'),
        sandbox,
    );
    return sandbox;
}

test('svgCircle escapes XML special characters in fill attribute', () => {
    const sandbox = loadSandbox();
    assert.equal(
        sandbox.svgCircle(10, 10, 5, '#000" onload="alert(1)&<>\''),
        '<circle cx="10" cy="10" r="5" fill="#000&quot; onload=&quot;alert(1)&amp;&lt;&gt;&apos;"/>',
    );
});

test('svgCircle handles null, undefined, and non-string fill safely', () => {
    const sandbox = loadSandbox();
    for (const badFill of [null, undefined, 123, {}]) {
        assert.equal(
            sandbox.svgCircle(10, 10, 5, badFill),
            '<circle cx="10" cy="10" r="5" fill=""/>',
        );
    }
});

test('svgCircle preserves valid hex and gradient fill values identically', () => {
    const sandbox = loadSandbox();
    assert.equal(
        sandbox.svgCircle(10, 20, 5, '#111827'),
        '<circle cx="10" cy="20" r="5" fill="#111827"/>',
    );
    assert.equal(
        sandbox.svgCircle(12.5, 12.5, 4, 'url(#qrGradient)'),
        '<circle cx="12.5" cy="12.5" r="4" fill="url(#qrGradient)"/>',
    );
});
