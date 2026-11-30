import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
    Jslade,
    escapeHtml,
    createDirectiveRegistry,
    compileMarkupSource,
    parseDirectiveToken,
    parseForeachExpression,
    readBalancedParentheses,
} from '../../src/jslade/index.js'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

describe('public API exports', () => {
    it('exports Jslade object with core methods', () => {
        assert.equal(typeof Jslade.import, 'function')
        assert.equal(typeof Jslade.start, 'function')
        assert.equal(typeof Jslade.bootstrap, 'function')
        assert.equal(typeof Jslade.render, 'function')
        assert.equal(typeof Jslade.renderTo, 'function')
        assert.equal(Jslade.compile, undefined)
        assert.equal(typeof Jslade.directive, 'function')
        assert.equal(typeof Jslade.wire, 'function')
        assert.equal(typeof Jslade.loadResources, 'function')
        assert.equal(typeof Jslade.before, 'function')
        assert.equal(typeof Jslade.after, 'function')
        assert.equal(typeof Jslade.once, 'function')
        assert.equal(typeof Jslade.off, 'function')
        assert.equal(typeof Jslade.startAsync, 'function')
        assert.equal(typeof Jslade.mountAllAsync, 'function')
        assert.equal(typeof Jslade.renderToAsync, 'function')
        assert.equal(typeof Jslade.hasComponent, 'function')
    })

    it('exports compile helpers', () => {
        assert.equal(typeof escapeHtml, 'function')
        assert.equal(typeof createDirectiveRegistry, 'function')
        assert.equal(typeof compileMarkupSource, 'function')
        assert.equal(typeof parseDirectiveToken, 'function')
        assert.equal(typeof parseForeachExpression, 'function')
        assert.equal(typeof readBalancedParentheses, 'function')
    })
})

describe('stored component definitions', () => {
    it('does not replace a component that is already compiled', () => {
        Jslade.import({
            'unit/lock': {
                script: 'props({ v: "a" })',
                markup: '<i>{{ v }}</i>',
                scopedStyles: '',
                scopeTargets: false,
            },
        })
        assert.equal(Jslade.render('unit/lock', {}), '<i>a</i>')
        const compiled = Jslade.compiledComponents['unit/lock']
        Jslade._sourceComponents['unit/lock'] = {
            script: 'props({ v: "b" })',
            markup: '<b>{{ v }}</b>',
            scopedStyles: '',
            scopeTargets: false,
        }
        Jslade._compileStored('unit/lock')
        assert.equal(Jslade.compiledComponents['unit/lock'], compiled)
        assert.equal(Jslade.render('unit/lock', {}), '<i>a</i>')
    })
})

describe('dist bundle guard symbols', () => {
    const required = [
        'start',
        'bootstrap',
        'mountAll',
        'renderTo',
        'scanDOM',
        'compiledComponents',
        'directive',
        'wire',
        'loadResources',
    ]

    it('jslade.min.js contains required public symbols', () => {
        const min = readFileSync(path.join(packageRoot, 'dist', 'jslade.min.js'), 'utf8')
        for (const symbol of required) {
            assert.ok(min.includes(symbol), `missing symbol "${symbol}" in jslade.min.js`)
        }
    })
})
