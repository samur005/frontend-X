import assert from 'node:assert/strict'
import test from 'node:test'
import { NETBIRD_CLOUD, netbirdApplyPayload, netbirdPlanPayload, netbirdCandidateJoinPayload } from '../src/pages/dashboard/maintenance/netbird-setup.model.ts'
import { parseCapabilities } from '../src/pages/dashboard/maintenance/maintenance.model.ts'
const node='7e234a94-c8f5-4e16-b25b-698d4ffe8b66', second='39b994df-44c2-42fa-9652-dd927a18034a', planId='a'.repeat(32), key='one-time-fixture-123456'
const caps=parseCapabilities({supportedActions:['netbird.setup.plan','netbird.setup.apply','netbird.setup.catalog','netbird.setup.status','netbird.setup.recover','netbird.shell']})
test('only fixed NetBird actions are advertised; install-only targets require enrolled SSH',()=>{
    assert.equal(caps.size,5);const c={nodes:[{uuid:node,sshEnrolled:true},{uuid:second,sshEnrolled:false}],joinEnabled:true,fixedOriginJoinEnabled:true}
    assert.deepEqual(netbirdPlanPayload(true,[node],false,NETBIRD_CLOUD,c),{includePanel:true,nodeUuids:[node],join:false,managementUrl:NETBIRD_CLOUD})
    for(const nodes of [[node,node],[second],['../../x']])assert.equal(netbirdPlanPayload(true,nodes,false,NETBIRD_CLOUD,c),null)
    assert.equal(netbirdPlanPayload(false,[],false,NETBIRD_CLOUD,c),null)
    assert.equal(netbirdPlanPayload(true,[node],true,NETBIRD_CLOUD,{...c,joinEnabled:false}),null)
    assert.equal(netbirdPlanPayload(true,[node],true,'https://mesh.example.net',c),null)
})
test('candidate schema includes the exact fixed origin IP, while live requests remain blocked',()=>{
    const c={nodes:[{uuid:node,sshEnrolled:true}],joinEnabled:true,fixedOriginJoinEnabled:true}
    const origin='https://mesh.example.net',ip='8.8.8.8'
    assert.deepEqual(netbirdCandidateJoinPayload(true,[node],origin,ip,c),{includePanel:true,nodeUuids:[node],join:true,managementUrl:origin,fixedOriginIp:ip})
    assert.equal(netbirdCandidateJoinPayload(true,[node],origin,ip,{...c,fixedOriginJoinEnabled:false}),null)
    assert.equal(netbirdCandidateJoinPayload(false,[node],origin,ip,c),null)
    for(const bad of [NETBIRD_CLOUD,'https://MESH.example.net','https://mesh.example.net/','https://a@mesh.example.net'])
        assert.equal(netbirdCandidateJoinPayload(true,[node],bad,ip,c),null)
    for(const bad of ['0.1.2.3','10.0.0.1','100.64.0.1','127.0.0.1','169.254.169.254','172.16.0.1','192.0.2.1','192.168.1.1','198.18.0.1','203.0.113.1','224.0.0.1','8.8.8.8/32','08.8.8.8','8.8.8.256','::1'])
        assert.equal(netbirdCandidateJoinPayload(true,[node],origin,bad,c),null)
    assert.equal(netbirdPlanPayload(true,[node],true,origin,c),null)
})
test('install apply needs a live approved install-only plan; joining and setup-key submission are blocked',()=>{
    const p={status:'ok',state:'planned',applyEnabled:true,expiresAt:1000,planId,targets:[{target:'panel',needsKey:false},{target:node,needsKey:false}]}
    assert.deepEqual(netbirdApplyPayload(caps,p,{},999),{planId,setupKeys:{}})
    for(const bad of [{...p,planId:'../x'},{...p,state:'applying'},{...p,applyEnabled:false},{...p,expiresAt:999},{...p,join:true},{...p,targets:[{target:'panel',needsKey:true}]}])assert.equal(netbirdApplyPayload(caps,bad,{},999),null)
    assert.equal(netbirdApplyPayload(caps,p,{panel:key},999),null)
})
