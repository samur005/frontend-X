import assert from 'node:assert/strict'
import test from 'node:test'
import {
    buildWarpPlanPayload,
    defaultWarpOperation,
    warpOperationDisabled,
    warpOperationRequiresExclusiveProfile,
} from '../src/features/ui/dashboard/nodes/warp-native/warp-native.model.ts'

const NODE = '11111111-1111-4111-8111-111111111111'

test('defaultWarpOperation selects install when not installed and service when installed', () => {
    assert.equal(defaultWarpOperation({ installed: false }), 'install')
    assert.equal(defaultWarpOperation({ installed: true }), 'service')
})

test('install and uninstall do not require exclusive Xray profile', () => {
    assert.equal(warpOperationRequiresExclusiveProfile('install'), false)
    assert.equal(warpOperationRequiresExclusiveProfile('uninstall'), false)
    assert.equal(warpOperationRequiresExclusiveProfile('route-add'), true)
    assert.equal(warpOperationRequiresExclusiveProfile('service'), true)
})

test('warpOperationDisabled enforces install and uninstall preconditions', () => {
    assert.equal(warpOperationDisabled('install', { routePresent: false }, { installed: false, archSupported: true }), false)
    assert.equal(warpOperationDisabled('install', { routePresent: false }, { installed: false, archSupported: false }), true)
    assert.equal(warpOperationDisabled('install', { routePresent: false }, { installed: true, archSupported: true }), true)
    assert.equal(warpOperationDisabled('uninstall', { routePresent: false }, { installed: true }), false)
    assert.equal(warpOperationDisabled('uninstall', { routePresent: true }, { installed: true }), true)
    assert.equal(warpOperationDisabled('uninstall', { routePresent: false }, { installed: false }), true)
})

test('buildWarpPlanPayload constructs exact install and uninstall payloads', () => {
    assert.deepEqual(
        buildWarpPlanPayload({
            nodeUuid: NODE,
            operation: 'install',
            active: false,
            autostart: true,
            watchdogMinutes: 5,
            domains: ['ignored.example'],
            inbounds: [NODE],
            keepAccount: true,
            remote: {},
        }),
        { nodeUuid: NODE, operation: 'install', active: true, autostart: true, watchdogMinutes: 5, domains: [], inbounds: [] }
    )
    assert.deepEqual(
        buildWarpPlanPayload({
            nodeUuid: NODE,
            operation: 'uninstall',
            active: true,
            autostart: true,
            watchdogMinutes: 10,
            domains: ['ignored.example'],
            inbounds: [NODE],
            keepAccount: true,
            remote: { active: true, autostart: true, watchdogMinutes: 10 },
        }),
        { nodeUuid: NODE, operation: 'uninstall', active: false, autostart: false, watchdogMinutes: 0, domains: [], inbounds: [], keepAccount: true }
    )
})
