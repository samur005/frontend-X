import assert from 'node:assert/strict'
import test from 'node:test'
import { parseEnrollmentPreview, fingerprintMatches, enrollmentPayload, validCredential, validSshPort } from '../src/features/ui/dashboard/nodes/ssh-enrollment/ssh-enrollment.model.ts'
import { parseCapabilities } from '../src/pages/dashboard/maintenance/maintenance.model.ts'
const fingerprint = 'SHA256:' + 'a'.repeat(43)
const uuid = '11111111-2222-4333-8444-555555555555'
const response = { status:'ok', enrolled:false, resolvedIpv4:'8.8.8.8', fingerprint, port:22 }

test('SSH preview binds exact port and rejects malformed fingerprint/IP', () => {
    assert.deepEqual(parseEnrollmentPreview(response,22),{resolvedIpv4:'8.8.8.8',fingerprint,port:22})
    for (const tweak of [{status:'error'},{enrolled:true},{fingerprint:'bad'},{fingerprint:fingerprint+'\n'},{resolvedIpv4:'256.1.1.1'},{port:22.5},{port:'22'}])
        assert.equal(parseEnrollmentPreview({...response,...tweak},22),null)
    assert.equal(parseEnrollmentPreview(response,2222),null)
    assert.equal(validSshPort('22'),false)
    assert.equal(validSshPort(65536),false)
})
test('credentials cannot produce a request until independent fingerprint, explicit confirmation and HTTPS', () => {
    const preview=parseEnrollmentPreview(response,22)
    assert(fingerprintMatches(preview,fingerprint))
    assert(!fingerprintMatches(preview,'SHA256:'+'b'.repeat(43)))
    assert.equal(enrollmentPayload(uuid,preview,fingerprint,'password','secret',false,true),null)
    assert.equal(enrollmentPayload(uuid,preview,fingerprint,'password','secret',true,false),null)
    assert.equal(enrollmentPayload(uuid,preview,'wrong','password','secret',true,true),null)
    assert.equal(enrollmentPayload(uuid,preview,fingerprint,'password','secret\n',true,true),null)
    assert.deepEqual(enrollmentPayload(uuid,preview,fingerprint,'password','secret',true,true),
        {nodeUuid:uuid, port:22, resolvedIpv4:'8.8.8.8', fingerprint, method:'password', credential:'secret'})
    assert(!validCredential('password','é'.repeat(513)))
    assert(!validCredential('key','not-a-private-key'))
    assert(validCredential('key','-----BEGIN OPENSSH PRIVATE KEY-----\nfixture\n'))
})
test('capabilities accept only the fixed SSH enrollment actions', () => {
    const allowed=['ssh.enrollment.status','ssh.enrollment.inspect','ssh.enrollment.apply']
    assert.deepEqual([...parseCapabilities({supportedActions:[...allowed,'ssh.exec','ssh.configure']})],allowed)
})
