import type { CompanionActionDefinitions, DropdownChoice } from '@companion-module/base'
import type { Requests } from '../api/client.js'
import type { MixerKind } from '../api/types.js'
import { Choices, number, ON_OFF_TOGGLE, picked, resolveToggle, text, type SlidesContext } from '../context.js'
import { Dial } from '../dial.js'
import { dbToGain, stripDb, type SlidesState } from '../state.js'
import { STRIP_KINDS, stripNoun } from '../strips.js'
import { parseDuration } from '../time.js'

type StripOptions = { strip: string }
type MuteOptions = StripOptions & { mode: string }
type LevelOptions = StripOptions & { db: number }
type NudgeOptions = StripOptions & { step: number; faster: boolean; clicks: number }

export type AudioActions = {
	music_playlist: { options: { playlist: string } }
	music_item: { options: { item: string } }
	music_transport: { options: { action: string; position: string } }
	input_on_air: { options: MuteOptions }
	input_mute: { options: MuteOptions }
	input_level: { options: LevelOptions }
	input_nudge: { options: NudgeOptions }
	mix_mute: { options: MuteOptions }
	mix_level: { options: LevelOptions }
	mix_nudge: { options: NudgeOptions }
	output_mute: { options: MuteOptions }
	output_level: { options: LevelOptions }
	output_nudge: { options: NudgeOptions }
	track_mute: { options: MuteOptions }
	track_level: { options: LevelOptions }
	track_nudge: { options: NudgeOptions }
	app_mute: { options: MuteOptions }
	app_level: { options: LevelOptions }
	app_nudge: { options: NudgeOptions }
	player_mute: { options: MuteOptions }
	player_level: { options: LevelOptions }
	player_nudge: { options: NudgeOptions }
	device_mute: { options: MuteOptions }
	device_level: { options: LevelOptions }
	device_nudge: { options: NudgeOptions }
}

export const ALL_STRIPS = 'all'

/**
 * The kinds whose strips can all be muted at once. The Tracks strip already mutes every track, and
 * music and videos are muted together by theirs.
 */
export const EVERY_KIND: MixerKind[] = ['input', 'mix', 'output', 'device']

/** How long a level this module just asked for stands in for the one MxU Slides last reported. */
const AIM_MS = 500
/**
 * The level each strip was last sent to, per connection. A dial sends its turns faster than
 * MxU Slides answers them, so each turn builds on the level the one before asked for, not on
 * a report that has yet to arrive.
 */
const AIMS = new WeakMap<SlidesState, Map<string, { gain: number; at: number }>>()

function aim(state: SlidesState, kind: MixerKind, id: string, gain: number): void {
	const aims = AIMS.get(state) ?? new Map<string, { gain: number; at: number }>()
	aims.set(`${kind}:${id}`, { gain, at: Date.now() })
	AIMS.set(state, aims)
}

function aimedDb(state: SlidesState, kind: MixerKind, id: string): number | undefined {
	const aimed = AIMS.get(state)?.get(`${kind}:${id}`)
	return aimed && Date.now() - aimed.at < AIM_MS ? stripDb({ gain: aimed.gain }) : undefined
}

/** The dial of each strip, per connection: how fast it is being turned. */
const DIALS = new WeakMap<SlidesState, Map<string, Dial>>()

function dialOf(state: SlidesState, kind: MixerKind, id: string): Dial {
	const dials = DIALS.get(state) ?? new Map<string, Dial>()
	DIALS.set(state, dials)
	const key = `${kind}:${id}`
	const dial = dials.get(key) ?? new Dial()
	dials.set(key, dial)
	return dial
}

/** The rest of the mixer takes commands from Slides API 1.1; inputs always have. */
function needs(kind: MixerKind): string | undefined {
	return kind === 'input' ? undefined : '1.1'
}

