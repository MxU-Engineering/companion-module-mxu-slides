import type { CompanionPresetSection } from '@companion-module/base'
import type { ModuleSchema } from '../main.js'
import type { SlidesState } from '../state.js'
import { DIM, FAMILY, TRACK, TRANSPORT, WHITE } from '../style.js'
import { slug, TRACK_SECTION_SLOTS } from '../variables.js'
import {
	alternatives,
	box,
	expression,
	glyph,
	label,
	layered,
	local,
	localValue,
	pct,
	press,
	set,
	simple,
	tile,
	tileBase,
	when,
	whenSimple,
	type Lit,
	type Preset,
	type Steps,
} from './kit.js'
import { sectionNamed, sectionNow, sectionSlot } from './sections.js'

type Presets = Record<string, Preset>
type Section = CompanionPresetSection<ModuleSchema>

const BAR = { x: 8, y: 52, width: 56, height: 4 }

const control = (action: string): Steps => press({ actionId: 'tracks_control', options: { action } })
const isState = (state: string): Lit => ({ feedbackId: 'tracks_state', options: { state } })

/** Play / Pause with the time left in the song, a progress bar and the section playing. */
function playPause(connection: string): Preset {
	const name = 'Tracks: Play / Pause'
	const steps = press({ actionId: 'timeline', options: { action: 'toggle', seconds: '0' } })
	const playing = { feedbackId: 'timeline_playing' as const, options: {} }
	const up = `${local('remaining')} != ''`
	return alternatives(
		layered(
			name,
			[
				tileBase(),
				glyph('idle', 'play.media.small.dim', expression(`!(${up})`)),
				glyph('paused', 'play.paused.small', expression(up)),
				glyph('pause', 'pause.running.small', false),
				label('remaining', expression(local('remaining')), 4, 37, 64, 14, WHITE, { size: 96 }),
				box('track', BAR.x, BAR.y, BAR.width, BAR.height, TRACK, { radius: 2, name: 'Bar track' }),
				box(
					'bar',
					BAR.x,
					BAR.y,
					expression(`${local('progress')} * ${pct(BAR.width)}`),
					BAR.height,
					FAMILY.audio.bright,
					{ radius: 2, name: 'Bar' },
				),
				label('song', expression(`${local('song')} != '' ? ${local('song')} : 'Tracks'`), 4, 58.5, 64, 11, DIM, {
					size: 86,
					weight: 'normal',
				}),
			],
			steps,
			[when(playing, [set('idle', 'enabled', false), set('paused', 'enabled', false), set('pause', 'enabled', true)])],
			[
				localValue('song', 'tracks_value', { field: 'song' }),
				localValue('remaining', 'tracks_value', { field: 'remaining' }),
				localValue('progress', 'tracks_value', { field: 'progress' }),
			],
		),
		simple(name, `Tracks\\n$(${connection}:tracks_remaining)`, steps, [
			whenSimple(playing, { color: TRANSPORT.running }),
		]),
	)
}

/** A section of the song by position: press to play it next. */
function slotButton(slot: number, connection: string): Preset {
	const at = { by: 'position', position: slot, name: '' }
	return sectionSlot({
		name: `Tracks: Section ${slot}`,
		placeholder: `Section ${slot}`,
		slot,
		value: 'tracks_section_value',
		variable: `${connection}:tracks_section_${slot}_name`,
		steps: press({ actionId: 'tracks_section', options: { ...at, when: 'next' } }),
		lit: { feedbackId: 'tracks_section_is', options: { ...at, state: 'playing' } },
		ringed: { feedbackId: 'tracks_section_is', options: { ...at, state: 'picked' } },
		family: 'audio',
	})
}

export function tracksPresets(state: SlidesState, connection: string): { sections: Section[]; presets: Presets } {
	const presets: Presets = {
		tracks_play_pause: playPause(connection),
		tracks_rewind: tile({
			name: 'Tracks: Rewind',
			family: 'audio',
			icon: 'skip-back',
			label: 'Rewind',
			steps: press({ actionId: 'timeline', options: { action: 'rewind', seconds: '0' } }),
		}),
		tracks_jump_now: tile({
			name: 'Tracks: Jump Now',
			family: 'audio',
			icon: 'arrow-right-to-line',
			label: 'Jump Now',
			steps: control('jumpNow'),
			lit: isState('picked'),
		}),
		tracks_loop: tile({
			name: 'Tracks: Loop section',
			family: 'audio',
			icon: 'repeat',
			label: 'Loop',
			steps: press({ actionId: 'tracks_loop', options: { mode: 'toggle' } }),
			lit: isState('loop'),
		}),
		tracks_fade_out: tile({
			name: 'Tracks: Fade Out',
			family: 'audio',
			icon: 'volume-1',
			label: 'Fade Out',
			steps: control('fadeOut'),
			lit: isState('fading_out'),
		}),
		tracks_fade_in: tile({
			name: 'Tracks: Fade In',
			family: 'audio',
			icon: 'volume-2',
			label: 'Fade In',
			steps: control('fadeIn'),
			lit: isState('fading_in'),
		}),
		tracks_next_song: tile({
			name: 'Tracks: Next Song',
			family: 'audio',
			icon: 'skip-forward',
			label: 'Next Song',
			steps: control('next'),
		}),
		tracks_current_section: sectionNow({
			name: 'Tracks: Current section',
			kind: 'Current',
			steps: press(),
			value: 'tracks_value',
			nameField: 'section',
			part: 'section',
			variable: `${connection}:tracks_section`,
		}),
		tracks_next_section: sectionNow({
			name: 'Tracks: Next section',
			kind: 'Next',
			steps: control('nextSection'),
			value: 'tracks_value',
			nameField: 'next_section',
			part: 'next_section',
			variable: `${connection}:tracks_next_section`,
		}),
	}
	const main = Object.keys(presets)
	const slots = Array.from({ length: TRACK_SECTION_SLOTS }, (_, index) => {
		const id = `tracks_section_${index + 1}`
		presets[id] = slotButton(index + 1, connection)
		return id
	})
	const named = state.groups.map((group) => {
		const id = `tracks_group_${slug(group.name)}`
		const by = { by: 'name', position: 1, name: group.name }
		presets[id] = sectionNamed(
			`Tracks: ${group.name}`,
			group,
			press({ actionId: 'tracks_section', options: { ...by, when: 'next' } }),
			{ feedbackId: 'tracks_section_is', options: { ...by, state: 'playing' } },
			{ feedbackId: 'tracks_section_is', options: { ...by, state: 'picked' } },
		)
		return id
	})

	const definitions: Extract<Section['definitions'][number], object>[] = [
		{
			id: 'tracks_controls',
			type: 'simple',
			name: 'The song',
			description: 'Jump Now lights while a section is picked to play next, and goes to it at once.',
			presets: main,
		},
		{
			id: 'tracks_sections',
			type: 'simple',
			name: 'Sections of the song',
			description:
				'Each button takes the name and color of a section of the song. Press one to play it when the section playing ends: it gets a ring, and fills while it plays.',
			presets: slots,
		},
	]
	if (named.length) {
		definitions.push({
			id: 'tracks_groups',
			type: 'simple',
			name: 'Sections by name',
			description:
				'The same in every song: one button per group in MxU Slides (Settings › Groups). A section that comes back plays the next time it comes up.',
			presets: named,
		})
	}
	return {
		sections: [
			{
				id: 'tracks',
				name: 'Tracks',
				description: 'For songs with tracks. The levels of the tracks are in Audio Mixer.',
				definitions,
			},
		],
		presets,
	}
}
