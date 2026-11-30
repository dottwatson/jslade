# Engine events

Cross-cutting hooks on the public `Jslade` object. Use them for lazy loading,
logging, feature flags, or integration with your backend — without monkey-patching
the engine.

```js
Jslade.before('component:request', fn)
Jslade.after('mount', fn)
Jslade.once('compile', fn)
Jslade.off('mount', fn)
```

---

## API

| Method | Phase | Notes |
|--------|-------|-------|
| `before(event, fn)` | Runs **before** the action | `return false` (strict `===`) stops the pipeline |
| `after(event, fn)` | Runs **after** the action | Observational — return value ignored |
| `once(event, fn)` | One-shot **after** listener | Self-removes after the first fire |
| `off(event, fn)` | Removes `fn` | Pass the same function reference you registered |

`start()`, `mountAll()`, and `renderTo()` return a Promise.
`startAsync()`, `mountAllAsync()`, and `renderToAsync()` are the same functions.

| Call | The promise resolves to |
|------|-------------------------|
| `start()` / `mountAll()` | The instances mounted by that call |
| `renderTo()` | The instance, or `null` when the name is missing or refused |

When no `before('component:resolve')` listener returns a Promise, the engine
mounts in the same turn, before the call returns. The next line already sees the
DOM. `await` is how you read the return value, and how you wait when a listener
fetches.

`Jslade.render()` stays synchronous. It does not fire `component:resolve` and
cannot wait.

A `before` listener on any other event must stay synchronous. A returned Promise
is refused. Load a missing component from `component:resolve`.

---

## Events

| Event | When | Payload highlights |
|-------|------|-------------------|
| `component:request` | A component name is needed (`<jslade>`, `renderTo`, `@component`, `render`, including a re-render) | `name`, `via`, `state`, `origin`, `sourceFile` |
| `component:resolve` | A name is missing, before `start` / `mountAll` / `renderTo` paints. Each literal `@component('name')` child is a separate call | `name`, `via`, `state` (always `missing`), `origin`, `sourceFile`. `after` adds `found`, `blocked` |
| `compile` | Source is compiled into `compiledComponents` | `name`, `origin`, `sourceFile`, `ms` (after) |
| `mount` | Live instance created and `mount()` hook runs | `name`, `via`, `instance`, `props`, `origin` |
| `unmount` | Instance teardown — `unmount()` / `remove()`, a morph discard, or the mount node (or an ancestor) leaving the document. `before('unmount')` can still block it | `name`, `instance`, `origin` |
| `resource:load` | `loadResources()` / `this.loadResources()` | `type`, `src`, `status`, `time` |
| `directive:register` | `Jslade.directive()` / `Jslade.if()` | `name`, `type` |
| `wire:send` | Wire message published | `channel`, `value`, `local`, `time` |
| `wire:subscribe` | `receive()` registered | `channel`, `local`, `instance` |
| `wire:unsubscribe` | Unsubscribe function called | `channel`, `local`, `instance` |

### `via` (component:request / component:resolve / mount)

| Value | Trigger |
|-------|---------|
| `placeholder` | `<jslade name="…">` |
| `renderTo` | `Jslade.renderTo()` |
| `child` | `@component('…')` in a template |
| `render` | `Jslade.render()` or internal render path |
| `internal` | Engine-internal ensure path |

### `state` / `origin` (component metadata)

| `state` | Meaning |
|---------|---------|
| `missing` | Not registered yet |
| `registered` | Source in memory, not compiled |
| `compiled` | Ready in `compiledComponents` |

| `origin` | Meaning |
|----------|---------|
| `import` | Registered via `Jslade.import()` |
| `dom` | Found via `scanDOM()` / in-page `<noembed>` |
| `inline` | Pre-parsed object passed to `import()` |
| `null` | Unknown / not applicable |

`sourceFile` is set when you pass `{ sources: { 'name': 'path/file.jsd' } }` to
`import()`.

---

## Loading a missing component

`component:resolve` is the place to fetch a component that is not registered yet.
The listener receives one name. It calls `Jslade.import()` for that name, or
returns `false` to leave it missing.

```js
Jslade.before('component:resolve', function (request) {
    return fetch('/components/' + request.name + '.jsd').then(function (res) {
        if (!res.ok) return false
        return res.text().then(function (src) {
            Jslade.import(
                { [request.name]: src },
                { sources: { [request.name]: 'components/' + request.name + '.jsd' } }
            )
        })
    })
})

await Jslade.start({ dev: true })
```

Before paint, Jslade asks for the name you mounted, then for every literal
`@component('name')` or `@component("name")` in that source, and for each of
those children. The listener still loads only the name it was given. The parent
is asked first, because its source is what names the children. Mount waits until
that closure is registered.

Names already in memory do not fire `component:resolve`. Two callers that need
the same missing name share one Promise. `@@component` is text, not a child.
`@component(expr)` is not visible ahead of render: that name must already be
registered, or the child slot is empty.

`return false` skips the mount of that name. A refused child does not stop the
parent; the missing child warns at render time.

`component:request` still fires every time a name is used, including a re-render
of a component that is already compiled. It stays synchronous. `return false`
there still blocks that use. It is not the fetch hook.

`Jslade.render()` does not run this walk. A name it cannot see stays missing.

After `import()`, call `Jslade.mountAll()` again if new placeholders appeared
while the page was already running.

### Name to URL catalog

When the URL is not derived from the component name, keep a map. The listener
loads only `request.name`. The walk above asks for the literal children.

```js
const catalog = {
    'reports/table': '/components/reports/table.jsd',
    'reports/row': '/components/reports/row.jsd',
    'reports/row-actions': '/components/reports/row-actions.jsd',
}

Jslade.before('component:resolve', function (request) {
    const url = catalog[request.name]
    if (!url) return false

    return fetch(url).then(function (res) {
        if (!res.ok) return false
        return res.text().then(function (src) {
            Jslade.import({ [request.name]: src }, { sources: { [request.name]: url } })
        })
    })
})

await Jslade.start()
```

`request.name` is the component name. Writing a field onto the payload does not
register anything: **`import()`** does. A catalog value is the URL to fetch,
whether it starts with `/` or `https://`.

If `table.jsd` contains `@component('reports/row')` and the row contains
`@component('reports/row-actions')`, Jslade asks for the three names before
paint. The listener does not walk them.

The same listener serves HTML inserted later:

```js
panel.innerHTML = html
await Jslade.mountAll(panel)
```

---

## Blocking with `return false`

```js
Jslade.before('mount', ({ name }) => {
    if (name === 'admin/panel' && !window.userIsAdmin) return false
})
```

Blocked resolve/request/compile/mount/unmount paths fail silently in production; with
`Jslade.start({ dev: true })` you still get console warnings for skipped
placeholders.

---

## Debug bar

The debug bar still listens on `Jslade._hooks` (legacy internal arrays). Public
`after('wire:send')` and `after('resource:load')` mirror the same payloads.

See [Architecture and customization](../07-debug-bar/27-architecture-and-customization.md).

---

## Checking whether a component exists

```js
Jslade.hasComponent('demo/counter')   // true if registered or compiled
Jslade.list()                         // compiled names only
```

Event payloads use **`state`**: `missing` | `registered` | `compiled` — same distinction.

---

## Related

- [Registering components](./15-registering-components.md)
- [Lazy JS/CSS (loadResources)](./17-load-resources.md)
- [Instance API](../04-composition/14-instance-api.md) — per-component `mount()` / `unmount()` hooks
