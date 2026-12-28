/** Curated service-owned DNS suffixes, not a complete or dynamically fetched allowlist.
 * References: Google YouTube Data API, embedding and Chrome/Android network docs;
 * https://help.openai.com/en/articles/9247338-network-recommendations-for-chatgpt-errors-on-web-and-apps
 * https://core.telegram.org/bug-bounty ; https://core.telegram.org/api/links
 * https://docs.github.com/en/copilot/reference/copilot-allowlist-reference
 * https://support.discord.com/hc/en-us/articles/360042987951-Discordapp-com-is-now-Discord-com
 * No IP ranges, broad TLDs, external CDN wildcard domains, or regex rules.
 */
export const WARP_DOMAIN_LIMIT=32
export const WARP_DOMAIN_PRESETS = [
    {id:'youtube',name:'YouTube',ru:'Видео, миниатюры, проигрыватель, API',en:'Video, thumbnails, player and API',domains:['youtube.com','youtu.be','youtube-nocookie.com','googlevideo.com','ytimg.com','youtube.googleapis.com']},
    {id:'google',name:'Google',ru:'Основные сайты, авторизация, API и статика Google',en:'Google sites, sign-in, APIs and static assets',domains:['google.com','googleapis.com','gstatic.com','googleusercontent.com']},
    {id:'openai',name:'OpenAI / ChatGPT',ru:'ChatGPT, API, загрузки и ресурсы OpenAI',en:'ChatGPT, API, uploads and OpenAI assets',domains:['openai.com','chatgpt.com','oaistatic.com','oaiusercontent.com']},
    {id:'telegram',name:'Telegram',ru:'Веб-версия, публичные ссылки и страницы; IP-трафик приложения не охватывается',en:'Web, public links and pages; app IP traffic is not covered',domains:['telegram.org','t.me','telegram.me','telegram.dog','telegra.ph']},
    {id:'github',name:'GitHub / Copilot',ru:'Репозитории, ресурсы и Copilot',en:'Repositories, assets and Copilot',domains:['github.com','githubusercontent.com','githubassets.com','githubcopilot.com']},
    {id:'discord',name:'Discord',ru:'Сайт, приглашения и старые адреса Discord',en:'Site, invites and legacy Discord domains',domains:['discord.com','discord.gg','discordapp.com']}
] as const
export type WarpPresetId=typeof WARP_DOMAIN_PRESETS[number]['id']
const validDomain=/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/
export function parseWarpDomains(value:string){
    // Normalize only whitespace/case and a DNS trailing dot. Do not silently
    // convert URLs, wildcard or Xray syntax; the backend accepts plain names.
    const domains=[...new Set(value.split(/[\s,]+/).filter(Boolean).map(s=>s.toLowerCase().replace(/(?<=[a-z0-9])\.$/,'')))]
    const invalid=domains.filter(name=>!validDomain.test(name)||/\.(?:localhost|local|internal|test|invalid|example|onion)$/.test(name))
    return {domains,invalid,valid:domains.length>0&&domains.length<=WARP_DOMAIN_LIMIT&&invalid.length===0}
}
export function presetState(domains:readonly string[],preset:typeof WARP_DOMAIN_PRESETS[number]){
    const found=preset.domains.filter(d=>domains.includes(d)).length
    return {checked:found===preset.domains.length,indeterminate:found>0&&found<preset.domains.length}
}
export function toggleWarpPreset(value:string,id:WarpPresetId,enabled:boolean):string{
    const preset=WARP_DOMAIN_PRESETS.find(p=>p.id===id)
    if(!preset)return value
    const domains=parseWarpDomains(value).domains
    if(enabled)return [...new Set([...domains,...preset.domains])].join('\n')
    // Preserve overlaps with other fully selected presets. Any unrelated manual
    // entries, including invalid values that still need correction, remain.
    const retained=new Set<string>(WARP_DOMAIN_PRESETS.filter(p=>p.id!==id&&presetState(domains,p).checked).flatMap(p=>p.domains))
    const removed=new Set<string>(preset.domains)
    return domains.filter(d=>!removed.has(d)||retained.has(d)).join('\n')
}
