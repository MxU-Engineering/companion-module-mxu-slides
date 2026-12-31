import type { CompanionFeedbackDefinitions } from '@companion-module/base'
import { currentSong, KEYS, songKey, TIMELINE_ROWS } from '../actions/songs.js'
import { text, type SlidesContext } from '../context.js'
import type { SlidesState } from '../state.js'
import { FAMILY } from '../style.js'

export type SongsFeedbacks = {
	song_key_is: { type: 'boolean'; options: { key: string } }
	song_arrangement_is: { type: 'boolean'; options: { name: string } }
	timeline_row_muted: { type: 'boolean'; options: { row: string } }
	song_value: { type: 'value'; options: { field: string } }
}

export function songValue(state: SlidesState, field: string): string {
	const song = currentSong(state)?.presentation
	if (!song) return ''
	switch (field) {
		case 'written_key':
			return song.musicKey ?? ''
		case 'arrangement':
			return song.arrangementName ?? 'Default'
		default:
			return songKey(state)
	}
}

export function songsFeedbacks(ctx: SlidesContext): CompanionFeedbackDefinitions<SongsFeedbacks> {
	const state = ctx.state
	return {
		song_key_is: {
			type: 'boolean',
			name: 'Song key is',
			description: 'True while the current song shows its chords in this key, major or minor.',
			defaultStyle: { bgcolor: FAMILY.audio.bright, color: FAMILY.audio.ink },
			options: [
				{
					id: 'key',
					type: 'dropdown',
					label: 'Key',
					choices: KEYS.map((key) => ({ id: key, label: key })),
					default: 'C',
					allowCustom: true,
				},
			],
			callback: ({ options }) => {
				const key = songKey(state)
				const wanted = text(options.key).trim()
				return key !== '' && (key === wanted || key === `${wanted}m`)
			},
		},
		song_arrangement_is: {
			type: 'boolean',
			name: 'Song arrangement is',
			description: 'True while the current song plays this arrangement; empty is its default one.',
			defaultStyle: { bgcolor: FAMILY.audio.bright, color: FAMILY.audio.ink },
			options: [{ id: 'name', type: 'textinput', label: 'Arrangement', default: '', useVariables: true }],
			callback: ({ options }) => {
				const song = currentSong(state)?.presentation
				if (!song) return false
				const wanted = text(options.name).trim().toLowerCase()
				return wanted ? (song.arrangementName ?? '').trim().toLowerCase() === wanted : !song.arrangementId
			},
		},
		timeline_row_muted: {
			type: 'boolean',
			name: 'Timeline row is muted',
			description: 'True while this row of the timeline is muted for the song that is open.',
			defaultStyle: { bgcolor: FAMILY.clear.bright, color: FAMILY.clear.ink },
			options: [
				{
					id: 'row',
					type: 'dropdown',
					label: 'Row',
					choices: TIMELINE_ROWS,
					default: 'slide',
					disableAutoExpression: true,
				},
			],
			callback: ({ options }) => state.timecode?.mutedRows?.rows.includes(text(options.row)) === true,
		},
		song_value: {
			type: 'value',
			name: 'Song: a value',
			description: 'The key or the arrangement of the current song.',
			options: [
				{
					id: 'field',
					type: 'dropdown',
					label: 'Value',
					disableAutoExpression: true,
					choices: [
						{ id: 'key', label: 'Key it is shown in' },
						{ id: 'written_key', label: 'Key it is written in' },
						{ id: 'arrangement', label: 'Arrangement' },
					],
					default: 'key',
				},
			],
			callback: ({ options }) => songValue(state, text(options.field)),
		},
	}
}
