# Instance API

## `render()` vs live instances

| | `Jslade.render(name, data)` | `<jslade>` / `Jslade.renderTo()` |
|---|---|---|
| Output | HTML string | Live DOM |
| Reactive updates | No | Yes |
| Lifecycle hooks | No | Yes |
| Use when | Email preview, static HTML fragment | Any interactive UI |

```js
const html = Jslade.render('demo/showcase', { title: 'Preview' })
preview.innerHTML = html

const board = await Jslade.renderTo('#app', 'demo/showcase', { title: 'Live board' })
board.state.title = 'Updated title'
board.unmount()
```

`renderTo()` returns a Promise of the instance. A component that is already
registered is mounted before the call returns. `await` is how you hold the
instance, and how you wait if `component:resolve` has to fetch the name.

**Detached instances:** pass `null` as the container to create an instance before choosing
where to mount it:

```js
const widget = await Jslade.renderTo(null, 'demo/showcase', { title: 'Floating' })
widget.renderTo('#sidebar')
```

`Jslade.renderTo(...)` returns a Promise of a new instance. `instance.renderTo(node)` is a different method: it appends an instance that already exists and returns that instance.

---


## Instance API

After **`renderTo()`** or **`start()`**, the root instance is available on the mount node as
**`element.component`**. Useful methods:

| Method | Purpose |
|---|---|
| `instance.state` | Reactive props/state proxy |
| `instance.find(sel)` | `querySelector` on the instance container |
| `instance.findAll(sel)` | `querySelectorAll` on the container |
| `instance.closest(sel)` | Walk up from the container to match a selector |
| `instance.unmount()` | Destroy the instance and release Wire subscriptions |
| `instance.wire(name)` | Public channel handle (`send` / `receive` / `get` / `clear`) |
| `instance.localWire(name)` | Per-instance channel handle; children use `this.parent.localWire(name)` |
| `instance.loadResources(entries)` | Lazy-load JS/CSS; same cache as `Jslade.loadResources` |
| `instance.remove()` | Same as `unmount()` |
| `instance.renderTo(target)` | Append detached container to a DOM node |
| `instance.parent` / `instance.children` | Parent/child tree from `@component` |

**`unmount()`** also runs when the mount node, or an ancestor, is removed from the document.
Children unmount first, then the hook, then Wire subscriptions and the registry entry.
In that path the hook sees the node already detached. **`remove()`** / **`unmount()`** called
by you run the hook while the node is still connected, and detach it afterwards. A morph
move does not unmount. Inserting the same element again does not create a new instance.

**`Jslade.wire(name)`** is the public-square handle from outside a component — same
`send` / `receive` / `get` / `clear` as `instance.wire(name)`. There is no `Jslade.localWire`.
**`Jslade.loadResources(entries)`** is the same loader as `instance.loadResources`.

**`Jslade.event(nativeEvent, element, callback)`** walks up from `element` to find the nearest
component and invokes `callback` with the instance as `this`. Used internally for event
delegation; available for custom integrations.

---

