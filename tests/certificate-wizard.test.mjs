import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { certificateActions, certificatePayload, certificatePlan, certWizardReady, domainValid } from '../src/features/ui/dashboard/certificates/certificate-wizard.model.ts'
import { parseCapabilities } from '../src/pages/dashboard/maintenance/maintenance.model.ts'
const catalog={lineages:[{name:'vpn.example.com',eligible:true,method:'dns-cloudflare'},{name:'manual.example.com',eligible:false}],sources:[{name:'vpn.example.com',method:'dns-cloudflare'}]}
const form={kind:'issue',domain:'New.Example.Com',source:'vpn.example.com',wildcard:true,name:'',force:false}
test('known DNS source, wildcard, valid domain and independent renewal',()=>{
    assert.deepEqual(certificatePayload(form,catalog),{kind:'issue',domain:'new.example.com',source:'vpn.example.com',wildcard:true});assert.equal(certificatePayload({...form,source:'standalone'},catalog),null);assert.equal(certificatePayload({...form,source:'unlisted'},catalog),null)
    assert.deepEqual(certificatePayload({...form,kind:'renew',name:'vpn.example.com'},catalog),{kind:'renew',name:'vpn.example.com',force:false});assert.equal(certificatePayload({...form,kind:'renew',name:'manual.example.com'},catalog),null)
    for(const domain of ['https://example.com','127.0.0.1','a.local','../secret','*.example.com','a..example.com'])assert.equal(domainValid(domain),false)
})
test('wizard actions require complete advertised support and exact approved plan',()=>{
    assert.equal(certWizardReady(parseCapabilities({supportedActions:certificateActions})),true);assert.equal(certWizardReady(parseCapabilities({supportedActions:certificateActions.slice(0,-1)})),false)
    assert.equal(certificatePlan({status:'ok',planId:'a'.repeat(32),name:'vpn.example.com',domains:['vpn.example.com'],restartRequired:true}),true);assert.equal(certificatePlan({status:'ok',planId:'a'.repeat(32),name:'vpn.example.com'}),false)
    const ui=readFileSync(new URL('../src/features/ui/dashboard/certificates/certificate-wizard.feature.tsx',import.meta.url),'utf8')
    const section=readFileSync(new URL('../src/pages/dashboard/maintenance/maintenance.sections.tsx',import.meta.url),'utf8')
    assert.match(ui,/if\(!confirmed\|\|!certificatePlan\(plan\)\)return/);assert.match(ui,/run\('certificates.apply',\{planId:id\},true\)/);assert.match(section,/<CertificateWizardFeature supported=\{supported\}/)
})
