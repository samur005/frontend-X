import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
    managementDiagnostics,
    managementLifecycleActions,
    managementLifecycleCheck,
    managementLifecycleReady,
    managementFirewallActions,
    managementFirewallReady,
    planValid,
    tunnelActions,
    tunnelReady,
} from '../src/features/ui/dashboard/tunnels/tunnels.model.ts'

test('management tunnel capabilities require exact action set and firewall actions', () => {
    const caps = new Set([...tunnelActions.management, ...managementFirewallActions])
    assert.equal(tunnelReady(caps, 'management'), true)
    assert.equal(managementFirewallReady(caps), true)
    caps.delete('tunnels.management.firewall.rollback')
    assert.equal(managementFirewallReady(caps), false)
    assert.equal(tunnelReady(caps, 'management'), true)
})

test('managementDiagnostics parses 6 readiness checks and writer-fence gate safely', () => {
    const parsed = managementDiagnostics({
        routeState: 'direct_active',
        readyForManualSwitch: false,
        writerFenceQualified: false,
        autoFailoverEnabled: false,
        hotFailoverBlockedReason: 'Автоматическое переключение отключено',
        hotFailoverBlockedReasonEn: 'Automatic failover disabled',
        reasons: ['Фаервол ноды блокирует loopback (-i lo) на порт 2222.'],
        checks: {
            sshReachable: true,
            allowTcpForwarding: true,
            allowTcpForwardingValue: 'yes',
            loopbackDirectTcpip: false,
            tlsFingerprintMatch: false,
            mtlsRejectsUnauthenticated: true,
        },
        firewallAudit: {
            loopbackAllowed: false,
            currentPanelAllowed: true,
            stalePanelIps: ['94.232.42.146', '155.212.191.60'],
            needsReconcile: true,
        },
    })
    assert.equal(parsed.sshReachable, true)
    assert.equal(parsed.allowTcpForwarding, true)
    assert.equal(parsed.loopbackDirectTcpip, false)
    assert.equal(parsed.mtlsRejectsUnauthenticated, true)
    assert.equal(parsed.writerFenceQualified, false)
    assert.equal(parsed.autoFailoverEnabled, false)
    assert.equal(parsed.firewallAudit?.loopbackAllowed, false)
    assert.deepEqual(parsed.firewallAudit?.stalePanelIps, ['94.232.42.146', '155.212.191.60'])
})

test('planValid requires safeToApply=true for management tunnel plans', () => {
    const id = 'a'.repeat(32)
    assert.equal(planValid({ status: 'ok', planId: id, applyEnabled: true, safeToApply: true }, 'management'), true)
    assert.equal(planValid({ status: 'ok', planId: id, applyEnabled: true, safeToApply: false }, 'management'), false)
})

test('tunnels.feature.tsx exposes Russian+English diagnostics, firewall reconcile, and writer-fence notice', () => {
    const src = readFileSync(new URL('../src/features/ui/dashboard/tunnels/tunnels.feature.tsx', import.meta.url), 'utf8')
    assert.match(src, /assertRuntimeWriterFenceQualified/)
    assert.match(src, /tunnels\.management\.firewall\.plan/)
    assert.match(src, /tunnels\.management\.firewall\.apply/)
    assert.match(src, /tunnels\.management\.firewall\.rollback/)
    assert.match(src, /AllowTcpForwarding/)
    assert.match(src, /mTLS/)
})

test('managementLifecycleReady requires all 8 lifecycle automation actions', () => {
    const caps = new Set([...managementLifecycleActions])
    assert.equal(managementLifecycleReady(caps), true)
    caps.delete('tunnels.management.rollback')
    assert.equal(managementLifecycleReady(caps), false)
})

test('managementLifecycleCheck parses 8 checks, foreign rules, and operation id safely', () => {
    const opId = 'c'.repeat(32)
    const parsed = managementLifecycleCheck({
        lifecycleState: 'enabled',
        allPassed: true,
        checks: {
            enrolled: true,
            sshReachable: true,
            keyOptionsOk: true,
            firewallRulesOk: true,
            persistentUnitInstalled: true,
            persistentUnitEnabled: true,
            tunnelForwardOk: true,
            nodeConnectedInPanel: true,
        },
        foreignRules: [],
        lastOperationId: opId,
        rollbackAvailable: true,
        reasons: [],
    })
    assert.equal(parsed.lifecycleState, 'enabled')
    assert.equal(parsed.allPassed, true)
    assert.equal(parsed.keyOptionsOk, true)
    assert.equal(parsed.persistentUnitEnabled, true)
    assert.equal(parsed.tunnelForwardOk, true)
    assert.equal(parsed.lastOperationId, opId)
    assert.equal(parsed.rollbackAvailable, true)
})

test('tunnels.feature.tsx exposes per-node enable/disable/delete/check/rollback controls with confirm modals', () => {
    const src = readFileSync(new URL('../src/features/ui/dashboard/tunnels/tunnels.feature.tsx', import.meta.url), 'utf8')
    for (const action of [
        'tunnels.management.check',
        'tunnels.management.enable.plan',
        'tunnels.management.enable.apply',
        'tunnels.management.disable.plan',
        'tunnels.management.disable.apply',
        'tunnels.management.delete.plan',
        'tunnels.management.delete.apply',
        'tunnels.management.rollback',
    ]) {
        assert.match(src, new RegExp(action.replace(/\./g, '\.')))
    }
    assert.match(src, /openConfirmModal/)
})

test('reserve auto/manual mode state parses safely and resolves per-node override', async () => {
    const { managementModeActions, managementModeReady, managementModeState, effectiveReserveMode, reserveAutoAttempt } = await import('../src/features/ui/dashboard/tunnels/tunnels.model.ts')
    const node = '11111111-1111-4111-8111-111111111111'
    const other = '22222222-2222-4222-8222-222222222222'
    assert.equal(managementModeReady(new Set(managementModeActions)), true)
    assert.equal(managementModeReady(new Set(['tunnels.management.mode.get'])), false)
    const empty = managementModeState({})
    assert.equal(empty.globalMode, 'manual')
    assert.deepEqual(effectiveReserveMode(empty, node), { mode: 'manual', override: 'inherit' })
    const st = managementModeState({
        status: 'ok', globalMode: 'auto',
        nodeOverrides: { [node]: 'manual', [other]: 'bogus', bad: 'auto' },
        lastAuto: { [node]: { status: 'intervention_required', at: '2026-12-31T00:00:00Z', trigger: 'ssh_enrollment', reasons: ['Посторонние правила', 5], operationId: null } },
    })
    assert.equal(st.globalMode, 'auto')
    assert.deepEqual(st.nodeOverrides, { [node]: 'manual' })
    assert.deepEqual(effectiveReserveMode(st, node), { mode: 'manual', override: 'manual' })
    assert.deepEqual(effectiveReserveMode(st, other), { mode: 'auto', override: 'inherit' })
    assert.equal(st.lastAuto[node].status, 'intervention_required')
    assert.deepEqual(st.lastAuto[node].reasons, ['Посторонние правила'])
    assert.equal(reserveAutoAttempt({ status: 'weird' }), null)
    assert.equal(reserveAutoAttempt(undefined), null)
})
