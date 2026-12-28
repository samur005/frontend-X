import { asRecord, asRows, isJobId, safeLabel, type Action, type Data } from '../../../../pages/dashboard/maintenance/maintenance.model.ts'
export const certificateActions=['certificates.catalog','certificates.plan','certificates.apply','certificates.recover'] as const
export const certWizardReady=(supported:Set<Action>)=>certificateActions.every(action=>supported.has(action))
const certName=(v:unknown):v is string=>typeof v==='string'&&/^[a-z0-9][a-z0-9.-]{0,252}$/.test(v)&&!v.includes('..')&&/[a-z0-9]$/.test(v)
export const domainValid=(v:string)=>certName(v)&&v.includes('.')&&v.split('.').every(p=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(p))&&/[a-z]/.test(v.split('.').at(-1)!)&&!/\.(localhost|local|internal|test|invalid|example|onion)$/.test(v)
export type CertForm={kind:'issue'|'renew';domain:string;source:string;wildcard:boolean;name:string;force:boolean}
export function certificatePayload(form:CertForm,catalog:Data):Data|null {
    if(form.kind==='renew')return certName(form.name)&&asRows(catalog.lineages).some(row=>row.name===form.name&&row.eligible===true)?{kind:'renew',name:form.name,force:form.force}:null
    const domain=form.domain.trim().toLowerCase();if(!domainValid(domain))return null
    if(form.source==='standalone')return !form.wildcard?{kind:'issue',domain,source:'standalone',wildcard:false}:null
    const source=asRows(catalog.sources).find(row=>row.name===form.source)
    if(!source||!certName(form.source)||form.wildcard&&!safeLabel(source.method).startsWith('dns-'))return null
    return {kind:'issue',domain,source:form.source,wildcard:form.wildcard}
}
export const certificatePlan=(value:unknown)=>{const row=asRecord(value);return row.status==='ok'&&isJobId(row.planId)&&certName(row.name)&&Array.isArray(row.domains)&&typeof row.restartRequired==='boolean'}
