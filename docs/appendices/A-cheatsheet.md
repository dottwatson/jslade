# Cheatsheet

One-page reference. Narrative guides live in Parts I–VIII.

---

## Boot

```js
Jslade.import({ 'name': '<noembed …>…</noembed>' })
Jslade.hasComponent('name')       // registered or compiled
Jslade.start()                    // required
Jslade.start({ dev: true, root: el })
const row = await Jslade.renderTo('#slot', 'name', props)
// When to await: see Boot sequence below.
```

When to await: [Boot sequence](../01-mental-model/03-boot-sequence.md#one-shot-html-vs-live-components).

---

## Engine events

```js
Jslade.before('component:resolve', (request) => fetch(url).then(…))  // missing names only
Jslade.before('component:request', ({ name, state }) => { … })       // sync; every use
Jslade.after('mount', ({ instance }) => { … })
Jslade.once('compile', ({ name }) => { … })
Jslade.off('mount', fn)

// before: return false (===) blocks the action
// only component:resolve may return a Promise
```

Events: `component:request`, `component:resolve`, `compile`, `mount`, `unmount`, `resource:load`,
`directive:register`, `wire:send`, `wire:subscribe`, `wire:unsubscribe`.

Details: [Engine events](../05-integration/19-engine-events.md).

---

## `.jsd` shape

```html
<noembed name="namespace/name">
<script>props({ … }); function foo() { … }; mount(() => { … })</script>
<style scoped>…</style>
<template><div style-scoped>…</div></template>
</noembed>
```

---

## Template

| Syntax | Effect |
|--------|--------|
| `{{ expr }}` | Escaped output |
| `{!! expr !!}` | Raw HTML (trusted only) |
| `@if` / `@elseif` / `@else` | Conditionals |
| `@foreach(arr as x)` | Loop + `$loop.*` |
| `@component('name', { key, … })` | Child instance |
| `@click(this.fn())` | Event (49 DOM events available) |

---

## Script

| API | Purpose |
|-----|---------|
| `props({ … })` | Default reactive state |
| `use({ … })` | Bind outer helpers into template |
| `mount` / `updated` / `unmount` | Lifecycle (live instances only). `unmount` also runs when the mount node or an ancestor leaves the document |
| `this.prop` | Shorthand for `this.state.prop` |

Methods: **`function name() { }`** only — not `const name = () => {}`.

---

## Wire

```js
this.wire('channel').send(value)
this.wire('channel').receive(fn)   // replays last send if any
this.wire('channel').get(fallback?)
this.localWire('channel')          // per-instance; children: this.parent.localWire
Jslade.wire('channel')             // from page script
```

---

## Lazy assets

```js
this.loadResources([
    { type: 'style', src: '/a.css' },
    { type: 'script', src: '/a.js', global: 'Lib' },
]).then(function (result) { … })
```

Not `Jslade.import()` — that registers component **source**.

---

## Debug bar (dev only)

```js
import { attachDebug } from './debugger/jslade-debug.js'
attachDebug(Jslade)   // before start(); a second call is ignored
// Ctrl+\ toggle — Jslade.debug.instances(), .messages(), …
```

Full guide: Part VII — [Debug bar](../07-debug-bar/20-why-the-debug-bar.md).

---

## Common fixes

| Symptom | Check |
|---------|--------|
| Empty placeholder | `start()` called? name matches? closing `</jslade>`? |
| Click dead | `@click(this.method())` + `function method()` |
| Wrong row after delete | `key` on `@component` |
| No scoped styles | `style-scoped` on markup root |
| Lib undefined | `loadResources(…).then()`, not sync in `mount()` |
