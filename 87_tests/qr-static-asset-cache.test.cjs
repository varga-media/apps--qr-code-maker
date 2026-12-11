const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const nginx = fs.readFileSync(path.join(root, 'nginx.conf'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function locationBlock(marker) {
    const start = nginx.indexOf(marker);
    const end = nginx.indexOf('\n    }', start);
    assert.notEqual(start, -1, `expected location ${marker}`);
    assert.notEqual(end, -1, `expected closing brace for ${marker}`);
    return nginx.slice(start, end);
}

test('mutable application assets are revalidated instead of cached as immutable', () => {
    for (const asset of ['script.js', 'styles.css']) {
        assert.match(html, new RegExp(`${asset}(?:\\?[^"']*)?["']`));
    }
    const assetLocation = locationBlock(String.raw`location ~* \.(css|js`);
    assert.doesNotMatch(assetLocation, /expires\s+7d/);
    assert.doesNotMatch(assetLocation, /immutable/);
    assert.match(assetLocation, /Cache-Control "no-cache"/);
});

test('failed mutable-asset responses still require revalidation', () => {
    const assetLocation = locationBlock(String.raw`location ~* \.(css|js`);
    assert.match(assetLocation, /add_header\s+Cache-Control\s+"no-cache"\s+always;/);
});

test('image cache lifetime stays explicitly bounded', () => {
    const imageLocation = locationBlock(String.raw`location ~* \.(png|jpg`);
    assert.match(imageLocation, /expires\s+30d;/);
    assert.match(imageLocation, /add_header\s+Cache-Control\s+"public";/);
    assert.doesNotMatch(imageLocation, /immutable/);
});

test('health responses remain non-cacheable', () => {
    const healthLocation = locationBlock('location = /health');
    assert.match(healthLocation, /add_header\s+Cache-Control\s+"no-store"\s+always;/);
});
