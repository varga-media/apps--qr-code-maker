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

function loadCenterDecorationSandbox() {
    const sandbox = vm.createContext({
        Math,
        Number,
    });
    vm.runInContext(
        [
            section('function hasValidLogoDimensions(', 'function normalizeHexColor('),
            section('function getCenterDecoration(', 'function cellIntersectsRect('),
        ].join('\n'),
        sandbox,
    );
    return sandbox;
}

test('getCenterDecoration returns null for null, undefined, or non-object options without throwing', () => {
    const sandbox = loadCenterDecorationSandbox();
    assert.equal(sandbox.getCenterDecoration(500, null), null);
    assert.equal(sandbox.getCenterDecoration(500, undefined), null);
    assert.equal(sandbox.getCenterDecoration(500, 'invalid'), null);
    assert.equal(sandbox.getCenterDecoration(500, 42), null);
});

test('getCenterDecoration happy path computes geometry for valid logo, badge, and empty options', () => {
    const sandbox = loadCenterDecorationSandbox();

    const logoDeco = sandbox.getCenterDecoration(500, {
        logo: { naturalWidth: 200, naturalHeight: 100 },
        useBadge: false,
        logoSize: 0.2,
    });
    assert.deepEqual(JSON.parse(JSON.stringify(logoDeco)), {
        x: 200,
        y: 225,
        w: 100,
        h: 50,
        radius: 17.5,
        matte: { x: 191, y: 216, w: 118, h: 68 },
    });

    const badgeDeco = sandbox.getCenterDecoration(500, {
        logo: null,
        useBadge: true,
        logoSize: 0.2,
    });
    assert.deepEqual(JSON.parse(JSON.stringify(badgeDeco)), {
        x: 200,
        y: 200,
        w: 100,
        h: 100,
        radius: 17.5,
        matte: { x: 191, y: 191, w: 118, h: 118 },
    });

    assert.equal(
        sandbox.getCenterDecoration(500, { logo: null, useBadge: false, logoSize: 0.2 }),
        null,
    );
});
