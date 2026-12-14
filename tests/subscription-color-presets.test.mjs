import assert from 'node:assert/strict'
import test from 'node:test'

import {
    getSubscriptionColorChoice,
    setSubscriptionColorChoice
} from '../src/widgets/dashboard/subscription-settings/settings/cards/subscription-color-presets.ts'

const existing = [
    { key: 'announce', value: 'Keep this header' },
    { key: 'profile-title', value: 'Test VPN' }
]

test('all three presets round-trip as a single safe response header', () => {
    for (const id of ['turquoise', 'violet', 'graphite']) {
        const headers = setSubscriptionColorChoice(existing, id)
        assert.deepEqual(headers.slice(0, -1), existing)
        assert.equal(getSubscriptionColorChoice(headers), id)
        const { key, value } = headers.at(-1)
        assert.equal(key, 'color-profile')
        assert.match(value, /^[\x20-\x7e]+$/)
        const { backgroundColors, buttonColor, subsHeaderColor } = JSON.parse(value)
        assert.equal(backgroundColors.length, 2)
        for (const color of [...backgroundColors, buttonColor, subsHeaderColor]) {
            assert.match(color, /^#[0-9A-F]{8}$/)
        }
    }
})

test('removing the palette keeps all unrelated headers', () => {
    const headers = [
        { key: ' Color-Profile ', value: 'custom' },
        ...existing,
        { key: 'color-profile', value: 'second custom' }
    ]
    assert.equal(getSubscriptionColorChoice(headers), 'custom')
    assert.deepEqual(setSubscriptionColorChoice(headers, 'none'), existing)
    assert.equal(getSubscriptionColorChoice(existing), 'none')
    const newHeaders = setSubscriptionColorChoice(headers, 'graphite')
    assert.equal(newHeaders.length, 3)
    assert.equal(getSubscriptionColorChoice(newHeaders), 'graphite')
})

test('custom values persist until an actual preset is selected', () => {
    const custom = [
        ...existing,
        { key: 'Color-Profile', value: '{"backgroundColors":["#010203FF"]}' }
    ]
    assert.equal(getSubscriptionColorChoice(custom), 'custom')
    assert.equal(setSubscriptionColorChoice(custom, 'custom'), custom)
    assert.equal(setSubscriptionColorChoice(custom, null), custom)
    assert.equal(setSubscriptionColorChoice(custom, '__proto__'), custom)
})

test('paste of a preset with different field order still shows its name', () => {
    const headers = setSubscriptionColorChoice([], 'violet')
    const p = JSON.parse(headers[0].value)
    headers[0].value = JSON.stringify({
        subsHeaderColor: p.subsHeaderColor,
        buttonColor: p.buttonColor,
        backgroundColors: p.backgroundColors
    })
    assert.equal(getSubscriptionColorChoice(headers), 'violet')
})
