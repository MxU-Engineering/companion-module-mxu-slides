/** How far back a dial's movements count toward its speed. */
const WINDOW_MS = 300
/** The shortest stretch a speed is measured over, so two movements that arrive together are not a spin. */
const SHORTEST_MS = 150
/** Up to this many clicks a second is fine tuning; from FAST on, a full spin. */
const SLOW = 10
const FAST = 30
/** What one click of a full spin is worth, in steps. */
export const FULL_SPIN = 4

/**
 * One dial, by how fast it is being turned. A slow turn moves one step a click, so a level can be
 * set exactly; a spin moves up to four, so the whole fader is a flick away.
 */
export class Dial {
	#turns: { at: number; clicks: number }[] = []
	#right = true

	/** Notes a movement at `at` (milliseconds) and gives what each of its clicks is worth, in steps. */
	turn(clicks: number, right: boolean, at: number): number {
		// Turning back is a correction: it starts slow again.
		if (right !== this.#right) this.#turns = []
		this.#right = right
		this.#turns = this.#turns.filter((turn) => at - turn.at < WINDOW_MS)
		this.#turns.push({ at, clicks })
		if (this.#turns.length < 3) return 1
		const [first, ...rest] = this.#turns
		const moved = rest.reduce((sum, turn) => sum + turn.clicks, 0)
		const speed = (moved * 1000) / Math.max(SHORTEST_MS, at - first.at)
		const spin = Math.min(1, Math.max(0, (speed - SLOW) / (FAST - SLOW)))
		return Math.round(1 + spin * (FULL_SPIN - 1))
	}
}
