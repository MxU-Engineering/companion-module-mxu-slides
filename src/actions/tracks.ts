import type { CompanionActionDefinitions } from '@companion-module/base'
import { SlidesError, type Requests } from '../api/client.js'
import type { TimecodeTimeline, TrackSection } from '../api/types.js'
import { number, ON_OFF_TOGGLE, resolveToggle, sectionOptions, text, type SlidesContext } from '../context.js'
import { nextTrackSection, sameSection } from '../sections.js'
import { parseDuration } from '../time.js'

export type TracksActions = {
	timeline: { options: { action: string; seconds: string } }
	tracks_section: { options: { by: string; position: number; name: string; when: string } }
	tracks_control: { options: { action: string } }
	tracks_loop: { options: { mode: string } }
}

/** Presses the section button of a name in Slides, which knows its other names; false on a Slides from before those. */
export async function pressSection(client: Requests, side: 'slides' | 'tracks', name: string): Promise<boolean> {
	try {
		await client.post(`/v1/sections/${side}`, { name })
		return true
	} catch (error) {
		if (error instanceof SlidesError && error.status === 404) return false
		throw error
	}
}

export function tracksActions(ctx: SlidesContext): CompanionActionDefinitions<TracksActions> {
	/** The song on the timeline, when it has tracks. */
	const song = (): TimecodeTimeline & { sections: TrackSection[] } => {
		const timeline = ctx.state.timecode?.timeline
		if (!timeline?.sections?.length) throw new Error('no song with tracks is open')
		return { ...timeline, sections: timeline.sections }
	}

	/** Plays a section when the one playing ends, or right now; paused, the playhead moves there. */
	const playSection = async (client: Requests, section: string, now: boolean, signal: AbortSignal): Promise<void> => {
		const { running, jumpNowSections } = song()
		if (now && running && jumpNowSections) {
			await client.post('/v1/timeline', { action: 'jumpNow', section })
			return
		}
		await client.post('/v1/timeline', { action: 'pick', section })
		if (now && running && !signal.aborted) await client.post('/v1/timeline', { action: 'jumpNow' })
	}

	return {
		timeline: {
			name: 'Timeline: Play, Pause, Rewind, Seek',
			description: "Plays or pauses the song's timeline and its tracks, or moves the playhead.",
			options: [
				{
					id: 'action',
					type: 'dropdown',
					label: 'Do',
					disableAutoExpression: true,
					choices: [
						{ id: 'toggle', label: 'Play / Pause' },
						{ id: 'play', label: 'Play' },
						{ id: 'stop', label: 'Pause' },
						{ id: 'rewind', label: 'Rewind' },
						{ id: 'seek', label: 'Go to a time' },
					],
					default: 'toggle',
				},
				{
					id: 'seconds',
					type: 'textinput',
					label: 'Time',
					description: 'Seconds or a clock: 90, 1:30.',
					default: '0',
					useVariables: true,
					isVisibleExpression: "$(options:action) == 'seek'",
				},
			],
			callback: async ({ options }, { signal }) => {
				await ctx.run('Timeline: Play, Pause, Rewind, Seek', '1.1', signal, async (client) => {
					const action = text(options.action)
					if (action === 'seek') {
						const seconds = parseDuration(text(options.seconds))
						if (seconds === undefined || seconds < 0) throw new Error(`"${text(options.seconds)}" is not a time`)
						await client.post('/v1/timeline', { action, seconds })
						return
					}
					const running = ctx.state.timecode?.timeline?.running === true
					await client.post('/v1/timeline', { action: action === 'toggle' ? (running ? 'stop' : 'play') : action })
				})
			},
		},
		tracks_section: {
			name: 'Tracks: Play section',
			description:
				'Plays a section of the song when the one playing ends, or right now. While the tracks are paused, the playhead moves there.',
			options: [
				...sectionOptions('the song'),
				{
					id: 'when',
					type: 'dropdown',
					label: 'When',
					disableAutoExpression: true,
					choices: [
						{ id: 'next', label: 'When the section playing ends' },
						{ id: 'now', label: 'Right now' },
					],
					default: 'next',
				},
			],
			callback: async ({ options }, { signal }) => {
				await ctx.run('Tracks: Play section', '1.1', signal, async (client) => {
					const { sections, running } = song()
					const now = text(options.when) === 'now'
					const name = text(options.name).trim()
					const byName = text(options.by) === 'name'
					if (byName && name && (await pressSection(client, 'tracks', name))) {
						if (now && running && !signal.aborted) await client.post('/v1/timeline', { action: 'jumpNow' })
						return
					}
					const section = byName
						? sections.find((candidate) => sameSection(candidate.name, name))
						: sections[Math.round(number(options.position, 1)) - 1]
					if (!section) throw new Error('the song has no such section')
					await playSection(client, section.id, now, signal)
				})
			},
		},
		tracks_control: {
			name: 'Tracks: Jump Now, Next Section, Fade Out, Fade In, Next Song',
			description: 'Controls the song whose tracks are open in MxU Slides.',
			options: [
				{
					id: 'action',
					type: 'dropdown',
					label: 'Do',
					disableAutoExpression: true,
					choices: [
						{ id: 'jumpNow', label: 'Jump Now, to the section picked to play next' },
						{ id: 'nextSection', label: 'Next Section now, picked or not' },
						{ id: 'unpick', label: 'Take back the section picked to play next' },
						{ id: 'fadeOut', label: 'Fade Out, then pause' },
						{ id: 'fadeIn', label: 'Fade In from the playhead' },
						{ id: 'cancelFade', label: 'Cancel the fade' },
						{ id: 'next', label: 'Next Song' },
					],
					default: 'jumpNow',
				},
			],
			callback: async ({ options }, { signal }) => {
				await ctx.run('Tracks: Jump Now, Next Section, Fade Out, Fade In, Next Song', '1.1', signal, async (client) => {
					const action = text(options.action)
					if (action === 'nextSection') {
						const section = nextTrackSection(song(), ctx.state.now())
						if (!section) throw new Error('this is the last section of the song')
						await playSection(client, section.id, true, signal)
						return
					}
					if (action !== 'next') song()
					else if (!ctx.state.timecode?.timeline) throw new Error('no song is on the timeline')
					else if (!ctx.state.timecode.timeline.nextSong) throw new Error('Next Song needs a newer MxU Slides')
					await client.post('/v1/timeline', { action })
				})
			},
		},
		tracks_loop: {
			name: 'Tracks: Loop section',
			description: 'Repeats the section playing until it is turned off, or until another section is picked.',
			options: [
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Loop',
					choices: ON_OFF_TOGGLE,
					default: 'toggle',
					disableAutoExpression: true,
				},
			],
			callback: async ({ options }, { signal }) => {
				await ctx.run('Tracks: Loop section', '1.1', signal, async (client) =>
					client.post('/v1/timeline', { action: 'loop', on: resolveToggle(options.mode, song().loop === true) }),
				)
			},
		},
	}
}
