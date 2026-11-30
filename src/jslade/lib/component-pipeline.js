import { getComponentMeta } from './component-meta.js'
import { runBefore, runAfter } from './events.js'

/**
 * @param {object} api
 * @param {string} name
 * @param {string} via
 * @param {object} [extra]
 */
export function requestComponentSync(api, name, via, extra) {
    const meta = getComponentMeta(api, name)
    const payload = { name, via, ...meta, ...(extra || {}) }

    const allowed = runBefore('component:request', payload)
    if (allowed === false) {
        runAfter('component:request', { ...payload, found: false, blocked: true })
        return false
    }

    if (api.compiledComponents[name]) {
        runAfter('component:request', { ...payload, found: true })
        return true
    }

    const def = api._sourceComponents[name]
    if (def) {
        const compiled = compileWithEventsSync(api, name, def)
        const found = !!compiled
        runAfter('component:request', { ...payload, found })
        return found
    }

    runAfter('component:request', { ...payload, found: false })
    return false
}

/**
 * @param {object} api
 * @param {string} name
 * @param {object} def
 */
export function compileWithEventsSync(api, name, def) {
    const meta = getComponentMeta(api, name)
    const payload = {
        name,
        origin: def.origin || meta.origin || null,
        sourceFile: def.sourceFile || meta.sourceFile || null,
    }

    const allowed = runBefore('compile', payload)
    if (allowed === false) return null

    const started = typeof performance !== 'undefined' && performance.now ? performance.now() : 0
    api._compileStored(name)
    const compiled = api.compiledComponents[name] || null

    if (compiled) {
        const ended = typeof performance !== 'undefined' && performance.now ? performance.now() : 0
        runAfter('compile', {
            ...payload,
            ms: Math.round((ended - started) * 100) / 100,
        })
    }

    return compiled
}

/** @param {object} payload */
export function emitMountBeforeSync(payload) {
    return runBefore('mount', payload)
}

/** @param {object} payload */
export function emitMountAfterSync(payload) {
    runAfter('mount', payload)
}

/** @param {object} payload */
export function emitUnmountBeforeSync(payload) {
    return runBefore('unmount', payload)
}

/** @param {object} payload */
export function emitUnmountAfterSync(payload) {
    runAfter('unmount', payload)
}
