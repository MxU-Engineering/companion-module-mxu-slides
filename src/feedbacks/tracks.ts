import type { CompanionFeedbackDefinitions, DropdownChoice } from '@companion-module/base'
import type { TrackSection } from '../api/types.js'
import { number, sectionOptions, text, type SlidesContext } from '../context.js'
import { nextTrackSection, sameSection, trackSection } from '../sections.js'
import type { SlidesState } from '../state.js'
import { FAMILY } from '../style.js'
import { SECTION_PARTS, sectionPart } from './show.js'
import { clamp01, formatClock, timelinePosition } from '../time.js'

export type TracksFeedbacks = {
	timeline_playing: { type: 'boolean'; options: Record<string, never> }
	tracks_section_is: { type: 'boolean'; options: { by: string; position: number; name: string; state: string } }
	tracks_state: { type: 'boolean'; options: { state: string } }
	tracks_value: { type: 'value'; options: { field: string } }
	tracks_section_value: { type: 'value'; options: { position: number; field: string } }
}

const TRACKS_FIELDS: DropdownChoice<string>[] = [
	{ id: 'song', label: 'Song name' },
	{ id: 'section', label: 'Section playing' },
	{ id: 'section_color', label: 'Section playing: color' },
	{ id: 'section_ink', label: 'Section playing: dark or light text to go on its color' },
	{ id: 'section_remaining', label: 'Time left in the section (-0:12)' },
	{ id: 'next_section', label: 'Section that plays next' },
	{ id: 'next_section_color', label: 'Section that plays next: color' },
	{ id: 'next_section_ink', label: 'Section that plays next: dark or light text to go on its color' },
	{ id: 'position', label: 'Position (0:36)' },
	{ id: 'remaining', label: 'Time left (-3:24)' },
	{ id: 'progress', label: 'How far through, 0 to 1' },
]

export function tracksValue(state: SlidesState, field: string, now: number): string | number {
	const timeline = state.timecode?.timeline
	const section = trackSection(timeline, now)
	const next = nextTrackSection(timeline, now)
	const [, part, detail] = /^(.*section)_(color|ink)$/.exec(field) ?? []
	if (part) return sectionPart(part === 'section' ? section : next, detail)
	if (!timeline) return field === 'progress' ? 0 : ''
	const position = timelinePosition(timeline, now)
	switch (field) {
		case 'section':
			return section?.name ?? ''
		case 'section_remaining':
			return section ? `-${formatClock(Math.max(0, section.end - position))}` : ''
		case 'next_section':
			return next?.name ?? ''
		case 'position':
			return formatClock(position)
		case 'remaining':
			return timeline.length > 0 ? `-${formatClock(Math.max(0, timeline.length - position))}` : ''
		case 'progress':
			return timeline.length > 0 ? Math.round(clamp01(position / timeline.length) * 1000) / 1000 : 0
		default:
			return timeline.name ?? ''
	}
}

export function tracksFeedbacks(ctx: SlidesContext): CompanionFeedbackDefinitions<TracksFeedbacks> {
	const state = ctx.state

	return {
		timeline_playing: {
			type: 'boolean',
			name: 'Timeline is playing',
			description: 'True while the MxU Slides timeline plays.',
			defaultStyle: { bgcolor: FAMILY.media.bright, color: FAMILY.media.ink },
			options: [],
			callback: () => state.timecode?.timeline?.running === true,
		},
		tracks_section_is: {
			type: 'boolean',
			name: 'Tracks: section is',
			description: 'True while this section of the song is playing, plays next, or was picked to play next.',
			defaultStyle: { bgcolor: FAMILY.audio.bright, color: FAMILY.audio.ink },
			options: [
				...sectionOptions('the song'),
				{
					id: 'state',
					type: 'dropdown',
					label: 'Is',
					disableAutoExpression: true,
					choices: [
						{ id: 'playing', label: 'Playing' },
						{ id: 'next', label: 'Next to play' },
						{ id: 'picked', label: 'Picked to play next' },
					],
					default: 'playing',
				},
			],
			callback: ({ options }) => {
				const timeline = state.timecode?.timeline
				const now = state.now()
				const which = text(options.state)
				let section: TrackSection | undefined
				if (which === 'next') section = nextTrackSection(timeline, now)
				else if (which === 'picked') section = timeline?.sections?.find((one) => one.id === timeline.pick)
				else section = trackSection(timeline, now)
				if (!section) return false
				if (text(options.by) === 'name') return sameSection(section.name, text(options.name))
				return timeline?.sections?.[Math.round(number(options.position, 0)) - 1]?.id === section.id
			},
		},
		tracks_state: {
			type: 'boolean',
			name: 'Tracks are',
			description:
				'True while the section loops, a fade runs, a section or a song is picked, or a song with tracks is open.',
			defaultStyle: { bgcolor: FAMILY.audio.bright, color: FAMILY.audio.ink },
			options: [
				{
					id: 'state',
					type: 'dropdown',
					label: 'State',
					disableAutoExpression: true,
					choices: [
						{ id: 'loop', label: 'Looping the section' },
						{ id: 'picked', label: 'Waiting to jump: something is picked to play next' },
						{ id: 'fading_out', label: 'Fading out' },
						{ id: 'fading_in', label: 'Fading in' },
						{ id: 'open', label: 'Open: the song has tracks' },
					],
					default: 'loop',
				},
			],
			callback: ({ options }) => {
				const timeline = state.timecode?.timeline
				switch (text(options.state)) {
					case 'picked':
						return !!(timeline?.pick ?? timeline?.pickSong)
					case 'fading_out':
						return timeline?.fade?.kind === 'out'
					case 'fading_in':
						return timeline?.fade?.kind === 'in'
					case 'open':
						return !!timeline?.sections?.length
					default:
						return timeline?.loop === true
				}
			},
		},
		tracks_value: {
			type: 'value',
			name: 'Tracks: a value',
			description: 'The song, its section, or the time left, counted every second.',
			options: [
				{
					id: 'field',
					type: 'dropdown',
					label: 'Value',
					choices: TRACKS_FIELDS,
					default: 'section',
					disableAutoExpression: true,
				},
			],
			callback: ({ options }) => tracksValue(state, text(options.field), state.now()),
		},
		tracks_section_value: {
			type: 'value',
			name: 'Tracks: name or color of a section',
			description: 'A section of the song by position, so a button can rename itself with each song.',
			options: [
				{
					id: 'position',
					type: 'number',
					label: 'Section number',
					description: 'The first section is 1.',
					default: 1,
					min: 1,
					max: 99,
					asInteger: true,
					clampValues: true,
				},
				{
					id: 'field',
					type: 'dropdown',
					label: 'Value',
					disableAutoExpression: true,
					choices: SECTION_PARTS,
					default: 'name',
				},
			],
			callback: ({ options }) => {
				const section = state.timecode?.timeline?.sections?.[Math.round(number(options.position, 0)) - 1]
				return sectionPart(section, text(options.field))
			},
		},
	}
}
