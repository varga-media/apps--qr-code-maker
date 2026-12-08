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

function loadCellIntersectsRectSandbox() {
    const sandbox = vm.createContext({});
    vm.runInContext(
        section('function cellIntersectsRect(', 'function isFinderZone('),
        sandbox,
    );
    return sandbox;
}

test('cellIntersectsRect returns false for non-positive or non-finite cellSize and rect dimensions', () => {
    const { cellIntersectsRect } = loadCellIntersectsRectSandbox();
    const validRect = { x: 0, y: 0, w: 20, h: 20 };

    assert.equal(cellIntersectsRect(10, 10, 0, validRect), false);
    assert.equal(cellIntersectsRect(10, 10, -5, validRect), false);
    assert.equal(cellIntersectsRect(10, 10, Number.NaN, validRect), false);
    assert.equal(cellIntersectsRect(10, 10, Number.POSITIVE_INFINITY, validRect), false);

    assert.equal(cellIntersectsRect(5, 5, 10, { x: 10, y: 10, w: 0, h: 10 }), false);
    assert.equal(cellIntersectsRect(5, 5, 10, { x: 10, y: 10, w: 10, h: 0 }), false);
    assert.equal(cellIntersectsRect(5, 5, 10, { x: 10, y: 10, w: -2, h: -2 }), false);
    assert.equal(cellIntersectsRect(5, 5, 10, { x: Number.NaN, y: 10, w: 10, h: 10 }), false);

    assert.equal(cellIntersectsRect(Number.NaN, 10, 5, validRect), false);
    assert.equal(cellIntersectsRect(10, Number.POSITIVE_INFINITY, 5, validRect), false);
    assert.equal(cellIntersectsRect(10, 10, 5, null), false);
    assert.equal(cellIntersectsRect(10, 10, 5, undefined), false);
    assert.equal(cellIntersectsRect(10, 10, 5, 'invalid'), false);
});

test('cellIntersectsRect preserves valid intersection and non-intersection behavior', () => {
    const { cellIntersectsRect } = loadCellIntersectsRectSandbox();
    const rect = { x: 10, y: 10, w: 20, h: 20 };

    assert.equal(cellIntersectsRect(15, 15, 4, rect), true);
    assert.equal(cellIntersectsRect(8, 8, 4, rect), true);
    assert.equal(cellIntersectsRect(28, 28, 4, rect), true);

    assert.equal(cellIntersectsRect(6, 15, 4, rect), false);
    assert.equal(cellIntersectsRect(30, 15, 4, rect), false);
    assert.equal(cellIntersectsRect(15, 6, 4, rect), false);
    assert.equal(cellIntersectsRect(15, 30, 4, rect), false);
});
