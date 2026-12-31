import test from 'node:test'
import assert from 'node:assert/strict'
import { loadClient } from './client-harness.mjs'

test('archive workspace uses atomic archiveAllSessions and returns its new count', async () => {
  const client = await loadClient()
  const calls = []
  const service = {
    archiveAllSessions: async (workspaceId) => { calls.push(workspaceId); return ['s1', 's2'] },
    archiveSession: async () => { throw new Error('archiveSession fallback must not be used') },
  }
  const count = await client.__archiveWorkspaceSessions(service, { id: 'w1', sessionIds: ['s1', 's2', 's3'] })
  assert.equal(count, 2)
  assert.deepEqual(calls, ['w1'])
})

test('archive workspace surfaces archiveAllSessions rejection instead of counting success', async () => {
  const client = await loadClient()
  const failure = Object.assign(new Error('workspace/sessions-active'), { code: 'workspace/sessions-active' })
  const service = { archiveAllSessions: async () => { throw failure } }
  await assert.rejects(client.__archiveWorkspaceSessions(service, { id: 'w1', sessionIds: ['s1'] }), (error) => error === failure)
})

test('archive workspace legacy fallback awaits each archiveSession and stops on rejection', async () => {
  const client = await loadClient()
  const calls = []
  const failure = new Error('session still active')
  const service = { archiveSession: async (id) => { calls.push(id); if (id === 's2') throw failure } }
  await assert.rejects(client.__archiveWorkspaceSessions(service, { id: 'w1', sessionIds: ['s1', 's2', 's3'] }), (error) => error === failure)
  assert.deepEqual(calls, ['s1', 's2'])
})

test('preview failures keep the host outside-access-scope code for the access guide', async () => {
  const client = await loadClient()
  const outside = { error: 'request-failed', code: 'outside-access-scope', message: 'path is outside the allowed root' }
  for (const route of ['/read', '/document', '/sheet', '/stat']) {
    const failure = client.__previewError({ ok: false, body: outside }, '无法读取文件')
    assert.ok(failure instanceof Error, route)
    assert.equal(failure.code, 'outside-access-scope', route)
    assert.equal(failure.message, 'path is outside the allowed root', route)
  }
  const generic = client.__previewError({ ok: false, body: { message: '磁盘错误' } }, '无法读取文件')
  assert.equal(generic.code, null)
  assert.equal(generic.message, '磁盘错误')
  const bare = client.__previewError({ ok: false, body: null }, '无法读取文件')
  assert.equal(bare.code, null)
  assert.equal(bare.message, '无法读取文件')
})

test('shared file-menu actions stay hidden for remote hostId targets', async () => {
  const document = {
    head: { appendChild() {} },
    createElement() { return { id: '', textContent: '', remove() {} } },
  }
  const client = await loadClient({ document })
  client.window.setTimeout = setTimeout
  client.window.clearTimeout = clearTimeout
  const registrations = []
  const menus = { register(contribution) { registrations.push(contribution); return () => {} } }
  const ctx = {
    effect(fn) { const dispose = fn(); return dispose },
    slots: { inject() {}, register() { return () => {} } },
    get(name) { return name === 'contextMenus' ? menus : null },
  }
  client.apply(ctx)
  const signal = new AbortController().signal
  for (const [target, path] of [['file', '/tmp/pic.png'], ['directory', '/tmp/pic']]) {
    const contribution = registrations.find((entry) => entry.id === 'file-explorer.' + target)
    assert.ok(contribution, target + ' contribution registered')
    assert.deepEqual(await contribution.resolve({ sessionId: 's1', path, hostId: 'ssh-remote' }, signal), [])
    const local = await contribution.resolve({ sessionId: 's1', path }, signal)
    assert.equal(local.length, 1)
    assert.equal(local[0].id, target === 'file' ? 'reveal-in-file-explorer' : 'open-in-file-explorer')
  }
})
