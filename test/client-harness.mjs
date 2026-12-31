/** Load the browser-only client module in Node for pure helper tests. */
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export function memoryStorage() {
  const map = new Map()
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)) },
    removeItem: (key) => { map.delete(key) },
    clear: () => { map.clear() },
    key: (index) => [...map.keys()][index] ?? null,
    get length() { return map.size },
  }
}

export async function loadClient(options = {}) {
  let definition = null
  const win = {
    __ModuleLoader__: { load: (value) => { definition = value } },
    localStorage: memoryStorage(),
    addEventListener() {},
    removeEventListener() {},
  }
  const here = path.dirname(fileURLToPath(import.meta.url))
  const source = await readFile(path.join(here, '..', 'lib', 'client.js'), 'utf8')
  new Function('window', 'document', source)(win, options.document)
  if (definition === null) throw new Error('client.js did not register a module definition')
  const noop = () => {}
  const fakeReact = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    Fragment: Symbol('react.fragment'),
    useState: (init) => [typeof init === 'function' ? init() : init, noop],
    useEffect: noop,
    useLayoutEffect: noop,
    useMemo: (factory) => factory(),
    useCallback: (fn) => fn,
    useRef: (initial) => ({ current: initial }),
    memo: (component) => component,
  }
  const fakeRequire = (id) => {
    if (id === 'react') return fakeReact
    throw new Error('unexpected require in client.js: ' + id)
  }
  const moduleExports = definition.factory(fakeRequire)
  return { id: definition.id, window: win, ...moduleExports }
}
