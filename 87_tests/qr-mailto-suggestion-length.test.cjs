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

function loadSuggestionContext() {
    const activated = [];
    const tabs = {
        email: { dataset: { tab: 'email' } },
        phone: { dataset: { tab: 'phone' } },
        more: { dataset: { tab: 'more' } },
    };
    const qrText = { value: '' };
    const emailTo = { value: '' };
    const emailSubject = { value: '' };
    const emailBody = { value: '' };
    const phoneNumber = { value: '' };
    const customPayload = { value: '' };
    const typeSuggestion = { hidden: true };
    const typeSuggestionText = { textContent: '' };

    const sandbox = vm.createContext({
        qrText,
        emailTo,
        emailSubject,
        emailBody,
        phoneNumber,
        customPayload,
        typeSuggestion,
        typeSuggestionText,
        document: {
            querySelector: selector => {
                const match = /data-tab="([^"]+)"/.exec(selector);
                return match ? tabs[match[1]] || null : null;
            },
        },
        updateCharacterCount() {},
        activateTab(tab) {
            activated.push(tab?.dataset?.tab || null);
        },
        encodeURIComponent,
    });

    vm.runInContext(
        section('function wellFormedText(', 'function isValidIpv6Literal(') +
        section('function getEmailInput(', 'function getSmsInput(') +
        section('// --- Type Auto-Detection', '// --- Settings Persistence'),
        sandbox,
    );

    return {
        sandbox,
        activated,
        qrText,
        emailTo,
        customPayload,
        typeSuggestion,
    };
}

test('overlong mailto (>254 chars) routes to custom tab so applyTypeSuggestion preserves the payload', () => {
    const ctx = loadSuggestionContext();
    const overlongAddr = `${'a'.repeat(243)}@example.com`; // 255 chars (> 254 limit in getEmailInput)
    assert.equal(overlongAddr.length, 255);
    const uri = `mailto:${overlongAddr}`;

    ctx.qrText.value = uri;
    ctx.sandbox.updateTypeSuggestion();
    assert.equal(ctx.typeSuggestion.hidden, false);

    ctx.sandbox.applyTypeSuggestion();
    assert.deepEqual(ctx.activated, ['more']);
    assert.equal(ctx.customPayload.value, uri);
    assert.equal(ctx.emailTo.value, '');
});

test('254-char mailto address still routes to email tab and round-trips through getEmailInput (happy path)', () => {
    const ctx = loadSuggestionContext();
    // 254 chars (exact total limit in getEmailInput) with a 64-char local part (RFC 5321 limit)
    // and a domain built from labels of at most 63 characters.
    const maxAddr = `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(57)}.com`;
    assert.equal(maxAddr.length, 254);

    ctx.qrText.value = `mailto:${maxAddr}`;
    ctx.sandbox.updateTypeSuggestion();
    assert.equal(ctx.typeSuggestion.hidden, false);

    ctx.sandbox.applyTypeSuggestion();
    assert.deepEqual(ctx.activated, ['email']);
    assert.equal(ctx.emailTo.value, maxAddr);
    assert.equal(ctx.customPayload.value, '');
    assert.equal(ctx.sandbox.getEmailInput().payload, `mailto:${encodeURIComponent(maxAddr)}`);
});
