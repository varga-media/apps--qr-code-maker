const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const section = (startMarker, endMarker) => {
    const start = source.indexOf(startMarker);
    const end = source.indexOf(endMarker, start + startMarker.length);
    assert.notEqual(start, -1);
    assert.notEqual(end, -1);
    return source.slice(start, end);
};

function loadEps() {
    const sandbox = vm.createContext({});
    vm.runInContext(
        section('function readNumber(', 'function escapeWifiField(') +
        section('function normalizeHexColor(', 'function readNumber(') +
        section('function hasValidLogoDimensions(', 'function normalizeHexColor(') +
        section('function getCenterDecoration(', 'function cellIntersectsRect(') +
        section('function isFinderZone(', 'function drawModule(') +
        section('function trimNumber(', 'function svgRect(') +
        section('function hexToRgb(', 'function buildPdfBlob('), sandbox,
    );
    return sandbox;
}

const qr = { getModuleCount: () => 21, isDark: () => false };

test('EPS export includes the enabled center badge and keeps the undecorated output unchanged', () => {
    const { buildEps } = loadEps();
    const options = { outputSize: 512, quietZone: 4, moduleScale: 0.92, fgColor: '#111827', bgColor: '#ffffff', useBadge: true, badgeText: 'QR' };
    const decorated = buildEps(qr, options);
    assert.match(decorated, /\(QR\).*show/);
    assert.match(decorated, /Helvetica-Bold/);
    assert.doesNotMatch(buildEps(qr, { ...options, useBadge: false }), /\(QR\).*show/);
    assert.doesNotMatch(buildEps(qr, { ...options, logo: { naturalWidth: 40, naturalHeight: 20 } }), /\(QR\).*show/);
    assert.match(buildEps(qr, { ...options, badgeText: 'A(B)\\' }), /\(A\\\(B\\\)\\\\\).*show/);
    assert.match(buildEps(qr, { ...options, badgeText: 'Ä' }), /\(\?\).*show/);
});
