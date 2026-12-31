import assert from 'node:assert/strict'
import test from 'node:test'
import { NETBIRD_CLOUD, netbirdApplyPayload, netbirdDisconnectPayload, netbirdPlanPayload, netbirdTokenSetPayload } from '../src/pages/dashboard/maintenance/netbird-setup.model.ts'
import { parseCapabilities } from '../src/pages/dashboard/maintenance/maintenance.model.ts'

const node = '7e234a94-c8f5-4e16-b25b-698d4ffe8b66'
const second = '39b994df-44c2-42fa-9652-dd927a18034a'
const planId = 'a'.repeat(32)
const key = 'one-time-fixture-123456'
const apiTok = 'nbp_fixture_secret_token_0123456789ABCDEF'
const caps = parseCapabilities({
    supportedActions: [
        'netbird.setup.plan',
        'netbird.setup.apply',
        'netbird.setup.catalog',
        'netbird.setup.status',
        'netbird.setup.recover',
        'netbird.setup.disconnect',
        'netbird.setup.token.status',
        'netbird.setup.token.set',
        'netbird.shell',
    ],
})

test('only fixed NetBird actions are advertised; targets require enrolled SSH and Cloud origin when fixed-origin is gated', () => {
    assert.equal(caps.size, 8)
    const c = { nodes: [{ uuid: node, sshEnrolled: true }, { uuid: second, sshEnrolled: false }], cloudJoinEnabled: true, joinEnabled: true, fixedOriginJoinEnabled: false }
    assert.deepEqual(netbirdPlanPayload(true, [node], false, NETBIRD_CLOUD, c), { includePanel: true, nodeUuids: [node], join: false, managementUrl: NETBIRD_CLOUD })
    assert.deepEqual(netbirdPlanPayload(true, [], true, NETBIRD_CLOUD, c), { includePanel: true, nodeUuids: [], join: true, managementUrl: NETBIRD_CLOUD })
    assert.equal(netbirdPlanPayload(true, [], true, 'https://mesh.example.net', c), null)
    for (const nodes of [[node, node], [second], ['../../x']]) assert.equal(netbirdPlanPayload(true, nodes, false, NETBIRD_CLOUD, c), null)
    assert.equal(netbirdPlanPayload(false, [], false, NETBIRD_CLOUD, c), null)
    assert.equal(netbirdPlanPayload(true, [node], true, NETBIRD_CLOUD, { ...c, cloudJoinEnabled: false, joinEnabled: false }), null)
})

test('install apply supports manual keys and automatic keys when API token is configured', () => {
    const p = { status: 'ok', state: 'planned', applyEnabled: true, join: true, managementUrl: NETBIRD_CLOUD, expiresAt: 1000, planId, targets: [{ target: 'panel', needsKey: true }, { target: node, needsKey: true }] }
    const keys = { panel: key, [node]: 'different-one-time-key-4567' }
    assert.deepEqual(netbirdApplyPayload(caps, p, keys, 999, false), { planId, setupKeys: keys })
    assert.equal(netbirdApplyPayload(caps, p, {}, 999, false), null)
    assert.deepEqual(netbirdApplyPayload(caps, p, {}, 999, true), { planId, setupKeys: {} })
    for (const bad of [{ ...p, planId: '../x' }, { ...p, state: 'applying' }, { ...p, applyEnabled: false }, { ...p, expiresAt: 999 }]) assert.equal(netbirdApplyPayload(caps, bad, keys, 999, false), null)
    for (const bad of [{ panel: key }, { panel: key, [node]: key }, { ...keys, extra: 'extra-key-123456' }, { ...keys, panel: key + '\n' }]) assert.equal(netbirdApplyPayload(caps, p, bad, 999, false), null)
})

test('disconnect and token payloads require capabilities and strict validation', () => {
    assert.deepEqual(netbirdDisconnectPayload(caps, 'panel', false), { target: 'panel', purge: false })
    assert.deepEqual(netbirdDisconnectPayload(caps, node, true), { target: node, purge: true })
    assert.equal(netbirdDisconnectPayload(new Set(), 'panel', false), null)
    assert.equal(netbirdDisconnectPayload(caps, '../etc', false), null)
    assert.deepEqual(netbirdTokenSetPayload(caps, apiTok), { token: apiTok })
    assert.deepEqual(netbirdTokenSetPayload(caps, ''), { token: '' })
    assert.equal(netbirdTokenSetPayload(caps, 'short'), null)
    assert.equal(netbirdTokenSetPayload(new Set(), apiTok), null)
})
