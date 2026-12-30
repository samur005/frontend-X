import { asRecord, asRows, type Action, type Data } from './maintenance.model.ts'

export const NETBIRD_CLOUD = 'https://api.netbird.io'
export const netbirdPlanId = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{32}$(?![\s\S])/.test(v)
const netbirdUuid = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v)
const netbirdKey = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{12,128}$(?![\s\S])/.test(v)
export type FixedOriginApproval = {managementUrl:string;fixedOriginIp:string}
export function netbirdJoinAvailable(catalog:unknown):boolean {
    const c=asRecord(catalog)
    return c.joinEnabled===true&&c.fixedOriginJoinEnabled===true
}
export function netbirdFixedOriginValid(origin:unknown,ip:unknown):boolean {
    // Mirror the strict fixed-origin client contract without normalization or DNS lookup.
    if(typeof origin!=='string'||origin.length>253||!/^https:\/\/[a-z0-9.-]+$(?![\s\S])/.test(origin))return false
    const hostname=origin.slice(8),labels=hostname.split('.')
    if(labels.length<2||!/[a-z]/.test(labels[labels.length-1])||!labels.every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$(?![\s\S])/.test(label))||hostname==='netbird.io'||/\.(?:netbird\.io|localhost|local|internal|test|invalid|example|onion)$(?![\s\S])/.test(hostname))return false
    if(typeof ip!=='string'||!/^[0-9]{1,3}(?:\.[0-9]{1,3}){3}$(?![\s\S])/.test(ip))return false
    const octets=ip.split('.').map(Number)
    if(octets.some(o=>o>255)||octets.join('.')!==ip)return false
    const [a,b,c]=octets
    return !(a===0||a===10||a===127||a>=224||a===100&&b>=64&&b<=127||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===0&&(c===0||c===2)||b===88&&c===99||b===168)||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113)
}
export function netbirdPlanPayload(panel:boolean,nodes:string[],join:boolean,origin:string,catalog:unknown,fixedOriginIp='',originApproved=false):Data|null {
    const c=asRecord(catalog),available=asRows(c.nodes).filter(n=>n.sshEnrolled===true).map(n=>n.uuid)
    if((!panel&&!nodes.length)||nodes.length>3||nodes.some(n=>!netbirdUuid(n)||!available.includes(n))||new Set(nodes.map(n=>n.toLowerCase())).size!==nodes.length)return null
    if(!join)return {includePanel:panel,nodeUuids:nodes,join:false,managementUrl:NETBIRD_CLOUD}
    if(!panel||asRecord(c.panel).managementConnected!==false||!netbirdJoinAvailable(c)||!originApproved||!netbirdFixedOriginValid(origin,fixedOriginIp))return null
    return {includePanel:panel,nodeUuids:nodes,join:true,managementUrl:origin,fixedOriginIp}
}
export function netbirdPlanMatchesOrigin(value:unknown,catalog:unknown,approved?:FixedOriginApproval):boolean {
    const p=asRecord(value)
    const rows=asRows(p.targets)
    if(p.join!==true)return p.join===false&&p.fixedOriginIp===undefined&&p.managementUrl===NETBIRD_CLOUD&&!rows.some(v=>v.needsKey===true)
    return rows.some(v=>v.target==='panel')&&rows.every(v=>v.needsKey===true)&&asRecord(asRecord(catalog).panel).managementConnected===false&&netbirdJoinAvailable(catalog)&&approved!==undefined&&netbirdFixedOriginValid(p.managementUrl,p.fixedOriginIp)&&p.managementUrl===approved.managementUrl&&p.fixedOriginIp===approved.fixedOriginIp
}
export function netbirdApplyPayload(supported:Set<Action>,value:unknown,keys:Record<string,string>,now=Date.now()/1000,catalog?:unknown,approved?:FixedOriginApproval):Data|null {
    const p=asRecord(value),c=asRecord(catalog),rows=asRows(p.targets),required=rows.filter(v=>v.needsKey===true).map(v=>v.target)
    if(c.applyEnabled!==true||rows.some(v=>v.target!=='panel')&&c.remoteInstallEnabled!==true||rows.some(v=>v.target!=='panel'&&!netbirdUuid(v.target))||new Set(rows.map(v=>String(v.target).toLowerCase())).size!==rows.length)return null
    if(!supported.has('netbird.setup.apply')||!netbirdPlanId(p.planId)||p.status!=='ok'||p.state!=='planned'||p.applyEnabled!==true||typeof p.expiresAt!=='number'||p.expiresAt<=now||!rows.length||rows.length>4||required.some(v=>v!=='panel'&&!netbirdUuid(v))||new Set(required).size!==required.length||!netbirdPlanMatchesOrigin(p,catalog,approved))return null
    if(Object.keys(keys).length!==required.length||Object.keys(keys).some(k=>!required.includes(k)||!netbirdKey(keys[k]))||new Set(Object.values(keys)).size!==Object.keys(keys).length)return null
    return {planId:p.planId,setupKeys:{...keys}}
}
