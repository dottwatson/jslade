import { describe, it, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { before, resetEvents } from '../../src/jslade/lib/events.js'
import { resolveComponent } from '../../src/jslade/lib/component-resolve.js'
import { requestComponentSync } from '../../src/jslade/lib/component-pipeline.js'

function createApi() {
    return {
        compiledComponents: {},
        _sourceComponents: {},
    }
}

function source(markup) {
    return { markup, origin: 'import' }
}

describe('component:resolve', () => {
    beforeEach(() => resetEvents())

    it('does not fire for a name that is already registered, and stays synchronous', () => {
        let calls = 0
        before('component:resolve', () => {
            calls++
        })
        const api = createApi()
        api._sourceComponents['demo/known'] = source('<i></i>')

        const result = resolveComponent(api, 'demo/known', 'renderTo')

        assert.equal(calls, 0)
        assert.equal(result, true)
        assert.equal(result && result.then, undefined)
    })

    it('asks for a missing name, then each literal child, before it settles', () => {
        const api = createApi()
        const seen = []
        before('component:resolve', (payload) => {
            seen.push(payload.name + ':' + payload.via + ':' + payload.state)
            const markup =
                payload.name === 'demo/table'
                    ? '@component("demo/row")'
                    : payload.name === 'demo/row'
                      ? "@component('demo/actions')"
                      : '<i></i>'
            api._sourceComponents[payload.name] = source(markup)
        })

        const result = resolveComponent(api, 'demo/table', 'renderTo')

        assert.equal(result, true)
        assert.deepEqual(seen, [
            'demo/table:renderTo:missing',
            'demo/row:child:missing',
            'demo/actions:child:missing',
        ])
    })

    it('ignores a dynamic name and an escaped @@component', () => {
        const seen = []
        before('component:resolve', (payload) => {
            seen.push(payload.name)
            api._sourceComponents[payload.name] = source('<i></i>')
        })
        const api = createApi()
        api._sourceComponents['demo/board'] = source(
            '@component(name) @@component("demo/skip") @component("demo/chip")'
        )

        assert.equal(resolveComponent(api, 'demo/board', 'placeholder'), true)
        assert.deepEqual(seen, ['demo/chip'])
    })

    it('return false leaves the name missing and does not mount it', () => {
        before('component:resolve', () => false)
        const api = createApi()

        assert.equal(resolveComponent(api, 'demo/no', 'renderTo'), false)
        assert.equal(api._sourceComponents['demo/no'], undefined)
    })

    it('a refused child does not fail the parent', () => {
        before('component:resolve', () => false)
        const api = createApi()
        api._sourceComponents['demo/board'] = source('@component("demo/chip")')

        assert.equal(resolveComponent(api, 'demo/board', 'renderTo'), true)
        assert.equal(api._sourceComponents['demo/chip'], undefined)
    })

    it('waits for a Promise and shares one load per name', async () => {
        const api = createApi()
        let calls = 0
        before('component:resolve', (payload) => {
            calls++
            const markup = payload.name === 'demo/parent' ? '@component("demo/child")' : '<b></b>'
            if (payload.name === 'demo/parent') {
                return Promise.resolve().then(() => {
                    api._sourceComponents[payload.name] = source(markup)
                })
            }
            api._sourceComponents[payload.name] = source(markup)
        })

        const first = resolveComponent(api, 'demo/parent', 'renderTo')
        const second = resolveComponent(api, 'demo/parent', 'renderTo')
        assert.equal(typeof first.then, 'function')
        assert.equal(second, first)
        assert.equal(await first, true)
        assert.equal(calls, 2)
        assert.equal(api._sourceComponents['demo/child'].markup, '<b></b>')
    })

    it('does not follow a cycle', () => {
        const api = createApi()
        api._sourceComponents['demo/loop'] = source('@component("demo/loop")')
        assert.equal(resolveComponent(api, 'demo/loop', 'renderTo'), true)
    })

    it('component:request still refuses a Promise', () => {
        before('component:request', () => Promise.resolve())
        const api = createApi()
        assert.throws(
            () => requestComponentSync(api, 'demo/x', 'render'),
            /component:resolve/
        )
    })
})
