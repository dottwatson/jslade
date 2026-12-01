# Templates and Directives tabs

## Templates tab

Lists compiled templates (`Jslade.list()`). Each entry is **collapsed by default** — expand
to read the component source, the `<noembed>` text the engine compiled. Read-only. If that
text was not kept, the panel says the template was not found.

Use this tab to verify **lazy compile** ran and the source matches the `.jsd` file you edited.

---

## Directives tab

All registered directives with color-coded badges:

| Badge | Type | Examples |
|-------|------|----------|
| Blue `built-in` | Engine directives | `@if`, `@foreach`, `@component`, … |
| Green `if` | Conditional custom | `@admin` via `Jslade.if()` |
| Purple `block` | Block custom | `@panel` with `{ block: true }` |
| Orange `inline` | Inline custom | `@badge` |

Built-ins are a fixed list, so they show up even if the bar attaches late. A custom directive appears only when `Jslade.directive()` or `Jslade.if()` runs after the bar is attached. Register it before `start()`, and load the debugger before that registration.

Guide: [Custom directives](../06-extending/19-custom-directives.md).

If a custom directive is missing here, it was registered too late or the name is misspelled
in the template.
