import type { CompanionPresetSection } from '@companion-module/base'
import { ITEM_SLOTS } from '../actions/service.js'
import { TIMELINE_ROWS } from '../actions/songs.js'
import type { ModuleSchema } from '../main.js'
import { DIM, WHITE } from '../style.js'
import {
	alternatives,
	caption,
	expression,
	hold,
	label,
	layered,
	local,
	localValue,
	press,
	simple,
	tile,
	tileBase,
	type Preset,
} from './kit.js'
import { sectionSlot } from './sections.js'

type Presets = Record<string, Preset>
type Section = CompanionPresetSection<ModuleSchema>

/** An item of the service by position: it takes the name and color the item has in MxU Slides. */
function item(slot: number, connection: string): Preset {
	const at = { by: 'position', position: slot, name: '', item: '' }
	return sectionSlot({
		name: `Service: Item ${slot}`,
		placeholder: `Item ${slot}`,
		slot,
		value: 'service_item_value',
		variable: `${connection}:service_item_${slot}_name`,
		steps: press({ actionId: 'service_item_goto', options: at }),
		lit: { feedbackId: 'service_item_live', options: at },
		family: 'go',
	})
}

/** The key or the arrangement of the current song in big type; the key goes back to the written one on a press. */
function songText(field: 'key' | 'arrangement', connection: string): Preset {
	const key = field === 'key'
	const name = key ? 'Song: Key, press for the original' : 'Song: Arrangement, press for the default'
	const title = key ? 'Key' : 'Arrangement'
	const steps = key
		? press({ actionId: 'song_key', options: { action: 'original', key: 'C' } })
		: press({ actionId: 'song_arrangement', options: { name: '', unsaved: 'keep' } })
	const elements = [
		tileBase(),
		label('value', expression(local('value')), 4, 8, 64, 34, WHITE, { size: key ? 100 : 46, name: title }),
		caption(title, DIM),
	]
	return alternatives(
		layered(name, elements, steps, [], [localValue('value', 'song_value', { field })]),
		simple(name, `$(${connection}:song_${field})\\n${title}`, steps),
	)
}

export function servicePresets(connection: string): { sections: Section[]; presets: Presets } {
	const presets: Presets = {
		service_item_previous: tile({
			name: 'Service: Previous item',
			family: 'go',
			icon: 'chevrons-left',
			label: 'Previous\nItem',
			steps: press({ actionId: 'service_item', options: { direction: 'previous' } }),
		}),
		service_item_next: tile({
			name: 'Service: Next item',
			family: 'go',
			icon: 'chevrons-right',
			label: 'Next\nItem',
			steps: press({ actionId: 'service_item', options: { direction: 'next' } }),
		}),
		service_start: tile({
			name: 'Service: Start',
			family: 'go',
			icon: 'flag',
			label: 'Start\nService',
			steps: press({ actionId: 'service_start', options: {} }),
			lit: { feedbackId: 'service_state', options: { state: 'running' } },
		}),
		service_end: tile({
			name: 'Service: End, hold for a second',
			family: 'go',
			icon: 'flag-off',
			label: 'Hold to\nEnd Service',
			plainLabel: 'Hold to\\nEnd Service',
			steps: hold({ actionId: 'service_end', options: {} }),
		}),
		service_pause: tile({
			name: 'Service: Pause / Resume the current item',
			family: 'conf',
			icon: 'circle-pause',
			label: 'Pause\nItem',
			steps: press({ actionId: 'service_item_timing', options: { action: 'toggle' } }),
			lit: { feedbackId: 'service_item_state', options: { state: 'paused' } },
		}),
		service_complete: tile({
			name: 'Service: Complete the current item',
			family: 'go',
			icon: 'circle-check',
			label: 'Complete\nItem',
			steps: press({ actionId: 'service_item_timing', options: { action: 'complete' } }),
		}),
		service_take_over: tile({
			name: 'Service: Take Over timing',
			family: 'go',
			icon: 'hand',
			label: 'Take Over\nTiming',
			steps: press({ actionId: 'service_take_over', options: {} }),
		}),
	}
	const move = ['service_item_previous', 'service_item_next']
	const timing = Object.keys(presets).filter((id) => !move.includes(id))
	const items = Array.from({ length: ITEM_SLOTS }, (_, index) => {
		const id = `service_item_${index + 1}`
		presets[id] = item(index + 1, connection)
		return id
	})

	const songs: Presets = {
		song_key_down: tile({
			name: 'Song: Key down',
			family: 'go',
			icon: 'arrow-down',
			label: 'Key Down',
			steps: press({ actionId: 'song_key', options: { action: 'down', key: 'C' } }),
		}),
		song_key: songText('key', connection),
		song_key_up: tile({
			name: 'Song: Key up',
			family: 'go',
			icon: 'arrow-up',
			label: 'Key Up',
			steps: press({ actionId: 'song_key', options: { action: 'up', key: 'C' } }),
		}),
		song_arrangement: songText('arrangement', connection),
	}
	const rows = TIMELINE_ROWS.map((row) => {
		const id = `timeline_mute_${row.id}`
		songs[id] = tile({
			name: `Timeline: Mute ${row.label}`,
			family: 'clear',
			icon: 'ban',
			label: `Mute\n${row.label}`,
			steps: press({ actionId: 'timeline_row_mute', options: { row: row.id, mode: 'toggle' } }),
			lit: { feedbackId: 'timeline_row_muted', options: { row: row.id } },
		})
		return id
	})

	return {
		sections: [
			{
				id: 'service',
				name: 'Service',
				description: 'Move through the service, go to an item, and run its timing in MxU.',
				definitions: [
					{ id: 'service_move', type: 'simple', name: 'Next and previous', presets: move },
					{
						id: 'service_timing',
						type: 'simple',
						name: 'Timing',
						description:
							'End asks you to hold the button for a second. Take Over is for when another computer tracks the service.',
						presets: timing,
					},
					{
						id: 'service_items',
						type: 'simple',
						name: 'Items',
						description:
							'Each button takes the name and color of an item of the service, and lights while the service is on it.',
						presets: items,
					},
				],
			},
			{
				id: 'songs',
				name: 'Songs',
				description: 'The key and the arrangement of the current song, and the rows of its timeline.',
				definitions: [
					{
						id: 'songs_current',
						type: 'simple',
						name: 'Key and arrangement',
						description:
							'Key shows the key of the song, and goes back to the original when you press it. Arrangement goes back to the default.',
						presets: ['song_key_down', 'song_key', 'song_key_up', 'song_arrangement'],
					},
					{
						id: 'songs_rows',
						type: 'simple',
						name: 'Mute a timeline row',
						description: 'Nothing on a muted row fires as the song plays. It is saved with the song.',
						presets: rows,
					},
				],
			},
		],
		presets: { ...presets, ...songs },
	}
}
