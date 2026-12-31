import type { CompanionActionDefinitions, DropdownChoice } from '@companion-module/base'
import type { LinkKind } from '../api/types.js'
import { Choices, number, picked, text, type SlidesContext } from '../context.js'
import { parseDuration } from '../time.js'

type DeviceOptions = { device: string; action: string }

export type RoomActions = {
	transition_set: { options: { layer: string; style: string; seconds: string; side: string; direction: string } }
	osc_device: { options: DeviceOptions }
	rosstalk_device: { options: DeviceOptions }
}

export const TRANSITION_LAYERS: DropdownChoice<string>[] = [
	{ id: 'slide', label: 'Slides' },
	{ id: 'media', label: 'Media' },
]

export const LINK_LABEL: Record<LinkKind, string> = { osc: 'OSC', rosstalk: 'RossTalk' }

/** Leaves a part of the transition as it is in MxU Slides. */
const KEEP = 'keep'

export function roomActions(ctx: SlidesContext, choices: Choices): CompanionActionDefinitions<RoomActions> {
	const device = (kind: LinkKind): CompanionActionDefinitions<{ a: { options: DeviceOptions } }>['a'] => {
		const name = `${LINK_LABEL[kind]} device: On, Off, Reconnect`
		const devices = choices.links(kind)
		return {
			name,
			description: `Turns ${kind === 'osc' ? 'an OSC' : 'a RossTalk'} device in MxU Slides on or off, or connects to it again.`,
			options: [
				{
					id: 'device',
					type: 'dropdown',
					label: `${LINK_LABEL[kind]} device`,
					choices: devices,
					default: Choices.first(devices),
					allowCustom: true,
				},
				{
					id: 'action',
					type: 'dropdown',
					label: 'Do',
					disableAutoExpression: true,
					choices: [
						{ id: 'toggle', label: 'On / Off' },
						{ id: 'on', label: 'On' },
						{ id: 'off', label: 'Off' },
						{ id: 'reconnect', label: 'Reconnect' },
					],
					default: 'toggle',
				},
			],
			callback: async ({ options }, { signal }) => {
				const id = picked(ctx, name, `${kind === 'osc' ? 'an OSC' : 'a RossTalk'} device`, options.device)
				if (!id) return
				await ctx.run(name, '1.1', signal, async (client) => {
					const path = `/v1/${kind}/devices/${encodeURIComponent(id)}`
					const action = text(options.action)
					if (action === 'reconnect') {
						await client.post(`${path}/reconnect`)
						return
					}
					const on = ctx.state.links[kind].find((candidate) => candidate.id === id)?.enabled === true
					await client.post(`${path}/enabled`, { enabled: action === 'toggle' ? !on : action === 'on' })
				})
			},
		}
	}

	return {
		transition_set: {
			name: 'Transition: Set',
			description: 'Sets the transition that slides or media use when they have none of their own.',
			options: [
				{
					id: 'layer',
					type: 'dropdown',
					label: 'For',
					choices: TRANSITION_LAYERS,
					default: 'slide',
					disableAutoExpression: true,
				},
				{
					id: 'style',
					type: 'dropdown',
					label: 'Transition',
					choices: [{ id: KEEP, label: 'The one it has' }, ...choices.transitions()],
					default: 'cut',
					allowCustom: true,
				},
				{
					id: 'seconds',
					type: 'textinput',
					label: 'Seconds',
					description: 'From 0 to 30, such as 0.7. Empty keeps the length it has.',
					default: '',
					useVariables: true,
					isVisibleExpression: "$(options:style) != 'cut'",
				},
				{
					id: 'side',
					type: 'dropdown',
					label: 'From',
					description: 'For a transition that comes from a side.',
					disableAutoExpression: true,
					choices: [
						{ id: KEEP, label: 'The side it has' },
						{ id: 'left', label: 'Left' },
						{ id: 'right', label: 'Right' },
						{ id: 'top', label: 'Top' },
						{ id: 'bottom', label: 'Bottom' },
					],
					default: KEEP,
					isVisibleExpression: "$(options:style) != 'cut'",
				},
				{
					id: 'direction',
					type: 'dropdown',
					label: 'Direction',
					description: 'For a transition that goes in or out.',
					disableAutoExpression: true,
					choices: [
						{ id: KEEP, label: 'The one it has' },
						{ id: 'in', label: 'In' },
						{ id: 'out', label: 'Out' },
					],
					default: KEEP,
					isVisibleExpression: "$(options:style) != 'cut'",
				},
			],
			callback: async ({ options }, { signal }) => {
				await ctx.run('Transition: Set', '1.1', signal, async (client) => {
					const transitions = ctx.state.transitions
					if (!transitions) throw new Error('it needs a newer MxU Slides')
					const layer = text(options.layer) === 'media' ? 'media' : 'slide'
					const chosen = text(options.style)
					const style = chosen === KEEP || chosen === '' ? transitions[layer].style : chosen
					const body: Record<string, unknown> = chosen === style ? { style } : {}
					if (style !== 'cut') {
						const length = text(options.seconds).trim()
						if (length) {
							const seconds = parseDuration(length)
							if (seconds === undefined || seconds < 0) throw new Error(`"${length}" is not a number of seconds`)
							body.durationSeconds = Math.min(30, number(seconds))
						}
						// Slides takes a side or a direction only with a style that has one.
						const takes = transitions.styles.find((candidate) => candidate.id === style)?.direction
						const side = text(options.side)
						const direction = text(options.direction)
						if (takes === 'side' && side !== KEEP && side !== '') body.edge = side
						if (takes === 'inOut' && (direction === 'in' || direction === 'out')) body.out = direction === 'out'
					}
					if (!Object.keys(body).length) throw new Error('nothing to change was chosen')
					await client.post(`/v1/transitions/${layer}`, body)
				})
			},
		},
		osc_device: device('osc'),
		rosstalk_device: device('rosstalk'),
	}
}
