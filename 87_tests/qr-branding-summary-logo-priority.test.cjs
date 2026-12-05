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

function makeElement(extra = {}) {
    const classes = new Set();
    const attrs = new Map();
    return {
        value: '',
        checked: false,
        disabled: false,
        hidden: false,
        textContent: '',
        dataset: {},
        classList: {
            add(name) { classes.add(name); },
            remove(name) { classes.delete(name); },
            toggle(name, force) {
                if (force === undefined) {
                    if (classes.has(name)) classes.delete(name);
                    else classes.add(name);
                } else if (force) {
                    classes.add(name);
                } else {
                    classes.delete(name);
                }
            },
            contains(name) { return classes.has(name); },
        },
        setAttribute(k, v) { attrs.set(k, v); },
        getAttribute(k) { return attrs.get(k); },
        ...extra,
    };
}

function loadBrandingContext({
    logoChecked = false,
    uploadedLogo = null,
    useBadgeChecked = true,
    badgeValue = 'LINK',
} = {}) {
    const tabNames = ['link', 'wifi'];
    const tabs = tabNames.map(name => makeElement({ dataset: { tab: name } }));
    const panels = new Map(tabNames.map(name => [`${name}Tab`, makeElement()]));
    const logoEnabled = makeElement({ checked: logoChecked });
    const logoOptions = makeElement({ hidden: !logoChecked });
    const logoInput = makeElement({ disabled: !logoChecked });
    const logoSize = makeElement({ disabled: !logoChecked });
    const useBadge = makeElement({ checked: useBadgeChecked });
    const badgeText = makeElement({ value: badgeValue });
    const brandingSummary = makeElement();
    const eccLevel = makeElement({ value: 'auto' });
    const eccNote = makeElement({ hidden: true });
    const moreTypesMenu = makeElement({ hidden: true });
    const moreTypesBtn = makeElement();
    const moreTypesLabel = makeElement({ textContent: 'Mehr' });

    const sandbox = vm.createContext({
        TYPE_LABELS: { link: 'Link', wifi: 'WLAN' },
        MENU_TYPE_LABELS: {},
        PRIMARY_TYPES: ['link', 'wifi', 'text'],
        currentTab: 'link',
        uploadedLogo,
        logoEnabled,
        logoOptions,
        logoInput,
        logoSize,
        useBadge,
        badgeText,
        brandingSummary,
        eccLevel,
        eccNote,
        moreTypesMenu,
        moreTypesBtn,
        moreTypesLabel,
        document: {
            querySelectorAll(selector) {
                if (selector === '.tab') return tabs;
                if (selector === '.tab-content') return Array.from(panels.values());
                return [];
            },
            getElementById(id) {
                return panels.get(id) || null;
            },
        },
        clearError() {},
        scheduleRender() {},
    });

    vm.runInContext(
        section('function closeMoreMenu(', 'function initTabs(') +
        section('function updateLogoState(', 'function updateEccNote(') +
        section('function updateEccNote(', '// --- Type Auto-Detection'),
        sandbox,
    );

    return {
        sandbox,
        logoEnabled,
        useBadge,
        badgeText,
        brandingSummary,
        tabByName: Object.fromEntries(tabs.map(t => [t.dataset.tab, t])),
    };
}

test('updateBrandingSummary suppresses badge label when an active logo replaces the center badge', () => {
    const ctx = loadBrandingContext({
        logoChecked: true,
        uploadedLogo: { naturalWidth: 128, naturalHeight: 128 },
        useBadgeChecked: true,
        badgeValue: 'LINK',
    });

    ctx.sandbox.updateLogoState();
    assert.equal(ctx.brandingSummary.textContent, 'Logo aktiv');

    ctx.sandbox.activateTab(ctx.tabByName.wifi);
    assert.equal(ctx.brandingSummary.textContent, 'Logo aktiv');
});

test('updateBrandingSummary shows badge or Aus when no active logo overrides it (happy path)', () => {
    const ctx = loadBrandingContext({
        logoChecked: true,
        uploadedLogo: null,
        useBadgeChecked: true,
        badgeValue: 'vip',
    });

    ctx.sandbox.updateBrandingSummary();
    assert.equal(ctx.brandingSummary.textContent, 'Badge "VIP"');

    ctx.useBadge.checked = false;
    ctx.sandbox.updateBrandingSummary();
    assert.equal(ctx.brandingSummary.textContent, 'Aus');

    ctx.sandbox.uploadedLogo = { naturalWidth: 64, naturalHeight: 64 };
    ctx.sandbox.updateBrandingSummary();
    assert.equal(ctx.brandingSummary.textContent, 'Logo aktiv');
});
