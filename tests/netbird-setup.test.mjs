import assert from 'node:assert/strict'
import test from 'node:test'
import { NETBIRD_CLOUD, netbirdApplyPayload, netbirdPlanPayload } from '../src/pages/dashboard/maintenance/netbird-setup.model.ts'
import { parseCapabilities } from '../src/pages/dashboard/maintenance/maintenance.model.ts'
const node='7e234a94-c8f5-4e16-b25b-698d4ffe8b66', second='39b994df-44c2-42fa-9652-dd927a18034a', planId='a'.repeat(32), key='one-time-fixture-123456'
const caps=parseCapabilities({supportedActions:['netbird.setup.plan','netbird.setup.apply','netbird.setup.catalog','netbird.setup.status','netbird.setup.recover','netbird.shell']})
test('only fixed NetBird actions are advertised; targets require enrolled SSH',()=>{
    assert.equal(caps.size,5);const c={nodes:[{uuid:node,sshEnrolled:true},{uuid:second,sshEnrolled:false}],joinEnabled:true}
    assert.deepEqual(netbirdPlanPayload(true,[node],false,NETBIRD_CLOUD,c),{includePanel:true,nodeUuids:[node],join:false,managementUrl:NETBIRD_CLOUD})
    for(const nodes of [[node,node],[second],['../../x']])assert.equal(netbirdPlanPayload(true,nodes,false,NETBIRD_CLOUD,c),null)
    assert.equal(netbirdPlanPayload(false,[],false,NETBIRD_CLOUD,c),null)
    assert.equal(netbirdPlanPayload(true,[node],true,NETBIRD_CLOUD,{...c,joinEnabled:false}),null)
})
test('install apply needs a live approved plan and exactly the required distinct keys',()=>{
    const p={status:'ok',state:'planned',applyEnabled:true,expiresAt:1000,planId,targets:[{target:'panel',needsKey:true},{target:node,needsKey:true}]}
    const keys={panel:key,[node]:'different-one-time-key-4567'}
    assert.deepEqual(netbirdApplyPayload(caps,p,keys,999),{planId,setupKeys:keys})
    for(const bad of [{...p,planId:'../x'},{...p,state:'applying'},{...p,applyEnabled:false},{...p,expiresAt:999}]) assert.equal(netbirdApplyPayload(caps,bad,keys,999),null)
    for(const bad of [{panel:key},{panel:key,[node]:key},{...keys,extra:'extra-key-123456'},{...keys,panel:key+'\n'}])assert.equal(netbirdApplyPayload(caps,p,bad,999),null)
    const install={...p,targets:[{target:node,needsKey:false}]}
    assert.deepEqual(netbirdApplyPayload(caps,install,{},999),{planId,setupKeys:{}})
})