export function audioActions(ctx: SlidesContext, choices: Choices): CompanionActionDefinitions<AudioActions> {
	const playlists = choices.library('playlists')
	const items = choices.library('audio')

	const stripOption = (
		kind: MixerKind,
		withAll: boolean,
	): {
		id: 'strip'
		type: 'dropdown'
		label: string
		choices: DropdownChoice<string>[]
		default: string
		allowCustom: true
	} => {
		const strips = choices.strips(kind)
		const list = withAll ? [{ id: ALL_STRIPS, label: `Every ${stripNoun(kind)}` }, ...strips] : strips
		return {
			id: 'strip',
			type: 'dropdown',
			label: STRIP_KINDS[kind].label,
			choices: list,
			default: Choices.first(strips),
			allowCustom: true,
		}
	}

	/** Sends one change to a strip (or every strip of its kind), then reads the mixer back. */
	const change = async (
		name: string,
		kind: MixerKind,
		chosen: unknown,
		body: (id: string) => object | undefined,
		signal: AbortSignal,
	): Promise<void> => {
		const strip = picked(ctx, name, STRIP_KINDS[kind].one, chosen)
		if (!strip) return
		await ctx.run(name, needs(kind), signal, async (client: Requests) => {
			const ids = strip === ALL_STRIPS ? ctx.state.strips(kind).map((candidate) => candidate.id) : [strip]
			if (kind === 'player' && ctx.state.players && !ctx.state.strip(kind, strip))
				throw new Error('that music is not playing, so it is not in the mixer now')
			for (const id of ids) {
				// Stopped part-way through every strip: what was sent stays, the rest is left alone.
				if (signal.aborted) break
				const payload = body(id)
				if (!payload) continue
				if ('gain' in payload && typeof payload.gain === 'number') aim(ctx.state, kind, id, payload.gain)
				await client.post(STRIP_KINDS[kind].path(encodeURIComponent(id)), payload)
				// Take the change at once, so the next turn of a dial builds on it without waiting.
				const strip = ctx.state.strip(kind, id)
				if (strip) {
					Object.assign(strip, payload)
					if ('gain' in payload) delete strip.gainDb
				}
			}
			ctx.changed(['mixer'])
			ctx.refresh('mixer')
		})
	}

	const mute = (kind: MixerKind): CompanionActionDefinitions<{ a: { options: MuteOptions } }>['a'] => ({
		name: `${STRIP_KINDS[kind].label}: Mute`,
		description: `Mutes or unmutes ${STRIP_KINDS[kind].one} in the MxU Slides mixer${EVERY_KIND.includes(kind) ? ', or every one at once' : ''}.`,
		options: [
			stripOption(kind, EVERY_KIND.includes(kind)),
			{
				id: 'mode',
				type: 'dropdown',
				label: 'Mute',
				choices: ON_OFF_TOGGLE,
				default: 'toggle',
				disableAutoExpression: true,
			},
		],
		callback: async ({ options }, { signal }) => {
			const strip = text(options.strip)
			// Toggling every strip unmutes them all when every one is muted, and mutes them all
			// otherwise, so they end up the same.
			const reference =
				strip === ALL_STRIPS ? ctx.state.strips(kind).every((one) => one.muted) : !!ctx.state.strip(kind, strip)?.muted
			const muted = resolveToggle(options.mode, reference)
			await change(`${STRIP_KINDS[kind].label}: Mute`, kind, strip, () => ({ muted }), signal)
		},
	})

	const level = (kind: MixerKind): CompanionActionDefinitions<{ a: { options: LevelOptions } }>['a'] => ({
		name: `${STRIP_KINDS[kind].label}: Set level`,
		description: `Sets the fader of ${STRIP_KINDS[kind].one} in the MxU Slides mixer.`,
		options: [
			stripOption(kind, false),
			{
				id: 'db',
				type: 'number',
				label: 'Level (dB)',
				description: '0 is full level. -60 or lower turns the strip all the way down.',
				default: 0,
				min: -60,
				max: 0,
				step: 0.5,
				range: true,
				clampValues: true,
			},
		],
		callback: async ({ options }, { signal }) => {
			const gain = dbToGain(number(options.db))
			await change(`${STRIP_KINDS[kind].label}: Set level`, kind, options.strip, () => ({ gain }), signal)
		},
	})

	const nudge = (kind: MixerKind): CompanionActionDefinitions<{ a: { options: NudgeOptions } }>['a'] => ({
		name: `${STRIP_KINDS[kind].label}: Nudge level`,
		description: 'Moves the level up or down by a step. Made for dials: put it on rotate left and rotate right.',
		options: [
			stripOption(kind, false),
			{
				id: 'step',
				type: 'number',
				label: 'Step (dB)',
				description: 'A minus turns it down.',
				default: 1,
				min: -12,
				max: 12,
				step: 0.5,
				clampValues: true,
			},
			{
				id: 'faster',
				type: 'checkbox',
				label: 'Bigger steps on a fast spin',
				description: 'A slow turn moves one step a click, and a fast spin up to four.',
				default: true,
			},
			{
				id: 'clicks',
				type: 'number',
				label: 'Clicks turned',
				description:
					'On a dial, the expression abs($(this:delta) ?? 1) counts every click of a quick turn. It needs Companion 5.1; before that, each turn counts as one.',
				default: 1,
				min: 0,
				max: 100,
				asInteger: true,
				clampValues: true,
			},
		],
		callback: async ({ options }, { signal }) => {
			const name = `${STRIP_KINDS[kind].label}: Nudge level`
			const step = number(options.step, 1)
			const clicks = number(options.clicks, 1)
			const worth = dialOf(ctx.state, kind, text(options.strip)).turn(clicks, step > 0, Date.now())
			const moved = step * clicks * (options.faster === false ? 1 : worth)
			await change(
				name,
				kind,
				options.strip,
				(id) => {
					const strip = ctx.state.strip(kind, id)
					if (!strip) throw new Error(`no ${stripNoun(kind)} with that id in MxU Slides`)
					// From all the way down, the first step up lands at the bottom of the fader's range.
					const from = Math.max(-60, aimedDb(ctx.state, kind, id) ?? stripDb(strip))
					return { gain: dbToGain(Math.min(0, from + moved)) }
				},
				signal,
			)
		},
	})

	return {
		music_playlist: {
			name: 'Music: Play playlist',
			description: 'Starts a playlist from the MxU Slides library.',
			options: [
				{
					id: 'playlist',
					type: 'dropdown',
					label: 'Playlist',
					choices: playlists,
					default: Choices.first(playlists),
					allowCustom: true,
				},
			],
			callback: async ({ options }, { signal }) => {
				const playlist = picked(ctx, 'Music: Play playlist', 'a playlist', options.playlist)
				if (!playlist) return
				const id = encodeURIComponent(playlist)
				await ctx.run('Music: Play playlist', undefined, signal, async (client) =>
					client.post(`/v1/audio/playlists/${id}/fire`),
				)
			},
		},
		music_item: {
			name: 'Music: Play item',
			description: 'Plays one audio item from the MxU Slides library.',
			options: [
				{
					id: 'item',
					type: 'dropdown',
					label: 'Audio item',
					choices: items,
					default: Choices.first(items),
					allowCustom: true,
				},
			],
			callback: async ({ options }, { signal }) => {
				const item = picked(ctx, 'Music: Play item', 'an audio item', options.item)
				if (!item) return
				const id = encodeURIComponent(item)
				await ctx.run('Music: Play item', undefined, signal, async (client) =>
					client.post(`/v1/audio/items/${id}/fire`),
				)
			},
		},
		music_transport: {
			name: 'Music: Play / Pause, Next, Previous, Seek, Stop',
			description: 'Controls the music that is playing in MxU Slides.',
			options: [
				{
					id: 'action',
					type: 'dropdown',
					label: 'Do',
					disableAutoExpression: true,
					choices: [
						{ id: 'playPause', label: 'Play / Pause' },
						{ id: 'next', label: 'Next track' },
						{ id: 'previous', label: 'Previous track' },
						{ id: 'seek', label: 'Go to a time' },
						{ id: 'stop', label: 'Stop' },
					],
					default: 'playPause',
				},
				{
					id: 'position',
					type: 'textinput',
					label: 'Time',
					description: 'Seconds or a clock: 90, 1:30.',
					default: '0',
					useVariables: true,
					isVisibleExpression: "$(options:action) == 'seek'",
				},
			],
			callback: async ({ options }, { signal }) => {
				await ctx.run('Music: Play / Pause, Next, Previous, Seek, Stop', undefined, signal, async (client) => {
					const action = text(options.action)
					if (action === 'stop') {
						await client.post('/v1/audio/stop')
						return
					}
					if (action !== 'seek') {
						await client.post('/v1/audio/transport', { action })
						return
					}
					const position = parseDuration(text(options.position))
					if (position === undefined || position < 0) throw new Error(`"${text(options.position)}" is not a time`)
					await client.post('/v1/audio/transport', { action, position })
				})
			},
		},
		input_on_air: {
			name: 'Input: On / Off',
			description: 'The on/off switch of an audio input in the mixer.',
			options: [
				stripOption('input', false),
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Switch',
					choices: ON_OFF_TOGGLE,
					default: 'toggle',
					disableAutoExpression: true,
				},
			],
			callback: async ({ options }, { signal }) => {
				const enabled = resolveToggle(options.mode, !!ctx.state.strip('input', text(options.strip))?.enabled)
				await change('Input: On / Off', 'input', options.strip, () => ({ enabled }), signal)
			},
		},
		input_mute: mute('input'),
		input_level: level('input'),
		input_nudge: nudge('input'),
		mix_mute: mute('mix'),
		mix_level: level('mix'),
		mix_nudge: nudge('mix'),
		output_mute: mute('output'),
		output_level: level('output'),
		output_nudge: nudge('output'),
		track_mute: mute('track'),
		track_level: level('track'),
		track_nudge: nudge('track'),
		app_mute: mute('app'),
		app_level: level('app'),
		app_nudge: nudge('app'),
		player_mute: mute('player'),
		player_level: level('player'),
		player_nudge: nudge('player'),
		device_mute: mute('device'),
		device_level: level('device'),
		device_nudge: nudge('device'),
	}
}
