import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import vm from 'node:vm'
import ts from 'typescript'

const dir = new URL('../src/features/ui/dashboard/nodes/selfsteal-sites/', import.meta.url)
const catalog=JSON.parse(readFileSync(new URL('selfsteal_catalog.json',dir),'utf8'))
const helper=readFileSync(new URL('selfsteal_site.py',dir),'utf8')
let source=readFileSync(new URL('selfsteal-command.ts',dir),'utf8')
source=source.replace("import catalog from './selfsteal_catalog.json'",'const catalog = '+JSON.stringify(catalog))
  .replace("import helperSource from './selfsteal_site.py?raw'",'const helperSource = '+JSON.stringify(helper))
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}})
const module={exports:{}}
vm.runInNewContext(outputText,{exports:module.exports,TextEncoder,Uint8Array,btoa})
const api=module.exports
test('catalog command uses a selected fixed template and valid shell syntax',()=>{
  const text=api.makeSelfStealCommand('apply',catalog.items[0])
  assert.match(text,/python3 selfsteal_site.py apply 'simple:/)
  assert.equal(spawnSync('bash',['-n'],{input:text}).status,0)
})
test('unknown template and invalid uploads are rejected',()=>{
  assert.throws(()=>api.makeSelfStealCommand('apply',{id:'simple:bogus; rm'}))
  assert.throws(()=>api.makeSelfStealCommand('upload',undefined,{name:'bad.php',content:new Uint8Array(4)}))
  assert.throws(()=>api.makeSelfStealCommand('upload',undefined,{name:'a.zip',content:new Uint8Array(api.MAX_WEB_UPLOAD+1)}))
})
test('custom upload has bounded SSH message and no supplied filename in shell',()=>{
  const text=api.makeSelfStealCommand('upload',undefined,{name:"name'$;something.zip",content:new Uint8Array(api.MAX_WEB_UPLOAD)})
  assert.match(text,/python3 selfsteal_site.py upload 'upload.zip'/)
  assert.ok(!text.includes("name'$;something.zip"))
  assert.ok(Buffer.byteLength(text)<2**20)
  assert.equal(spawnSync('bash',['-n'],{input:text}).status,0)
})
test('status and rollback commands do not install a template',()=>{
  for(const a of ['status','rollback'])assert.match(api.makeSelfStealCommand(a),new RegExp('python3 selfsteal_site.py '+a))
})
