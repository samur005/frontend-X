import assert from 'node:assert/strict'
import test from 'node:test'

import {
    canEnablePluginSection,
    getAssignedNodes,
    isEditablePluginConfig,
    samePluginConfig,
    setPluginSectionEnabled
} from '../src/features/ui/dashboard/nodes/node-plugin-shortcut/plugin-sections.ts'

const config = {
    torrentBlocker: {
        enabled: false,
        blockDuration: 1800,
        ignoreLists: { ip: ['192.0.2.1'], userId: [42] },
        includeRuleTags: ['tcp']
    },
    ingressFilter: { enabled: false, blockedIps: ['192.0.2.0/24'] },
    egressFilter: { enabled: true, blockedIps: ['198.51.100.0/24'], blockedPorts: [25] },
    connectionDrop: { enabled: false, whitelistIps: [] }
}

test('changing each plugin switch keeps the remaining sections and custom options', () => {
    for (const key of ['torrentBlocker', 'ingressFilter', 'egressFilter']) {
        const original = JSON.parse(JSON.stringify(config))
        const nextEnabled = !config[key].enabled
        const result = setPluginSectionEnabled(config, key, nextEnabled)
        assert.deepEqual(result, { ...config, [key]: { ...config[key], enabled: nextEnabled } })
        assert.deepEqual(config, original)
        assert.deepEqual(setPluginSectionEnabled(result, key, !nextEnabled), original)
    }
})

test('Torrent Blocker starts only after explicit enable with the CLI defaults', () => {
    const input = { ingressFilter: config.ingressFilter }
    assert.equal(canEnablePluginSection(input, 'torrentBlocker'), true)
    assert.deepEqual(setPluginSectionEnabled(input, 'torrentBlocker', false), input)
    assert.deepEqual(setPluginSectionEnabled(input, 'torrentBlocker', true), {
        ...input,
        torrentBlocker: { enabled: true, blockDuration: 3600, ignoreLists: { ip: [], userId: [] } }
    })
})

test('filters cannot be enabled before at least one rule is set', () => {
    assert.equal(canEnablePluginSection({}, 'ingressFilter'), false)
    assert.throws(() => setPluginSectionEnabled({}, 'ingressFilter', true))
    assert.throws(() =>
        setPluginSectionEnabled(
            { egressFilter: { enabled: false, blockedPorts: [] } },
            'egressFilter',
            true
        )
    )
    assert.equal(
        canEnablePluginSection(
            { egressFilter: { enabled: false, blockedPorts: [25] } },
            'egressFilter'
        ),
        true
    )
})

test('unknown or invalid server config must never be destructively rewritten', () => {
    for (const input of [
        null,
        [],
        { futurePlugin: {} },
        { ...config, egressFilter: { ...config.egressFilter, futureRule: true } }
    ]) {
        assert.equal(isEditablePluginConfig(input), false)
        assert.throws(() => setPluginSectionEnabled(input, 'torrentBlocker', true))
    }
})

test('scope includes every assigned node, is deterministic, and detects reassignment', () => {
    const nodes = [
        { uuid: 'b', name: 'Second', activePluginUuid: 'shared' },
        { uuid: 'a', name: 'First', activePluginUuid: 'shared' },
        { uuid: 'c', name: 'Other', activePluginUuid: 'other' },
        { uuid: 'd', name: 'None', activePluginUuid: null }
    ]
    const scope = getAssignedNodes(nodes, 'shared')
    assert.deepEqual(scope, [
        { uuid: 'a', name: 'First' },
        { uuid: 'b', name: 'Second' }
    ])
    assert.equal(samePluginConfig(scope, getAssignedNodes([...nodes].reverse(), 'shared')), true)
    assert.equal(samePluginConfig(scope, getAssignedNodes(nodes.slice(1), 'shared')), false)
    assert.equal(
        samePluginConfig(config, {
            ...config,
            egressFilter: { ...config.egressFilter, blockedPorts: [443] }
        }),
        false
    )
})
