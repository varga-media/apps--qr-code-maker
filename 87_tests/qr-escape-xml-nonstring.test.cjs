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

function loadEscapeXmlSandbox() {
    const sandbox = vm.createContext({});
    vm.runInContext(
        section('function escapeXml(', '// --- File Upload Validation ---'),
        sandbox,
    );
    return sandbox;
}

test('escapeXml returns empty string for non-string values instead of stringifying or throwing', () => {
    const { escapeXml } = loadEscapeXmlSandbox();
    assert.equal(escapeXml(null), '');
    assert.equal(escapeXml(undefined), '');
    assert.equal(escapeXml(123), '');
    assert.equal(escapeXml({}), '');
    assert.equal(escapeXml(Object.create(null)), '');
});

test('escapeXml happy path escapes XML entities, replaces invalid XML chars, and preserves empty string', () => {
    const { escapeXml } = loadEscapeXmlSandbox();
    assert.equal(escapeXml(''), '');
    assert.equal(escapeXml('QR & <"tag"> \'ok\''), 'QR &amp; &lt;&quot;tag&quot;&gt; &apos;ok&apos;');
    assert.equal(escapeXml('a\u0000b\uD800c'), 'a\uFFFDb\uFFFDc');
});
