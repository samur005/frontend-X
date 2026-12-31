import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseCapabilities } from '../src/pages/dashboard/maintenance/maintenance.model.ts'
import {
    bridgeRemoveActions, bridgeRemoveReady,
    cascadeRemoveActions, cascadeRemoveReady,
    parseRemovePlan, parseRemoveResult,
} from '../src/features/ui/dashboard/tunnels/tunnels.model.ts'

test('cascade and bridge remove capabilities are gated per kind', () => {
    const rev = parseCapabilities({ supportedActions: cascadeRemoveActions.cascade })
    assert.equal(cascadeRemoveReady(rev, 'cascade'), true)
    assert.equal(cascadeRemoveReady(rev, 'direct'), false)
    assert.equal(bridgeRemoveReady(rev), false)

    const dir = parseCapabilities({ supportedActions: cascadeRemoveActions.direct })
    assert.equal(cascadeRemoveReady(dir, 'direct'), true)
    assert.equal(cascadeRemoveReady(dir, 'cascade'), false)

    const br = parseCapabilities({ supportedActions: bridgeRemoveActions })
    assert.equal(bridgeRemoveReady(br), true)
    assert.equal(cascadeRemoveReady(br, 'cascade'), false)
})

test('parseRemovePlan and parseRemoveResult validate IDs and parse per-item statuses safely', () => {
    const planId = 'a'.repeat(32)
    const opId = 'b'.repeat(32)
    assert.equal(parseRemovePlan({ status: 'ok', planId: 'bad', operationId: opId }), null)
    const plan = parseRemovePlan({
        status: 'ok',
        planId,
        operationId: opId,
        kind: 'reverse',
        remark: 'RU -> FI',
        interventionCount: 1,
        willArchive: true,
        items: [
            { kind: 'host', label: 'Хост подписки: RU -> FI', state: 'intervention_required', reason: 'Хост изменён' },
            { kind: 'firewall', label: 'Правило firewall', state: 'will_remove' },
        ],
        message: 'Бэкап БД будет создан.',
    })
    assert.ok(plan)
    assert.equal(plan.interventionCount, 1)
    assert.equal(plan.items[0].state, 'intervention_required')
    assert.equal(plan.items[1].state, 'will_remove')

    const res = parseRemoveResult({
        status: 'ok',
        operationId: opId,
        remark: 'RU -> FI',
        backupId: 'rwx-1',
        archived: true,
        archiveFile: 'operation-b.json',
        items: [{ kind: 'host', label: 'Хост', status: 'removed', verified: true }],
        verification: { panelClean: true, firewallMarkersGone: true, unitsGone: true, portsClosed: true, allClean: true },
    })
    assert.ok(res)
    assert.equal(res.archived, true)
    assert.equal(res.verification.allClean, true)
    assert.equal(res.items[0].status, 'removed')
})

test('tunnels and bridge UI expose Удалить каскад with plan, confirm: true and result view', () => {
    const tunnelsUi = readFileSync(new URL('../src/features/ui/dashboard/tunnels/tunnels.feature.tsx', import.meta.url), 'utf8')
    const bridgeUi = readFileSync(new URL('../src/features/ui/dashboard/nodes/bridge-wizard/bridge-wizard.feature.tsx', import.meta.url), 'utf8')
    assert.match(tunnelsUi, /Удалить каскад/)
    assert.match(tunnelsUi, /remove\.plan/)
    assert.match(tunnelsUi, /remove\.apply'\),\{planId:pid\},true/)
    assert.match(tunnelsUi, /Журнал в архиве/)
    assert.match(bridgeUi, /Удалить каскад/)
    assert.match(bridgeUi, /bridge\.remove\.plan/)
    assert.match(bridgeUi, /bridge\.remove\.apply', \{ planId: pid \}, true/)
    assert.match(bridgeUi, /Журнал в архиве/)
})
