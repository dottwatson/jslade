/**
 * Unmounts an instance when its root leaves the document.
 *
 * Morph moves nodes with insertBefore in the same turn. This callback runs
 * afterwards, so a node that is back in the tree is still connected and stays
 * mounted. Explicit unmount() marks the instance before it touches the DOM,
 * so the hook does not run twice.
 */

let observer = null

const hasDom = () => typeof document !== 'undefined' && typeof MutationObserver === 'function'

export function watchDetachedInstances() {
    if (observer || !hasDom() || !document.documentElement) return

    observer = new MutationObserver(function (records) {
        for (let i = 0; i < records.length; i++) {
            const removed = records[i].removedNodes
            for (let j = 0; j < removed.length; j++) releaseIfDetached(removed[j])
        }
    })

    observer.observe(document.documentElement, { childList: true, subtree: true })
}

function releaseIfDetached(node) {
    if (node.nodeType !== 1 || node.isConnected) return

    const instances = outermostInstances(node)
    for (let i = 0; i < instances.length; i++) instances[i].unmount()
}

function outermostInstances(root) {
    const found = []
    collect(root, false)
    return found

    function collect(node, inside) {
        const instance = node.component
        const live = instance && !instance._unmounted
        if (live) {
            if (!inside) found.push(instance)
            return
        }
        for (let child = node.firstElementChild; child; child = child.nextElementSibling) {
            collect(child, inside)
        }
    }
}
