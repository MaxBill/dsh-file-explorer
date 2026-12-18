import test from 'node:test'
import assert from 'node:assert/strict'
import { loadClient } from './client-harness.mjs'

const client = await loadClient()
const { __readPrefs, __writePrefs, __setWorkspaceService, __currentWorkspacePath, window } = client
const KEY = 'dsh-file-explorer:prefs'

test('startup defaults to the home folder and default access mode', () => {
  window.localStorage.clear()
  const prefs = __readPrefs()
  assert.equal(prefs.startLocation, 'home')
  assert.equal(prefs.accessMode, 'default')
  assert.equal(prefs.restoreView, true)
  assert.equal(prefs.startSideOpen, true)
  assert.equal(prefs.startPaneOpen, false)
  assert.equal(prefs.hideExtensions, false)
  __writePrefs({ hideExtensions: true })
  assert.equal(__readPrefs().hideExtensions, true)
  __writePrefs({ hideExtensions: false })
  assert.equal(__readPrefs().hideExtensions, false)
  window.localStorage.setItem(KEY, JSON.stringify({ showExtensions: false }))
  assert.equal(__readPrefs().hideExtensions, true)
  window.localStorage.removeItem(KEY)
  __writePrefs({ startLocation: 'last' })
  assert.equal(__readPrefs().startLocation, 'last')
  __writePrefs({ startLocation: 'workspace' })
  assert.equal(__readPrefs().startLocation, 'workspace')
})

test('workspace start resolves the workspace owning the current DSH session', () => {
  window.localStorage.clear()
  window.localStorage.setItem('dsh.sessions.current', JSON.stringify({ sessionId: 'session-two' }))
  __setWorkspaceService({ list: { getSnapshot: () => ({ items: [
    { workspaceId: 'w1', path: '/work/one', title: 'One', sessionIds: ['session-one'] },
    { workspaceId: 'w2', path: '/work/two', title: 'Two', sessionIds: ['session-two'] },
  ] }) } })
  assert.equal(__currentWorkspacePath(), '/work/two')
  window.localStorage.removeItem('dsh.sessions.current')
  assert.equal(__currentWorkspacePath(), '/work/one')
  __setWorkspaceService(null)
  assert.equal(__currentWorkspacePath(), null)
})
