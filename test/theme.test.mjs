import test from 'node:test'
import assert from 'node:assert/strict'
import { loadClient } from './client-harness.mjs'

const client = await loadClient()
const { __readPrefs, __writePrefs, __themeStyleOf, __themeDefs, __glassOn } = client
const KEY = 'dsh-file-explorer:prefs'

function setStored(value) { client.window.localStorage.setItem(KEY, JSON.stringify(value)) }
function reset() { client.window.localStorage.clear() }

test('themeStyle defaults to default and migrates legacy glass preferences', () => {
  reset()
  assert.equal(__readPrefs().themeStyle, 'default')
  assert.equal(__readPrefs().glass, 'off')
  setStored({ glass: 'glass' })
  assert.equal(__readPrefs().themeStyle, 'glass')
  setStored({ glass: 'soft' })
  assert.equal(__readPrefs().themeStyle, 'glass')
  setStored({ glass: 'off' })
  assert.equal(__readPrefs().themeStyle, 'default')
  setStored({ glass: 'paper' })
  assert.equal(__readPrefs().themeStyle, 'default')
  setStored({ glass: 'glass', themeStyle: 'still' })
  assert.equal(__readPrefs().themeStyle, 'glass')
  setStored({ glass: 'off', themeStyle: 'still' })
  assert.equal(__readPrefs().themeStyle, 'default')
  setStored({ glass: 'off', themeStyle: 'glass' })
  assert.equal(__readPrefs().themeStyle, 'glass')
  assert.equal(__readPrefs().glass, 'glass')
  setStored({ glass: 'glass', themeStyle: 'not-a-theme' })
  assert.equal(__readPrefs().themeStyle, 'glass')
})

test('switching themeStyle keeps hidden glass settings and restores them on return', () => {
  reset()
  __writePrefs({ themeStyle: 'glass', glassWall: 'chunzhuo', glassTransparency: 75, glassImageId: 'img-1', glassImageFit: 'fit', fontStyle: 'sea' })
  let prefs = __readPrefs()
  assert.equal(prefs.themeStyle, 'glass')
  assert.equal(prefs.glass, 'glass')
  assert.equal(prefs.glassTransparency, 75)
  assert.equal(prefs.glassImageId, 'img-1')
  assert.equal(prefs.fontStyle, 'sea')
  __writePrefs({ themeStyle: 'default' })
  prefs = __readPrefs()
  assert.equal(prefs.themeStyle, 'default')
  assert.equal(prefs.glass, 'off')
  assert.equal(prefs.glassTransparency, 75)
  assert.equal(prefs.glassImageId, 'img-1')
  assert.equal(prefs.glassImageFit, 'fit')
  assert.equal(prefs.fontStyle, 'sea')
  __writePrefs({ themeStyle: 'glass' })
  prefs = __readPrefs()
  assert.equal(prefs.themeStyle, 'glass')
  assert.equal(prefs.glassTransparency, 75)
  assert.equal(prefs.glassImageId, 'img-1')
})

test('theme registry keeps only default and glass themes', () => {
  assert.equal(__themeStyleOf('default'), 'default')
  assert.equal(__themeStyleOf('still'), 'default')
  assert.equal(__themeStyleOf('bogus'), 'default')
  assert.deepEqual(Object.keys(__themeDefs), ['default', 'glass'])
  assert.equal(__themeDefs.default.layout, 'classic')
  assert.equal(__themeDefs.glass.layout, 'classic')
  assert.equal(__themeDefs.glass.glassSettings, true)
  assert.equal(__themeDefs.default.glassSettings, false)
  assert.equal(__glassOn({ themeStyle: 'glass' }), true)
  assert.equal(__glassOn({ themeStyle: 'default' }), false)
  assert.equal(__glassOn({}), false)
})

test('glass background accepts the Still blurred preset without changing themeStyle', () => {
  reset()
  __writePrefs({ themeStyle: 'glass', glassWall: 'still' })
  const prefs = __readPrefs()
  assert.equal(prefs.themeStyle, 'glass')
  assert.equal(prefs.glassWall, 'still')
  assert.equal(__glassOn(prefs), true)
})
