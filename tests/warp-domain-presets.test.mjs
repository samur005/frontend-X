import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {WARP_DOMAIN_PRESETS,WARP_DOMAIN_LIMIT,parseWarpDomains,presetState,toggleWarpPreset} from '../src/features/ui/dashboard/nodes/warp-native/warp-domain-presets.model.ts'
test('all curated presets are valid DNS names and fit backend limit',()=>{
    const all=WARP_DOMAIN_PRESETS.flatMap(p=>p.domains)
    assert.equal(parseWarpDomains(all.join('\n')).valid,true);assert.ok(new Set(all).size<=WARP_DOMAIN_LIMIT)
    assert.ok(all.every(d=>!d.includes('*')&&!d.includes('://')))
    for(const id of ['youtube','google','openai','telegram'])assert.ok(WARP_DOMAIN_PRESETS.some(p=>p.id===id))
})
test('multiple checkboxes merge, deduplicate and remove only their own domains',()=>{
    const initial='CUSTOM.example.com\nYouTube.com.'
    const youtube=WARP_DOMAIN_PRESETS.find(p=>p.id==='youtube'), openai=WARP_DOMAIN_PRESETS.find(p=>p.id==='openai')
    assert.deepEqual(presetState(parseWarpDomains(initial).domains,youtube),{checked:false,indeterminate:true})
    let value=toggleWarpPreset(initial,'youtube',true);value=toggleWarpPreset(value,'openai',true)
    let list=parseWarpDomains(value).domains;assert.ok(list.includes('custom.example.com'));assert.equal(list.filter(d=>d==='youtube.com').length,1);assert.equal(presetState(list,youtube).checked,true);assert.equal(presetState(list,openai).checked,true)
    value=toggleWarpPreset(value,'youtube',false);list=parseWarpDomains(value).domains
    assert.equal(presetState(list,youtube).checked,false);assert.equal(presetState(list,openai).checked,true);assert.ok(list.includes('custom.example.com'))
    const edited=list.filter(d=>d!=='openai.com');assert.deepEqual(presetState(edited,openai),{checked:false,indeterminate:true})
})
test('invalid custom input is retained and cannot bypass backend domain limit',()=>{
    const value=toggleWarpPreset('bad://url\n*.example.com\nCUSTOM.example.com','telegram',true)
    const result=parseWarpDomains(value);assert.equal(result.valid,false);assert.deepEqual(result.invalid,['bad://url','*.example.com']);assert.ok(result.domains.includes('custom.example.com'))
    assert.equal(parseWarpDomains(Array.from({length:33},(_,i)=>`a${i}.example.com`).join('\n')).valid,false)
    assert.equal(parseWarpDomains('127.0.0.1\na.local\na..example.com\n.').invalid.length,4)
})
test('checkboxes only modify local editable state, preview remains explicit',()=>{
    const ui=readFileSync(new URL('../src/features/ui/dashboard/nodes/warp-native/warp-native.feature.tsx',import.meta.url),'utf8')
    assert.match(ui,/WARP_DOMAIN_PRESETS\.map\(p=>\{const state=presetState/);assert.match(ui,/<Checkbox key=\{p\.id\} checked=\{state\.checked\}/)
    assert.match(ui,/setDomains\(toggleWarpPreset\(domains,p\.id,e\.currentTarget\.checked\)\);formChanged\(\)/)
    assert.match(ui,/domains:editsDomains\?domainList\.domains:\[\]/);assert.match(ui,/if\(!isJobId\(plan\?\.planId\)\|\|!confirmed\)return/)
})
