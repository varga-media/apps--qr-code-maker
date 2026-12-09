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

function loadUpdateLogoState(logoEnabled, logoOptions, logoInput, logoSize) {
    let brandingCalls = 0;
    let eccCalls = 0;
    const sandbox = vm.createContext({
        logoEnabled,
        logoOptions,
        logoInput,
        logoSize,
        updateBrandingSummary: () => { brandingCalls += 1; },
        updateEccNote: () => { eccCalls += 1; },
    });
    vm.runInContext(
        section('function updateLogoState(', 'function updateBrandingSummary('),
        sandbox,
    );
    return {
        updateLogoState: sandbox.updateLogoState,
        getCalls: () => ({ brandingCalls, eccCalls }),
    };
}

test('updateLogoState handles missing DOM elements without throwing', () => {
    const cases = [
        [null, null, null, null],
        [undefined, undefined, undefined, undefined],
        [null, { hidden: false }, { disabled: false }, { disabled: false }],
        [{ checked: true }, null, { disabled: true }, { disabled: true }],
        [{ checked: true }, { hidden: true }, null, { disabled: true }],
        [{ checked: true }, { hidden: true }, { disabled: true }, null],
    ];

    for (const [logoEnabled, logoOptions, logoInput, logoSize] of cases) {
        const { updateLogoState, getCalls } = loadUpdateLogoState(
            logoEnabled,
            logoOptions,
            logoInput,
            logoSize,
        );
        assert.doesNotThrow(() => {
            updateLogoState();
        });
        assert.deepEqual(getCalls(), { brandingCalls: 1, eccCalls: 1 });
        const expectedDisabled = !Boolean(logoEnabled?.checked);
        if (logoOptions) assert.equal(logoOptions.hidden, expectedDisabled);
        if (logoInput) assert.equal(logoInput.disabled, expectedDisabled);
        if (logoSize) assert.equal(logoSize.disabled, expectedDisabled);
    }
});

test('updateLogoState preserves valid enabled and disabled states', () => {
    const logoOptions = { hidden: true };
    const logoInput = { disabled: true };
    const logoSize = { disabled: true };

    const enabledHarness = loadUpdateLogoState({ checked: true }, logoOptions, logoInput, logoSize);
    enabledHarness.updateLogoState();
    assert.equal(logoOptions.hidden, false);
    assert.equal(logoInput.disabled, false);
    assert.equal(logoSize.disabled, false);
    assert.deepEqual(enabledHarness.getCalls(), { brandingCalls: 1, eccCalls: 1 });

    const disabledHarness = loadUpdateLogoState({ checked: false }, logoOptions, logoInput, logoSize);
    disabledHarness.updateLogoState();
    assert.equal(logoOptions.hidden, true);
    assert.equal(logoInput.disabled, true);
    assert.equal(logoSize.disabled, true);
    assert.deepEqual(disabledHarness.getCalls(), { brandingCalls: 1, eccCalls: 1 });
});
