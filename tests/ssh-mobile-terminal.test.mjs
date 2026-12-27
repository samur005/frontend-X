import assert from 'node:assert/strict'
import test from 'node:test'

import {
    applyMobileModifiers,
    mobileArrowKey,
    NO_MOBILE_MODIFIERS
} from '../src/shared/_modals/nodes/node-ssh-terminal/session/mobile-keys.ts'
import { resolveSshViewport } from '../src/shared/_modals/nodes/node-ssh-terminal/window/mobile-viewport.ts'

test('on-screen keyboard shrinks the SSH window to visual viewport, not layout height', () => {
    assert.deepEqual(
        resolveSshViewport(
            { height: 800, width: 390 },
            { height: 435.9, offsetLeft: 0, offsetTop: 18.3, width: 390 }
        ),
        { height: 435, left: 0, top: 18, width: 390 }
    )
})

test('orientation changes and visual viewport absent fall back to layout size', () => {
    assert.deepEqual(resolveSshViewport({ height: 390, width: 800 }), {
        height: 390,
        left: 0,
        top: 0,
        width: 800
    })
    assert.deepEqual(
        resolveSshViewport(
            { height: 390, width: 800 },
            { height: 0, offsetLeft: -5, offsetTop: -4, width: 0 }
        ),
        { height: 390, left: 0, top: 0, width: 800 }
    )
})

test('Ctrl/Alt produce normal SSH control bytes and consume a single key', () => {
    const ctrl = { alt: false, ctrl: true }
    const alt = { alt: true, ctrl: false }
    for (const [key, expected] of [
        ['c', '\x03'],
        ['D', '\x04'],
        ['l', '\x0c'],
        ['[', '\x1b'],
        [' ', '\x00'],
        ['?', '\x7f']
    ]) {
        assert.deepEqual(applyMobileModifiers(key, ctrl), { consumed: true, data: expected })
    }
    assert.deepEqual(applyMobileModifiers('ß', ctrl), { consumed: true, data: 'ß' })
    assert.deepEqual(applyMobileModifiers('x', alt), { consumed: true, data: '\x1bx' })
    assert.deepEqual(applyMobileModifiers('c', { alt: true, ctrl: true }), {
        consumed: true,
        data: '\x1b\x03'
    })
    assert.deepEqual(applyMobileModifiers('text', NO_MOBILE_MODIFIERS), {
        consumed: false,
        data: 'text'
    })
})

test('arrows honor application-cursor mode and modifier escape sequences', () => {
    assert.equal(mobileArrowKey('A', false), '\x1b[A')
    assert.equal(mobileArrowKey('D', true), '\x1bOD')
    assert.deepEqual(applyMobileModifiers('\x1b[A', { alt: false, ctrl: true }), {
        consumed: true,
        data: '\x1b[1;5A'
    })
    assert.deepEqual(applyMobileModifiers('\x1bOD', { alt: true, ctrl: true }), {
        consumed: true,
        data: '\x1b[1;7D'
    })
})

test('terminal reports, multicharacter IME input and pasted commands stay unmodified', () => {
    for (const input of ['\x1b[I', '\x1b[12;40R', '\x1b[200~ls\n\x1b[201~', 'привет']) {
        assert.deepEqual(applyMobileModifiers(input, { alt: true, ctrl: true }), {
            consumed: false,
            data: input
        })
    }
})
