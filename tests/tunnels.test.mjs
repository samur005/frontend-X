import test from 'node:test'
import assert from 'node:assert/strict'
import {blankCascade,cascadePayload,cascadePending,cascadeStatus,catalogOptions,planValid,tunnelActions,tunnelReady} from '../src/features/ui/dashboard/tunnels/tunnels.model.ts'
import {parseCapabilities} from '../src/pages/dashboard/maintenance/maintenance.model.ts'
const ids=['1','2','3','4'].map(x=>x.repeat(8)+'-'+x.repeat(4)+'-'+x.repeat(4)+'-'+x.repeat(4)+'-'+x.repeat(12))
const catalog={nodes:[{name:'a',uuid:ids[0],sources:[{name:'template',uuid:ids[2]}]},{name:'b',uuid:ids[1]}],squads:[{uuid:ids[3],name:'Group'}]}
const form={...blankCascade,entryUuid:ids[0],exitUuid:ids[1],sourceHostUuid:ids[2],remark:'Test',squadUuids:[ids[3]]}
test('requires complete advertised action family',()=>{
    const partial=parseCapabilities({supportedActions:tunnelActions.management.slice(0,-1)})
    assert.equal(tunnelReady(partial,'management'),false)
    const complete=parseCapabilities({supportedActions:tunnelActions.management})
    assert.equal(tunnelReady(complete,'management'),true)
    assert.equal(tunnelReady(complete,'cascade'),false)
})
test('catalog options drop malformed identities',()=>assert.deepEqual(catalogOptions([...catalog.nodes,{uuid:'x',name:'invalid'}]).map(x=>x.value),ids.slice(0,2)))
test('no stale approved plan can be used when apply is explicitly refused',()=>{
    assert.equal(planValid({status:'ok',planId:'a'.repeat(32),applyEnabled:false}),false)
    assert.equal(planValid({status:'ok',planId:'a'.repeat(32)}),true)
    assert.equal(planValid({status:'unknown',planId:'a'.repeat(32)}),false)
    assert.equal(planValid({status:'ok',planId:'a'.repeat(32)},'management'),false)
    assert.equal(planValid({status:'ok',planId:'a'.repeat(32),safeToApply:true},'management'),true)
})
test('cascade payload is restricted; source belongs to entry and squads exist',()=>{
    assert.deepEqual(cascadePayload(form,catalog),form)
    for (const patch of [{exitUuid:ids[0]},{sourceHostUuid:ids[3]},{squadUuids:[ids[2]]},{clientPort:2222},{tunnelPort:8444},{sshPort:'22222'},{remark:'hello\nworld'},{mode:'direct'}]) assert.equal(cascadePayload({...form,...patch},catalog),null)
})
import {readFileSync} from 'node:fs'
test('advanced tools mounts the tunnel wizard; API calls are capability-gated',()=>{
    const page=readFileSync(new URL('../src/pages/dashboard/advanced/advanced.page.tsx',import.meta.url),'utf8')
    const ui=readFileSync(new URL('../src/features/ui/dashboard/tunnels/tunnels.feature.tsx',import.meta.url),'utf8')
    assert.match(page,/<TunnelsFeature\s*\/>/)
    assert.match(ui,/if\(!supported\)\{setCatalog\(null\);return\}/)
    assert.match(ui,/run\(operation\(type,'apply'\),\{planId\},true\)/)
    assert.match(ui,/if\(!confirmed\|\|!planValid\(plan,type\)\)return/)
    assert.match(ui,/Не запускайте ещё одну операцию/)
})

test('pending cascade journal uses operationId and reports listener-only status truthfully',()=>{
    const operationId='a'.repeat(32)
    assert.deepEqual(cascadePending([{operationId,status:'rollback_failed'},{id:operationId,status:'applying'},{operationId,status:'ok'}]),[{operationId,status:'rollback_failed'}])
    assert.deepEqual(cascadeStatus({checkScope:'listener_service_only',tunnelHealthy:true,hostPublished:false}),{listenerOnly:true,tunnelHealthy:true,hostPublished:false})
    assert.equal(cascadeStatus({status:'ok'}).tunnelHealthy,null)
    const ui=readFileSync(new URL('../src/features/ui/dashboard/tunnels/tunnels.feature.tsx',import.meta.url),'utf8')
    assert.match(ui,/operationId:p\.operationId/)
    assert.match(ui,/Only services and local listeners checked; client data path was not re-tested/)
})

test('direct wizard requires valid independent exit source; excludes SSH tunnel ports from request',()=>{
    const exitSource='55555555-5555-5555-5555-555555555555'
    const directCatalog={...catalog,nodes:[catalog.nodes[0],{...catalog.nodes[1],sources:[{name:'Exit source',uuid:exitSource}]}]}
    const directForm={...form,mode:'direct',exitSourceHostUuid:exitSource}
    const result=cascadePayload(directForm,directCatalog)
    assert.equal(result.mode,'direct');assert.equal(result.exitSourceHostUuid,exitSource);assert.equal('sshPort' in result,false);assert.equal('tunnelPort' in result,false)
    assert.equal(cascadePayload({...directForm,exitSourceHostUuid:ids[2]},directCatalog),null)
    assert.equal(cascadePayload({...directForm,bridgePort:2222},directCatalog),null)
    assert.equal(tunnelReady(parseCapabilities({supportedActions:tunnelActions.direct}),'direct'),true)
    assert.equal(tunnelReady(parseCapabilities({supportedActions:tunnelActions.cascade}),'direct'),false)
    const ui=readFileSync(new URL('../src/features/ui/dashboard/tunnels/tunnels.feature.tsx',import.meta.url),'utf8')
    assert.match(ui,/Прямой каскад \(VLESS REALITY\)/);assert.match(ui,/setOpened\('direct'\)/)
})
