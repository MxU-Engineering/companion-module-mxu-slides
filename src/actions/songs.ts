import type { CompanionActionDefinitions, DropdownChoice } from '@companion-module/base'
import type { ServiceRow } from '../api/types.js'
import { ON_OFF_TOGGLE, resolveToggle, text, type SlidesContext } from '../context.js'
import { currentItemId } from '../feedbacks/service.js'
import type { SlidesState } from '../state.js'

export type SongsActions = {
	song_key: { options: { action: string; key: string } }
	song_arrangement: { options: { name: string; unsaved: string } }
	timeline_row_mute: { options: { row: string; mode: string } }
}

/** The keys MxU Slides names, a half step apart. A minor song's have an m after them. */
export const KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

/** The rows of a song's timeline, by the ids the API uses. */
export const TIMELINE_ROWS: DropdownChoice<string>[] = [
	{ id: 'slide', label: 'Slides' },
	{ id: 'overlays', label: 'Overlays' },
	{ id: 'alerts', label: 'Alerts' },
	{ id: 'videos', label: 'Foreground Videos' },
	{ id: 'stillGraphics', label: 'Still Graphics' },
	{ id: 'loopingVideos', label: 'Background Media' },
	{ id: 'videoInput', label: 'Video Input' },
	{ id: 'audio', label: 'Music' },
	{ id: 'actions', label: 'Actions' },
]

/** The song the service is on, with its key and arrangement. */
export function currentSong(state: SlidesState): (ServiceRow & Required<Pick<ServiceRow, 'presentation'>>) | undefined {
	const id = currentItemId(state)
	const item = state.serviceItems().find((candidate) => candidate.id === id)
	return item?.presentation ? { ...item, presentation: item.presentation } : undefined
}

/** The key a song is shown in: the one picked for it, or the one its chords are written in. */
export function songKey(state: SlidesState): string {
	const song = currentSong(state)?.presentation
	return song?.displayKey ?? song?.musicKey ?? ''
}

/** A key some half steps away, round the octave; a minor key stays minor. */
export function transposed(key: string, steps: number): string | undefined {
	const minor = key.endsWith('m')
	const from = KEYS.indexOf(minor ? key.slice(0, -1) : key)
	if (from < 0) return undefined
	return `${KEYS[(from + steps + KEYS.length) % KEYS.length]}${minor ? 'm' : ''}`
}

export function songsActions(ctx: SlidesContext): CompanionActionDefinitions<SongsActions> {
	const state = ctx.state

	return {
		song_key: {
			name: 'Song: Key',
			description: 'Changes the key the current song shows its chords in. A slide already up keeps its chords.',
			options: [
				{
					id: 'action',
					type: 'dropdown',
					label: 'Do',
					disableAutoExpression: true,
					choices: [
						{ id: 'up', label: 'Up a half step' },
						{ id: 'down', label: 'Down a half step' },
						{ id: 'set', label: 'Set the key' },
						{ id: 'original', label: 'Back to the key it is written in' },
					],
					default: 'up',
				},
				{
					id: 'key',
					type: 'dropdown',
					label: 'Key',
					description: 'A minor song takes the minor key.',
					choices: KEYS.map((key) => ({ id: key, label: key })),
					default: 'C',
					allowCustom: true,
					isVisibleExpression: "$(options:action) == 'set'",
				},
			],
			callback: async ({ options }, { signal }) => {
				await ctx.run('Song: Key', '1.1', signal, async (client) => {
					const id = currentSong(state)?.presentation.id ?? state.show?.liveSlide?.presentationId
					if (!id) throw new Error('no song is up')
					const action = text(options.action)
					const now = songKey(state)
					let key: string | null = null
					if (action === 'set') {
						const chosen = text(options.key).trim()
						key = now.endsWith('m') && !chosen.endsWith('m') ? `${chosen}m` : chosen
					} else if (action !== 'original') {
						key = transposed(now, action === 'down' ? -1 : 1) ?? ''
						if (!key) throw new Error('the song has no key yet, so there is nothing to move up or down')
					}
					await client.put(`/v1/presentations/${encodeURIComponent(id)}/key`, { key })
					ctx.refresh('runOfShow')
				})
			},
		},
		song_arrangement: {
			name: 'Song: Arrangement',
			description: 'Plays another arrangement of the current song, for this service.',
			options: [
				{
					id: 'name',
					type: 'textinput',
					label: 'Arrangement',
					description: 'Its name in MxU Slides. Empty is the default arrangement of the song.',
					default: '',
					useVariables: true,
				},
				{
					id: 'unsaved',
					type: 'dropdown',
					label: 'If its sections were moved and not saved',
					disableAutoExpression: true,
					choices: [
						{ id: 'keep', label: 'Do not switch' },
						{ id: 'save', label: 'Save them, then switch' },
						{ id: 'discard', label: 'Switch without saving' },
					],
					default: 'keep',
				},
			],
			callback: async ({ options }, { signal }) => {
				await ctx.run('Song: Arrangement', '1.1', signal, async (client) => {
					const song = currentSong(state)
					const service = state.runOfShow?.service?.id
					if (!song || !service) throw new Error('no song of the service is up')
					const wanted = text(options.name).trim().toLowerCase()
					let arrangementId: string | null = null
					if (wanted) {
						const document = await client.get<{ arrangements?: { id: string; name: string }[] }>(
							`/v1/documents/presentations/${encodeURIComponent(song.presentation.id)}`,
						)
						const found = document.arrangements?.find((one) => one.name.trim().toLowerCase() === wanted)
						if (!found) throw new Error(`the song has no arrangement called "${text(options.name).trim()}"`)
						if (signal.aborted) return
						arrangementId = found.id
					}
					const unsaved = text(options.unsaved)
					await client.put(
						`/v1/services/${encodeURIComponent(service)}/items/${encodeURIComponent(song.id)}/arrangement`,
						{ arrangementId, ...(unsaved === 'save' || unsaved === 'discard' ? { unsavedChanges: unsaved } : {}) },
					)
					ctx.refresh('runOfShow')
				})
			},
		},
		timeline_row_mute: {
			name: 'Timeline: Mute row',
			description:
				'Mutes one row of the timeline of the song that is open, so nothing on it fires as the song plays. It is saved with the song.',
			options: [
				{
					id: 'row',
					type: 'dropdown',
					label: 'Row',
					choices: TIMELINE_ROWS,
					default: 'slide',
					disableAutoExpression: true,
				},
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
				await ctx.run('Timeline: Mute row', '1.1', signal, async (client) => {
					const muted = state.timecode?.mutedRows
					if (!muted) throw new Error('no song is on the timeline')
					const row = text(options.row)
					await client.put(`/v1/presentations/${encodeURIComponent(muted.presentationId)}/timeline/rows/${row}/muted`, {
						muted: resolveToggle(options.mode, muted.rows.includes(row)),
					})
				})
			},
		},
	}
}
