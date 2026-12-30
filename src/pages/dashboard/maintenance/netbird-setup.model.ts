import { asRecord, asRows, type Action, type Data } from './maintenance.model.ts'

export const NETBIRD_CLOUD = 'https://api.netbird.io'
export const netbirdPlanId = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{32}$(?![\s\S])/.test(v)
const netbirdUuid = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v)
const netbirdKey = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{12,128}$(?![\s\S])/.test(v)
function availableTargets(panel: boolean,nodes: string[],catalog:unknown): boolean {
    const c=asRecord(catalog), available=asRows(c.nodes).filter(n=>n.sshEnrolled===true).map(n=>n.uuid)
    return (panel||nodes.length>0)&&nodes.length<=3&&nodes.every(n=>netbirdUuid(n)&&available.includes(n))&&new Set(nodes.map(n=>n.toLowerCase())).size===nodes.length
}
function fixedOrigin(value:string):boolean {
    if(value.length>253||!value.startsWith('https://'))return false
    const host=value.slice(8),labels=host.split('.')
    return labels.length>=2&&!/^\d+$/.test(labels[labels.length-1])&&labels.every(part=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part))&&host!=='netbird.io'&&!host.endsWith('.netbird.io')&&!['.localhost','.local','.internal','.test','.invalid','.example','.onion'].some(s=>host.endsWith(s))
}
function fixedIpv4(value:string):boolean {
    if(!/^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$(?![\s\S])/.test(value))return false
    const [a,b,c,d]=value.split('.').map(Number)
    if([a,b,c,d].some(n=>n>255))return false
    return a!==0&&a!==10&&a!==127&&a<224&&!(a===100&&b>=64&&b<=127)&&!(a===169&&b===254)&&!(a===172&&b>=16&&b<=31)&&!(a===192&&((b===0&&(c===0||c===2))||b===168||(b===88&&c===99)))&&!(a===198&&(b===18||b===19||(b===51&&c===100)))&&!(a===203&&b===0&&c===113)
}
// Pure candidate schema, not wired to the live request handler. The API and
// host installers keep automatic enrollment disabled until release qualification.
export function netbirdCandidateJoinPayload(panel:boolean,nodes:string[],origin:string,fixedOriginIp:string,catalog:unknown):Data|null {
    const c=asRecord(catalog)
    if(!panel||!availableTargets(panel,nodes,catalog)||c.joinEnabled!==true||c.fixedOriginJoinEnabled!==true||!fixedOrigin(origin)||!fixedIpv4(fixedOriginIp))return null
    return {includePanel:panel,nodeUuids:nodes,join:true,managementUrl:origin,fixedOriginIp}
}
export function netbirdPlanPayload(panel: boolean, nodes: string[], join: boolean, _origin: string, catalog: unknown): Data | null {
    if(join||!availableTargets(panel,nodes,catalog))return null
    return {includePanel:panel,nodeUuids:nodes,join:false,managementUrl:NETBIRD_CLOUD}
}
export function netbirdApplyPayload(supported:Set<Action>,value:unknown,keys:Record<string,string>,now=Date.now()/1000): Data|null {
    const p=asRecord(value), rows=asRows(p.targets), required=rows.filter(v=>v.needsKey===true).map(v=>v.target)
    if (p.join===true||!supported.has('netbird.setup.apply')||!netbirdPlanId(p.planId)||p.status!=='ok'||p.state!=='planned'||p.applyEnabled!==true||typeof p.expiresAt!=='number'||p.expiresAt<=now||!rows.length||rows.length>4||required.some(v=>v!=='panel'&&!netbirdUuid(v))||new Set(required).size!==required.length) return null
    if (required.length!==0||Object.keys(keys).length!==required.length||Object.keys(keys).some(k=>!required.includes(k)||!netbirdKey(keys[k]))||new Set(Object.values(keys)).size!==Object.keys(keys).length)return null
    return {planId:p.planId,setupKeys:{...keys}}
}
