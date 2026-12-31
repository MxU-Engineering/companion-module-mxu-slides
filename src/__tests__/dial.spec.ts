/* eslint-disable @typescript-eslint/no-floating-promises -- the node:test runner awaits describe() and it() itself */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { Dial, FULL_SPIN } from '../dial.js'

/** What each click was worth over a run of turns, `every` milliseconds apart. */
function spin(dial: Dial, turns: number, every: number, clicks = 1, right = true, from = 1_000_000): number[] {
	return Array.from({ length: turns }, (_, index) => dial.turn(clicks, right, from + index * every))
}

describe('a dial', () => {
	it('moves one step a click while it is turned slowly', () => {
		assert.deepEqual(new Set(spin(new Dial(), 20, 120)), new Set([1]))
		assert.deepEqual(new Set(spin(new Dial(), 20, 400)), new Set([1]))
	})

	it('builds up to four steps a click on a fast spin, and never past it', () => {
		const worth = spin(new Dial(), 20, 25)
		assert.deepEqual(worth.slice(0, 2), [1, 1], 'the first clicks are always fine')
		assert.equal(worth.at(-1), FULL_SPIN)
		assert.deepEqual(
			worth,
			[...worth].sort((a, b) => a - b),
			'it only speeds up while the spin goes on',
		)
		assert.equal(Math.max(...spin(new Dial(), 40, 2)), FULL_SPIN)
	})

	it('has something between fine and full', () => {
		const middle = spin(new Dial(), 12, 50).at(-1) ?? 0
		assert.ok(middle > 1 && middle < FULL_SPIN, `${middle} steps a click at 20 a second`)
	})

	it('counts every click of a turn that carries several', () => {
		assert.equal(spin(new Dial(), 6, 100, 4).at(-1), FULL_SPIN)
		assert.equal(spin(new Dial(), 6, 150, 1).at(-1), 1)
	})

	it('does not take a few turns that arrive together for a spin', () => {
		assert.deepEqual(spin(new Dial(), 3, 1), [1, 1, 1])
	})

	it('starts fine again after a pause, or on turning back', () => {
		const dial = new Dial()
		spin(dial, 20, 25)
		assert.equal(dial.turn(1, true, 1_002_000), 1)
		spin(dial, 20, 25, 1, true, 1_003_000)
		assert.equal(dial.turn(1, false, 1_003_500), 1)
	})
})
