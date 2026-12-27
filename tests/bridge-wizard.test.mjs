import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { isBridgeFormValid, bridgeJobId } from '../src/features/ui/dashboard/nodes/bridge-wizard/bridge-wizard.model.ts'
import { parseCapabilities } from '../src/pages/dashboard/maintenance/maintenance.model.ts'
const u = n => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
const form = { entryUuid:u(1), exitUuid:u(2), sourceHostUuid:u(3), clientPort:8444, bridgePort:9999, mode:'direct', remark:'🇷🇺 ⇄ 🇫🇮', squadUuids:[u(4)] }
test('valid separate-host bridge selection, exact IDs, numeric ports, distinct squads', () => {
    assert(isBridgeFormValid(form))
    for (const tweak of [{ entryUuid:u(2) }, { clientPort:'8444' }, { bridgePort:2222 }, { clientPort:80 }, { clientPort:65536 }, { mode:'oops' }, { remark:' ' }, { remark:'a\n' }, { squadUuids:[] }, { squadUuids:[u(4),u(4)] }, { sourceHostUuid:'../../shell' }]) assert.equal(isBridgeFormValid({...form,...tweak}),false)
    assert(bridgeJobId('a'.repeat(32))); assert.equal(bridgeJobId('b'.repeat(32)+'\n'),false)
})
test('allowlist includes bridge endpoints but not shell execution', () => {
    assert.deepEqual([...parseCapabilities({supportedActions:['bridge.catalog','bridge.plan','bridge.apply','bridge.recover','shell.exec','rr.bridge']})],['bridge.catalog','bridge.plan','bridge.apply','bridge.recover'])
})
test('mobile modal uses viewport height, isolated scrolling and reachable non-scrolling footer', () => {
    const css=readFileSync(new URL('../src/features/ui/dashboard/nodes/bridge-wizard/bridge-wizard.module.css',import.meta.url),'utf8')
    const ui=readFileSync(new URL('../src/features/ui/dashboard/nodes/bridge-wizard/bridge-wizard.feature.tsx',import.meta.url),'utf8')
    assert.match(css,/\.scroll\s*\{[^}]*min-height:\s*0;[^}]*overflow-y:\s*auto/)
    assert.match(css,/\.footer\s*\{[^}]*flex:\s*0\s+0\s+auto/)
    assert.match(css,/@media \(max-width: 640px\)[\s\S]*height:\s*100dvh/)
    assert.match(ui,/fullScreen=\{mobile\}/);assert.match(ui,/className=\{classes\.scroll\}/);assert.match(ui,/className=\{classes\.footer\}/)
    assert.match(ui,/run\('bridge\.apply', \{ planId \}, true\)/)
    assert.match(ui,/!confirmed/)
})
