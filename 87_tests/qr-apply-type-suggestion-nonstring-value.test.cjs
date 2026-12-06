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

function loadApplyTypeSuggestionSandbox(initialTarget) {
    const activatedTabs = [];
    let charCountUpdated = 0;
    const sandbox = vm.createContext({
        suggestionTarget: initialTarget,
        phoneNumber: { value: 'initial-phone' },
        emailTo: { value: 'initial-email' },
        emailSubject: { value: 'initial-subject' },
        emailBody: { value: 'initial-body' },
        customPayload: { value: 'initial-custom' },
        qrText: { value: 'initial-qr' },
        typeSuggestion: { hidden: false },
        document: {
            querySelector(selector) {
                return { selector };
            },
        },
        updateCharacterCount() {
            charCountUpdated += 1;
        },
        activateTab(tabEl) {
            activatedTabs.push(tabEl);
        },
    });
    vm.runInContext(
        section('function applyTypeSuggestion() {', '// --- Settings Persistence'),
        sandbox,
    );
    return { sandbox, activatedTabs, getCharCountUpdated: () => charCountUpdated };
}

test('applyTypeSuggestion handles null, undefined, and non-string value for phone target without throwing', () => {
    for (const badValue of [null, undefined, 12345, {}]) {
        const { sandbox, activatedTabs, getCharCountUpdated } = loadApplyTypeSuggestionSandbox({
            target: 'phone',
            value: badValue,
        });
        sandbox.applyTypeSuggestion();
        assert.equal(sandbox.phoneNumber.value, '', String(badValue));
        assert.equal(sandbox.qrText.value, '');
        assert.equal(sandbox.typeSuggestion.hidden, true);
        assert.equal(sandbox.suggestionTarget, null);
        assert.equal(getCharCountUpdated(), 1);
        assert.deepEqual(activatedTabs, [{ selector: '.tab[data-tab="phone"]' }]);
    }
});

test('applyTypeSuggestion handles null, undefined, and non-string value for email target without throwing', () => {
    for (const badValue of [null, undefined, 12345, {}]) {
        const { sandbox, activatedTabs } = loadApplyTypeSuggestionSandbox({
            target: 'email',
            value: badValue,
        });
        sandbox.applyTypeSuggestion();
        assert.equal(sandbox.emailTo.value, '', String(badValue));
        assert.equal(sandbox.emailSubject.value, '');
        assert.equal(sandbox.emailBody.value, '');
        assert.deepEqual(activatedTabs, [{ selector: '.tab[data-tab="email"]' }]);
    }
});

test('applyTypeSuggestion normalizes non-string value to empty string for custom/more target', () => {
    for (const badValue of [null, undefined, 12345, {}]) {
        const { sandbox, activatedTabs } = loadApplyTypeSuggestionSandbox({
            target: 'more',
            value: badValue,
        });
        sandbox.applyTypeSuggestion();
        assert.equal(sandbox.customPayload.value, '', String(badValue));
        assert.deepEqual(activatedTabs, [{ selector: '.tab[data-tab="more"]' }]);
    }
});

test('applyTypeSuggestion preserves valid string values for phone, email, and more targets', () => {
    const phoneCtx = loadApplyTypeSuggestionSandbox({ target: 'phone', value: 'tel:+49123456789' });
    phoneCtx.sandbox.applyTypeSuggestion();
    assert.equal(phoneCtx.sandbox.phoneNumber.value, '+49123456789');

    const emailCtx = loadApplyTypeSuggestionSandbox({ target: 'email', value: 'mailto:user@example.com' });
    emailCtx.sandbox.applyTypeSuggestion();
    assert.equal(emailCtx.sandbox.emailTo.value, 'user@example.com');
    assert.equal(emailCtx.sandbox.emailSubject.value, '');
    assert.equal(emailCtx.sandbox.emailBody.value, '');

    const moreCtx = loadApplyTypeSuggestionSandbox({ target: 'more', value: 'WIFI:T:WPA;S:Net;P:Pass;;' });
    moreCtx.sandbox.applyTypeSuggestion();
    assert.equal(moreCtx.sandbox.customPayload.value, 'WIFI:T:WPA;S:Net;P:Pass;;');
});
