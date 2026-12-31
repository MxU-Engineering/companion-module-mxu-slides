import type { CompanionActionDefinitions } from '@companion-module/base'
import type { ServiceRow } from '../api/types.js'
import { itemOptions, number, picked, text, type Choices, type SlidesContext } from '../context.js'
import type { SlidesState } from '../state.js'

export type ItemOptions = { by: string; position: number; name: string; item: string }

export type ServiceActions = {
	service_item_goto: { options: ItemOptions }
	service_end: { options: Record<string, never> }
	service_take_over: { options: Record<string, never> }
	service_item_timing: { options: { action: string } }
	tracks_song: { options: ItemOptions }
}

/** How many items of the service get a button and a variable, by position. */
export const ITEM_SLOTS = 16

/** The item the options of `itemOptions` name in the service that is up. */
export function serviceItem(state: SlidesState, options: Partial<ItemOptions>): ServiceRow | undefined {
	const items = state.serviceItems()
	switch (text(options.by)) {
		case 'name': {
			const wanted = text(options.name).trim().toLowerCase()
			return items.find((item) => item.name.trim().toLowerCase() === wanted)
		}
		case 'item':
			return items.find((item) => item.id === text(options.item))
		default:
			return items[Math.round(number(options.position, 1)) - 1]
	}
}

export function serviceActions(ctx: SlidesContext, choices: Choices): CompanionActionDefinitions<ServiceActions> {
	const chosen = (name: string, options: ItemOptions): ServiceRow | undefined => {
		if (text(options.by) === 'item' && !picked(ctx, name, 'an item', options.item)) return undefined
		const item = serviceItem(ctx.state, options)
		if (!item) ctx.log('warn', `${name}: the service has no such item.`)
		return item
	}

	/** The service time that is live, which Slides wants named so a late press never lands on the next one. */
	const liveTime = (): string => {
		const time = ctx.state.serviceTracking?.serviceTime
		if (!time?.live) throw new Error('no service time is live')
		return time.timeId
	}

	return {
		service_item_goto: {
			name: 'Service: Go to item',
			description: 'Goes to one item of the service: its first slide, or its media.',
			options: itemOptions(choices),
			callback: async ({ options }, { signal }) => {
				await ctx.run('Service: Go to item', '1.1', signal, async (client) => {
					const item = chosen('Service: Go to item', options)
					if (!item) return
					// An older Slides would take the id of the service for its own, so it is sent only to one that reads it.
					const service = ctx.state.show?.rowServiceFires ? ctx.state.runOfShow?.service?.id : undefined
					await client.post('/v1/show/service-item', {
						serviceItemId: item.id,
						...(service ? { serviceId: service } : {}),
					})
				})
			},
		},
		service_end: {
			name: 'Service: End',
			description:
				'Ends the service time that is live in MxU and saves its timing. It ends at once, so its preset asks for a long press.',
			options: [],
			callback: async (_action, { signal }) => {
				await ctx.run('Service: End', '1.1', signal, async (client) =>
					client.post('/v1/service-tracking/end', { timeId: liveTime() }),
				)
			},
		},
		service_take_over: {
			name: 'Service: Take Over timing',
			description: "Tracks the service's timing from this computer, when another computer is doing it.",
			options: [],
			callback: async (_action, { signal }) => {
				await ctx.run('Service: Take Over timing', '1.1', signal, async (client) =>
					client.post('/v1/service-tracking/take-over', { timeId: liveTime() }),
				)
			},
		},
		service_item_timing: {
			name: 'Service: Pause, Resume or Complete the current item',
			description: 'Controls the timing of the current item in MxU, while this computer tracks the service.',
			options: [
				{
					id: 'action',
					type: 'dropdown',
					label: 'Do',
					disableAutoExpression: true,
					choices: [
						{ id: 'toggle', label: 'Pause / Resume' },
						{ id: 'pause', label: 'Pause' },
						{ id: 'resume', label: 'Resume' },
						{ id: 'complete', label: 'Complete' },
						{ id: 'reset', label: 'Reset' },
						{ id: 'catchUpNow', label: 'Catch Up Now' },
					],
					default: 'toggle',
				},
			],
			callback: async ({ options }, { signal }) => {
				const name = 'Service: Pause, Resume or Complete the current item'
				await ctx.run(name, '1.1', signal, async (client) => {
					const row = ctx.state.serviceTracking?.currentRow
					if (!row?.serviceItemId) throw new Error('no item of the service is being timed')
					const chosen = text(options.action)
					const action = chosen === 'toggle' ? (row.state === 'running' ? 'pause' : 'resume') : chosen
					await client.post('/v1/service-tracking/item', { action, serviceItemId: row.serviceItemId })
				})
			},
		},
		tracks_song: {
			name: 'Tracks: Play song next',
			description:
				'Picks a song of the service to follow the section playing: it crossfades in when that ends, or at once with Jump Now. While the tracks are paused, the song opens and waits for Play.',
			options: itemOptions(choices),
			callback: async ({ options }, { signal }) => {
				await ctx.run('Tracks: Play song next', '1.1', signal, async (client) => {
					const timeline = ctx.state.timecode?.timeline
					if (!timeline) throw new Error('no song is on the timeline')
					if (!timeline.songPicks) throw new Error('it needs a newer MxU Slides')
					const item = chosen('Tracks: Play song next', options)
					if (!item) return
					await client.post('/v1/timeline', { action: 'pickSong', serviceItemId: item.id })
				})
			},
		},
	}
}
