const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const nginx = fs.readFileSync(path.join(root, 'nginx.conf'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('mutable application assets are revalidated instead of cached as immutable', () => {
    for (const asset of ['script.js', 'styles.css']) {
        assert.match(html, new RegExp(`${asset}(?:\\?[^"']*)?["']`));
    }
    const start = nginx.indexOf(String.raw`location ~* \.(css|js`);
    const end = nginx.indexOf('\n    }', start);
    assert.notEqual(start, -1, 'expected a CSS and JavaScript asset location');
    const assetLocation = nginx.slice(start, end);
    assert.doesNotMatch(assetLocation, /expires\s+7d/);
    assert.doesNotMatch(assetLocation, /immutable/);
    assert.match(assetLocation, /Cache-Control "no-cache"/);
});
