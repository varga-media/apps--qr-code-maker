'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const scriptSource = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
const limit = 5 * 1024 * 1024;

function section(startMarker, endMarker) {
    const start = scriptSource.indexOf(startMarker);
    const end = scriptSource.indexOf(endMarker, start + startMarker.length);
    assert.notEqual(start, -1, `Missing start marker: ${startMarker}`);
    assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
    return scriptSource.slice(start, end);
}

const sandbox = vm.createContext({
    MAX_FILE_SIZE: limit,
    ALLOWED_IMAGE_TYPES: ['image/png', 'image/jpeg', 'image/gif', 'image/webp'],
});
vm.runInContext(section('function formatByteCount(', 'function validateImageDimensions('), sandbox);

function validateSize(size) {
    return sandbox.validateImageFile({ size, type: 'image/png' });
}

test('image size formatter accepts a file exactly at the 5 MiB limit', () => {
    const result = validateSize(limit);
    assert.equal(result.valid, true);
    assert.equal(result.error, null);
});

test('image size error reports the exact byte count one byte above the limit', () => {
    const result = validateSize(limit + 1);
    assert.equal(result.valid, false);
    assert.match(result.error, /Maximum: 5 MiB\.$/);
    const displayedCount = result.error.match(/\((.+) Bytes\)/)?.[1];
    assert.ok(displayedCount, result.error);
    assert.equal(Number(displayedCount.replace(/\D/g, '')), limit + 1);
});

test('image size validation handles zero, negative, NaN, infinity, null, and undefined', () => {
    for (const size of [0, -1, NaN, Infinity, null, undefined]) {
        const result = validateSize(size);
        assert.equal(result.valid, false, `Expected ${String(size)} to be rejected`);
        assert.equal(result.error, 'Ungueltige oder leere Datei.');
    }
    assert.equal(sandbox.validateImageFile(null).error, 'Keine Datei ausgewaehlt.');
});

test('image size formatting remains finite and non-exponential for a very large finite value', () => {
    const result = validateSize(Number.MAX_VALUE);
    assert.equal(result.valid, false);
    const displayedCount = result.error.match(/\((.+) Bytes\)/)?.[1];
    assert.ok(displayedCount, result.error);
    assert.equal(displayedCount.replace(/\D/g, '').length, 309);
    assert.doesNotMatch(displayedCount, /e[+-]?\d+/i);
});

test('download timestamp pads ordinary years and signs extended years', () => {
    let fixedDate;
    const timestampSandbox = vm.createContext({
        Date: function DateStub() { return fixedDate; },
    });
    vm.runInContext(
        section('function getTimestampSuffix(', "downloadBtn.addEventListener('click'"),
        timestampSandbox,
    );

    for (const [year, expected] of [
        [7, '00070102-030405'],
        [-1, '-0000010102-030405'],
        [10000, '+0100000102-030405'],
    ]) {
        const date = new Date(0);
        date.setFullYear(year, 0, 2);
        date.setHours(3, 4, 5, 0);
        fixedDate = date;
        assert.equal(timestampSandbox.getTimestampSuffix(), expected, `year=${year}`);
    }
});
