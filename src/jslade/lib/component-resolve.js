/**
 * Loads a missing component, then each literal @component('name') it contains,
 * before paint. The listener is asked for one name. Dynamic @component(expr)
 * is not visible here.
 *
 * Returns true, false, or a Promise of those. A Promise is returned only when a
 * component:resolve listener returned one, so a known component stays in this turn.
 * false means this name was refused or is still missing. A missing child does not
 * fail its parent.
 */
import { getComponentMeta, normalizeComponentName } from './component-meta.js'
import { isThenable, runAfter, runBefore } from './events.js'

const inflight = new Map()
const resolving = new Set()

export function literalComponentNames(markup) {
    if (!markup) return []
    const names = []
    const seen = new Set()
    const literalComponent = /@component\(\s*(['"])([^'"]+)\1/g
    let match
    while ((match = literalComponent.exec(markup))) {
        if (match.index > 0 && markup[match.index - 1] === '@') continue
        const name = normalizeComponentName(match[2])
        if (!name || seen.has(name)) continue
        seen.add(name)
        names.push(name)
    }
    return names
}

function markupOf(api, name) {
    const compiled = api.compiledComponents[name]
    if (compiled && compiled.rawSource && typeof compiled.rawSource.markup === 'string') {
        return compiled.rawSource.markup
    }
    const def = api._sourceComponents[name]
    if (def && typeof def.markup === 'string') return def.markup
    return ''
}

function thenCall(value, fn) {
    if (isThenable(value)) return Promise.resolve(value).then(fn)
    return fn(value)
}

export function resolveComponent(api, name, via) {
    const key = normalizeComponentName(name)
    if (!key) return false
    return walk(api, key, via, new Set())
}

function walk(api, name, via, stack) {
    const pending = inflight.get(name)
    if (pending) return pending
    if (stack.has(name) || resolving.has(name)) return true

    resolving.add(name)
    stack.add(name)
    let asyncResult = null
    try {
        const result = step(api, name, via, stack)
        if (!isThenable(result)) return result
        asyncResult = result.finally(() => {
            inflight.delete(name)
            resolving.delete(name)
            stack.delete(name)
        })
        inflight.set(name, asyncResult)
        return asyncResult
    } finally {
        if (!asyncResult) {
            resolving.delete(name)
            stack.delete(name)
        }
    }
}

function step(api, name, via, stack) {
    const meta = getComponentMeta(api, name)
    if (meta.state !== 'missing') return walkChildren(api, name, stack)

    const payload = { name, via, ...meta }
    const allowed = runBefore('component:resolve', payload, { allowAsync: true })
    return thenCall(allowed, (value) => finishMissing(api, name, stack, payload, value))
}

function finishMissing(api, name, stack, payload, allowed) {
    if (allowed === false) {
        const after = runAfter('component:resolve', { ...payload, found: false, blocked: true }, { allowAsync: true })
        return thenCall(after, () => false)
    }

    const found = getComponentMeta(api, name).state !== 'missing'
    const after = runAfter('component:resolve', { ...payload, found, blocked: false }, { allowAsync: true })
    return thenCall(after, () => {
        if (!found) return false
        return thenCall(walkChildren(api, name, stack), () => true)
    })
}

function walkChildren(api, name, stack) {
    const names = literalComponentNames(markupOf(api, name))
    let chain = null
    for (let i = 0; i < names.length; i++) {
        const childName = names[i]
        const runChild = () => walk(api, childName, 'child', stack)
        if (chain) chain = chain.then(() => runChild())
        else {
            const child = runChild()
            if (isThenable(child)) chain = child
        }
    }
    if (chain) return chain.then(() => true)
    return true
}
