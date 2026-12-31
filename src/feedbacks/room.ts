import type { CompanionFeedbackDefinitions } from '@companion-module/base'
import { LINK_LABEL, TRANSITION_LAYERS } from '../actions/room.js'
import type { LinkDevice, LinkKind } from '../api/types.js'
import { Choices, text, type SlidesContext } from '../context.js'
import { FAMILY } from '../style.js'

type DeviceOptions = { device: string; state: string }

export type RoomFeedbacks = {
	transition_is: { type: 'boolean'; options: { layer: string; style: string } }
	osc_device_is: { type: 'boolean'; options: DeviceOptions }
	rosstalk_device_is: { type: 'boolean'; options: DeviceOptions }
}

/** What a button shows for a device: `failed` is one that is on and that Slides cannot reach. */
function deviceIs(device: LinkDevice | undefined, state: string): boolean {
	if (!device?.enabled) return false
	switch (state) {
		case 'connected':
			return device.connection === 'connected'
		case 'failed':
			return device.connection === 'retrying' || device.connection === 'gaveUp'
		default:
			return true
	}
}

export function roomFeedbacks(ctx: SlidesContext, choices: Choices): CompanionFeedbackDefinitions<RoomFeedbacks> {
	const state = ctx.state
	const deviceState = (
		kind: LinkKind,
	): CompanionFeedbackDefinitions<{ a: { type: 'boolean'; options: DeviceOptions } }>['a'] => {
		const devices = choices.links(kind)
		return {
			type: 'boolean',
			name: `${LINK_LABEL[kind]} device is`,
			description: `True while this ${LINK_LABEL[kind]} device is on, connected, or on but cannot be reached.`,
			defaultStyle: { bgcolor: FAMILY.system.bright, color: FAMILY.system.ink },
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
					id: 'state',
					type: 'dropdown',
					label: 'State',
					disableAutoExpression: true,
					choices: [
						{ id: 'on', label: 'On' },
						{ id: 'connected', label: 'Connected' },
						{ id: 'failed', label: 'On, and MxU Slides cannot reach it' },
					],
					default: 'on',
				},
			],
			callback: ({ options }) =>
				deviceIs(
					state.links[kind].find((device) => device.id === text(options.device)),
					text(options.state),
				),
		}
	}
	return {
		transition_is: {
			type: 'boolean',
			name: 'Transition is',
			description: 'True while slides or media use this transition.',
			defaultStyle: { bgcolor: FAMILY.media.bright, color: FAMILY.media.ink },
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
					choices: choices.transitions(),
					default: 'cut',
					allowCustom: true,
				},
			],
			callback: ({ options }) =>
				state.transitions?.[text(options.layer) === 'media' ? 'media' : 'slide'].style === text(options.style),
		},
		osc_device_is: deviceState('osc'),
		rosstalk_device_is: deviceState('rosstalk'),
	}
}
