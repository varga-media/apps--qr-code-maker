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

function loadTabBrandingContext({ useBadgeChecked = true } = {}) {
    const tabNames = ['link', 'wifi', 'email', 'vcard'];
    const tabs = tabNames.map(name => makeElement({ dataset: { tab: name } }));
    const panels = new Map(tabNames.map(name => [`${name}Tab`, makeElement()]));
    const badgeText = makeElement({ value: 'LINK' });
    const useBadge = makeElement({ checked: useBadgeChecked });
    const logoEnabled = makeElement({ checked: false });
    const brandingSummary = makeElement({ textContent: useBadgeChecked ? 'Badge "LINK"' : 'Aus' });
    const moreTypesMenu = makeElement({ hidden: true });
    const moreTypesBtn = makeElement();
    const moreTypesLabel = makeElement({ textContent: 'Mehr' });

    const sandbox = vm.createContext({
        TYPE_LABELS: { link: 'Link', wifi: 'WLAN', email: 'E-Mail', vcard: 'vCard' },
        MENU_TYPE_LABELS: { email: 'E-Mail', vcard: 'vCard' },
        PRIMARY_TYPES: ['link', 'wifi', 'text'],
        currentTab: 'link',
        uploadedLogo: null,
        badgeText,
        useBadge,
        logoEnabled,
        brandingSummary,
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
        section('function updateBrandingSummary(', 'function updateEccNote('),
        sandbox,
    );

    const tabByName = Object.fromEntries(tabs.map(t => [t.dataset.tab, t]));
    return { sandbox, tabByName, badgeText, brandingSummary, moreTypesLabel };
}

test('activateTab keeps brandingSummary synchronized with the new tab badgeText', () => {
    const { sandbox, tabByName, badgeText, brandingSummary, moreTypesLabel } = loadTabBrandingContext();

    sandbox.activateTab(tabByName.wifi);
    assert.equal(badgeText.value, 'WLAN');
    assert.equal(brandingSummary.textContent, 'Badge "WLAN"');

    sandbox.activateTab(tabByName.vcard);
    assert.equal(badgeText.value, 'VCARD');
    assert.equal(brandingSummary.textContent, 'Badge "VCARD"');
    assert.equal(moreTypesLabel.textContent, 'vCard');
});

test('activateTab keeps brandingSummary as Aus when badge and logo are disabled', () => {
    const { sandbox, tabByName, badgeText, brandingSummary } = loadTabBrandingContext({ useBadgeChecked: false });

    sandbox.activateTab(tabByName.email);
    assert.equal(badgeText.value, 'E-MAIL');
    assert.equal(brandingSummary.textContent, 'Aus');
});
