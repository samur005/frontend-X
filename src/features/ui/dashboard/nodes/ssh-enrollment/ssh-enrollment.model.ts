export type AuthMethod = 'password' | 'key'
export interface EnrollmentPreview { resolvedIpv4: string; fingerprint: string; port: number }
const fingerprintPattern = /^SHA256:[a-zA-Z0-9+/]{43}$/
const ipv4Pattern = /^\d{1,3}(?:\.\d{1,3}){3}$/
const uuidPattern = /^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$/

export const validSshPort = (port: unknown): port is number => typeof port === 'number' && Number.isInteger(port) && port > 0 && port <= 65535
export function parseEnrollmentPreview(result: unknown, port: unknown): EnrollmentPreview | null {
    if (!result || typeof result !== 'object' || Array.isArray(result) || !validSshPort(port)) return null
    const row = result as Record<string, unknown>
    if (row.status !== 'ok' || row.enrolled !== false || row.port !== port || typeof row.fingerprint !== 'string' ||
        row.fingerprint.length !== 50 || !fingerprintPattern.test(row.fingerprint) || typeof row.resolvedIpv4 !== 'string' ||
        !ipv4Pattern.test(row.resolvedIpv4) || row.resolvedIpv4.split('.').some(segment => Number(segment) > 255)) return null
    return { resolvedIpv4: row.resolvedIpv4, fingerprint: row.fingerprint, port }
}
export const fingerprintMatches = (preview: EnrollmentPreview | null, fingerprint: string): boolean =>
    !!preview && fingerprint.trim() === preview.fingerprint

export function validCredential(method: AuthMethod, credential: string): boolean {
    const bytes = new TextEncoder().encode(credential).length
    return !!credential.trim() && !credential.includes('\0') &&
        (method === 'password' ? bytes <= 1024 && !/[\r\n]/.test(credential) :
            method === 'key' && bytes <= 12288 && credential.trimStart().startsWith('-----BEGIN '))
}
export function enrollmentPayload(nodeUuid: string, preview: EnrollmentPreview | null, fingerprint: string,
    method: AuthMethod, credential: string, confirmed: boolean, secure: boolean) {
    if (!uuidPattern.test(nodeUuid) || nodeUuid.length !== 36 || !preview || !confirmed || !secure ||
        !fingerprintMatches(preview,fingerprint) || !validCredential(method,credential)) return null
    return { nodeUuid, port: preview.port, resolvedIpv4: preview.resolvedIpv4, fingerprint: preview.fingerprint, method, credential }
}
