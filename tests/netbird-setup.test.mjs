import assert from 'node:assert/strict'
import test from 'node:test'
import { NETBIRD_CLOUD, netbirdApplyPayload, netbirdFixedOriginValid, netbirdJoinAvailable, netbirdPlanMatchesOrigin, netbirdPlanPayload } from '../src/pages/dashboard/maintenance/netbird-setup.model.ts'
import { parseCapabilities } from '../src/pages/dashboard/maintenance/maintenance.model.ts'
const node='7e234a94-c8f5-4e16-b25b-698d4ffe8b66', second='39b994df-44c2-42fa-9652-dd927a18034a', planId='a'.repeat(32), key='one-time-fixture-123456'
const caps=parseCapabilities({supportedActions:['netbird.setup.plan','netbird.setup.apply','netbird.setup.catalog','netbird.setup.status','netbird.setup.recover','netbird.shell']})
const approved={managementUrl:'https://mesh.example.net',fixedOriginIp:'8.8.4.4'}
const catalog={nodes:[{uuid:node,sshEnrolled:true},{uuid:second,sshEnrolled:false}],joinEnabled:true,fixedOriginJoinEnabled:true,applyEnabled:true,remoteInstallEnabled:true,panel:{managementConnected:false}}
test('only fixed NetBird actions are advertised; targets require enrolled SSH; install-only survives missing or false JOIN gate',()=>{
    assert.equal(caps.size,5)
    for(const c of [catalog,{...catalog,joinEnabled:false},{...catalog,fixedOriginJoinEnabled:false},{nodes:catalog.nodes}]){
        assert.deepEqual(netbirdPlanPayload(true,[node],false,NETBIRD_CLOUD,c),{includePanel:true,nodeUuids:[node],join:false,managementUrl:NETBIRD_CLOUD})
        assert.deepEqual(netbirdPlanPayload(true,[node],false,'',c,'8.8.8.8',true),{includePanel:true,nodeUuids:[node],join:false,managementUrl:NETBIRD_CLOUD})
    }
    for(const nodes of [[node,node],[node,node.toUpperCase()],[second],['../../x']])assert.equal(netbirdPlanPayload(true,nodes,false,NETBIRD_CLOUD,catalog),null)
    assert.equal(netbirdPlanPayload(false,[],false,NETBIRD_CLOUD,catalog),null)
})
test('JOIN preview requires both positive capability flags, explicit origin approval and exact fixed IP',()=>{
    const preview=(c,o=approved.managementUrl,ip=approved.fixedOriginIp,a=true)=>netbirdPlanPayload(true,[node],true,o,c,ip,a)
    const expected={includePanel:true,nodeUuids:[node],join:true,...approved}
    assert.equal(netbirdJoinAvailable(catalog),true)
    assert.deepEqual(preview(catalog),expected)
    assert.equal(netbirdPlanPayload(false,[node],true,approved.managementUrl,catalog,approved.fixedOriginIp,true),null)
    assert.equal(preview({...catalog,panel:{managementConnected:true}}),null)
    assert.equal(preview({...catalog,panel:{}}),null)
    for(const bad of [{...catalog,joinEnabled:false},{...catalog,fixedOriginJoinEnabled:false},{...catalog,fixedOriginJoinEnabled:undefined},{...catalog,joinEnabled:'true'},{...catalog,fixedOriginJoinEnabled:'true'}]){
        assert.equal(netbirdJoinAvailable(bad),false)
        assert.equal(preview(bad),null)
    }
    assert.equal(preview(catalog,undefined,undefined,false),null)
    for(const o of [NETBIRD_CLOUD,'https://netbird.io','https://sub.netbird.io','https://mesh.example.net/','https://mesh.example.net:443','https://Mesh.example.net','https://mesh.example.net/path','https://user@mesh.example.net','https://mesh.example.net?x=1','https://mesh..example.net','https://8.8.4.4','https://mesh.local','https://mesh.example.net\n']){
        assert.equal(netbirdFixedOriginValid(o,approved.fixedOriginIp),false)
        assert.equal(preview(catalog,o),null)
    }
    for(const ip of ['0.0.0.0','10.0.0.1','100.64.0.1','100.127.255.255','127.0.0.1','169.254.169.254','172.16.0.1','172.31.255.255','192.0.0.1','192.0.2.1','192.168.0.1','192.88.99.1','198.18.0.1','198.19.0.1','198.51.100.1','203.0.113.1','224.0.0.1','240.0.0.1','255.255.255.255','256.0.0.1','08.8.4.4','8.8.4.4/32','8.8.4.4:443','8.8.4.4\n','::ffff:8.8.4.4','']){
        assert.equal(netbirdFixedOriginValid(approved.managementUrl,ip),false)
        assert.equal(preview(catalog,undefined,ip),null)
    }
})
test('JOIN apply needs matching qualified approved fixed origin, live plan and exact distinct keys',()=>{
    const p={status:'ok',state:'planned',applyEnabled:true,expiresAt:1000,planId,join:true,...approved,targets:[{target:'panel',needsKey:true},{target:node,needsKey:true}]}
    const keys={panel:key,[node]:'different-one-time-key-4567'}
    const apply=(p0=p,k0=keys,c=catalog,a=approved)=>netbirdApplyPayload(caps,p0,k0,999,c,a)
    assert.equal(netbirdPlanMatchesOrigin(p,catalog,approved),true)
    assert.deepEqual(apply(),{planId,setupKeys:keys})
    for(const bad of [{...p,planId:'../x'},{...p,state:'applying'},{...p,applyEnabled:false},{...p,expiresAt:999},{...p,fixedOriginIp:undefined},{...p,fixedOriginIp:'8.8.8.8'},{...p,managementUrl:'https://other.example.net'},{...p,join:false}])assert.equal(apply(bad),null)
    for(const bad of [{panel:key},{panel:key,[node]:key},{...keys,extra:'extra-key-123456'},{...keys,panel:key+'\n'}])assert.equal(apply(p,bad),null)
    assert.equal(apply(p,keys,{...catalog,fixedOriginJoinEnabled:false}),null)
    assert.equal(apply(p,keys,{...catalog,joinEnabled:false}),null)
    assert.equal(apply(p,keys,catalog,{...approved,fixedOriginIp:'8.8.8.8'}),null)
    assert.equal(netbirdApplyPayload(caps,p,keys,999,catalog),null)
    assert.equal(apply(p,keys,{...catalog,applyEnabled:false}),null)
    assert.equal(apply(p,keys,{...catalog,panel:{managementConnected:true}}),null)
    assert.equal(apply(p,keys,{...catalog,remoteInstallEnabled:false}),null)
    assert.equal(apply({...p,targets:[{target:node,needsKey:true}]},{[node]:key}),null)
    assert.equal(apply({...p,targets:[{target:'panel',needsKey:false},{target:node,needsKey:true}]},{[node]:key}),null)
    const install={status:'ok',state:'planned',applyEnabled:true,expiresAt:1000,planId,join:false,managementUrl:NETBIRD_CLOUD,targets:[{target:node,needsKey:false}]}
    assert.deepEqual(netbirdApplyPayload(caps,install,{},999,catalog),{planId,setupKeys:{}})
    assert.equal(netbirdApplyPayload(caps,{...install,join:undefined},{},999,catalog),null)
    assert.equal(netbirdApplyPayload(caps,{...install,managementUrl:undefined},{},999,catalog),null)
    assert.equal(netbirdApplyPayload(caps,install,{},999,{...catalog,applyEnabled:false}),null)
    assert.equal(netbirdApplyPayload(caps,{...install,fixedOriginIp:'8.8.8.8'},{},999,catalog),null)
})
