import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseCapabilities } from '../src/pages/dashboard/maintenance/maintenance.model.ts'
test('Telegram backup and proxy have explicit capability names, not arbitrary commands',()=>{
    const actions=['telegram.status','telegram.configure','telegram.test','telegram.send','telegram.age.install','telegram.proxy.save','telegram.proxy.start','telegram.proxy.stop','telegram.proxy.remove','telegram.proxy.test']
    const parsed=parseCapabilities({supportedActions:[...actions,'telegram.exec','proxy.run']})
    assert.deepEqual([...parsed],actions)
})
