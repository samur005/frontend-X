import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
    blankCascade,
    cascadeJumpReady,
    cascadePayload,
    jumpSelectOptions,
    parseJumpPlan,
    parsePreflightHops,
} from '../src/features/ui/dashboard/tunnels/tunnels.model.ts'

const ENTRY = '11111111-1111-4111-8111-111111111111'
const EXIT = '22222222-2222-4222-8222-222222222222'
const JUMP = '66666666-6666-4666-8666-666666666666'
const SOURCE = '33333333-3333-4333-8333-333333333333'
const SQUAD = '44444444-4444-4444-8444-444444444444'

const catalog = {
    nodes: [
        { uuid: ENTRY, name: 'RU Entry', address: '8.8.8.8', sshEnrolled: true, sources: [{ uuid: SOURCE, name: 'VLESS' }] },
        { uuid: EXIT, name: 'PL Exit', address: '9.9.9.9', sshEnrolled: true, sources: [] },
        { uuid: JUMP, name: 'Japan Jump', address: '1.1.1.1', sshEnrolled: true, sources: [] },
    ],
    jumpOptions: [
        { uuid: 'panel', name: 'Панель (текущий сервер)', address: 'panel', sshEnrolled: true, isPanel: true },
        { uuid: ENTRY, name: 'RU Entry', address: '8.8.8.8', sshEnrolled: true, isPanel: false },
        { uuid: EXIT, name: 'PL Exit', address: '9.9.9.9', sshEnrolled: true, isPanel: false },
        { uuid: JUMP, name: 'Japan Jump', address: '1.1.1.1', sshEnrolled: true, isPanel: false },
    ],
    squads: [{ uuid: SQUAD, name: 'Default' }],
}

test('cascadeJumpReady, jumpSelectOptions and cascadePayload validate jumpUuid', () => {
    assert.equal(cascadeJumpReady(new Set(['tunnels.cascade.jump.plan'])), false)
    assert.equal(cascadeJumpReady(new Set(['tunnels.cascade.jump.plan', 'tunnels.cascade.jump.apply'])), true)

    const opts = jumpSelectOptions(catalog, ENTRY, EXIT)
    assert.deepEqual(opts.map(o => o.value), ['panel', JUMP])

    const base = { ...blankCascade, entryUuid: ENTRY, exitUuid: EXIT, sourceHostUuid: SOURCE, remark: 'RU via JP', squadUuids: [SQUAD] }
    const directPayload = cascadePayload(base, catalog)
    assert.ok(directPayload)
    assert.equal('jumpUuid' in directPayload, false)

    const withPanel = cascadePayload({ ...base, jumpUuid: 'panel' }, catalog)
    assert.equal(withPanel?.jumpUuid, 'panel')

    const withNode = cascadePayload({ ...base, jumpUuid: JUMP }, catalog)
    assert.equal(withNode?.jumpUuid, JUMP)

    assert.equal(cascadePayload({ ...base, jumpUuid: ENTRY }, catalog), null)
    assert.equal(cascadePayload({ ...base, jumpUuid: EXIT }, catalog), null)
    assert.equal(cascadePayload({ ...base, jumpUuid: 'invalid' }, catalog), null)
})

test('parsePreflightHops and parseJumpPlan parse per-hop preflight and jump switch plan', () => {
    const hops = parsePreflightHops({
        directExitToEntry: { ok: false, detail: 'TCP timeout' },
        panelToJump: { ok: true, detail: 'SSH OK' },
        exitToJump: { ok: true, detail: 'TCP OK' },
        jumpToEntry: { ok: true, detail: 'TCP OK' },
        endToEndHandshake: { ok: true, detail: 'Handshake OK' },
    })
    assert.equal(hops.length, 5)
    assert.equal(hops[0].key, 'directExitToEntry')
    assert.equal(hops[0].ok, false)
    assert.equal(hops[4].ok, true)

    const plan = parseJumpPlan({
        status: 'ok',
        planId: 'a'.repeat(32),
        operationId: 'b'.repeat(32),
        remark: 'RU via JP',
        currentJump: null,
        newJump: { uuid: JUMP, name: 'Japan Jump', address: '1.1.1.1' },
        preflight: { directExitToEntry: { ok: false, detail: 'no route' }, endToEndHandshake: { ok: true, detail: 'ok' } },
        steps: ['Установить ключ', 'Перезапустить туннель'],
    })
    assert.ok(plan)
    assert.equal(plan.newJump?.name, 'Japan Jump')
    assert.equal(plan.steps.length, 2)
    assert.equal(plan.preflight.length, 2)
})

test('tunnels UI exposes jump selector, preflight hops, change/remove jump buttons and via badge', () => {
    const ui = readFileSync(new URL('../src/features/ui/dashboard/tunnels/tunnels.feature.tsx', import.meta.url), 'utf8')
    assert.equal(ui.includes('Промежуточный узел (опционально)'), true)
    assert.equal(ui.includes('Проверка доступности по шагам (preflight)'), true)
    assert.match(ui, /Сменить промежуточный узел/)
    assert.match(ui, /Убрать промежуточный узел/)
    assert.match(ui, /через: /)
    assert.equal(ui.includes('tunnels.cascade.jump.plan'), true)
    assert.equal(ui.includes("tunnels.cascade.jump.apply',{planId:pid},true"), true)
})
