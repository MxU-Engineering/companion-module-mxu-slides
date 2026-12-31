import type { CompanionFeedbackDefinitions } from '@companion-module/base'
import { serviceItem, type ItemOptions } from '../actions/service.js'
import { itemOptions, text, type Choices, type SlidesContext } from '../context.js'
import type { SlidesState } from '../state.js'
import { FAMILY } from '../style.js'
import { SECTION_PARTS, sectionPart } from './show.js'

export type ServiceFeedbacks = {
	service_item_live: { type: 'boolean'; options: ItemOptions }
	service_item_state: { type: 'boolean'; options: { state: string } }
	service_tracked_elsewhere: { type: 'boolean'; options: Record<string, never> }
	service_item_value: { type: 'value'; options: { position: number; field: string } }
}

/** The id of the item that is up: the one the live slide is from, or the one the service stands on. */
export function currentItemId(state: SlidesState): string | undefined {
	return state.show?.liveSlide?.serviceItemId ?? state.show?.position?.currentItemId
}

export function serviceFeedbacks(ctx: SlidesContext, choices: Choices): CompanionFeedbackDefinitions<ServiceFeedbacks> {
	const state = ctx.state
	const [, position] = itemOptions(choices)
	return {
		service_item_live: {
			type: 'boolean',
			name: 'Service item is current',
			description: 'True while the service is on this item.',
			defaultStyle: { bgcolor: FAMILY.go.bright, color: FAMILY.go.ink },
			options: itemOptions(choices),
			callback: ({ options }) => {
				const item = serviceItem(state, options)
				return item !== undefined && item.id === currentItemId(state)
			},
		},
		service_item_state: {
			type: 'boolean',
			name: 'Current item is running, paused or stopped',
			description: 'The timing of the current item in MxU.',
			defaultStyle: { bgcolor: FAMILY.conf.bright, color: FAMILY.conf.ink },
			options: [
				{
					id: 'state',
					type: 'dropdown',
					label: 'State',
					disableAutoExpression: true,
					choices: [
						{ id: 'running', label: 'Running' },
						{ id: 'paused', label: 'Paused' },
						{ id: 'stopped', label: 'Stopped' },
					],
					default: 'paused',
				},
			],
			callback: ({ options }) => state.serviceTracking?.currentRow?.state === text(options.state),
		},
		service_tracked_elsewhere: {
			type: 'boolean',
			name: 'Another computer tracks the service',
			description: "True while another computer drives the service's timing, so Take Over can be pressed.",
			defaultStyle: { bgcolor: FAMILY.conf.bright, color: FAMILY.conf.ink },
			options: [],
			callback: () => state.serviceTracking?.trackedBy?.thisComputer === false,
		},
		service_item_value: {
			type: 'value',
			name: 'Service item: name or color',
			description: 'An item of the service by position, so a button can rename itself with each service.',
			options: [
				{ ...position, isVisibleExpression: undefined },
				{
					id: 'field',
					type: 'dropdown',
					label: 'Value',
					disableAutoExpression: true,
					choices: SECTION_PARTS,
					default: 'name',
				},
			],
			callback: ({ options }) =>
				sectionPart(
					serviceItem(state, { by: 'position', position: options.position }),
					text(options.field),
					FAMILY.go.bright,
				),
		},
	}
}
