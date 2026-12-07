import type { CompanionFeedbackDefinitions } from '@companion-module/base'
import { BRUSHES, DRAW_PRESETS, DRAW_SETTINGS, hexOf, NAV_CHOICES, SLIDE_CHANGE_CHOICES } from '../actions/draw.js'
import { number, text, type SlidesContext } from '../context.js'
import type { SlidesState } from '../state.js'
import { FAMILY } from '../style.js'

type None = Record<string, never>

export type DrawFeedbacks = {
	draw_enabled: { type: 'boolean'; options: None }
	draw_preset_active: { type: 'boolean'; options: { preset: number } }
	draw_eraser_on: { type: 'boolean'; options: None }
	draw_zoomed: { type: 'boolean'; options: None }
	draw_has_drawing: { type: 'boolean'; options: None }
	draw_color_is: { type: 'boolean'; options: { color: number | string } }
	draw_brush_is: { type: 'boolean'; options: { brush: string } }
	draw_setting_on: { type: 'boolean'; options: { setting: string; nav: string; slideChange: string } }
	draw_all_screens: { type: 'boolean'; options: None }
	draw_notes_open: { type: 'boolean'; options: None }
}

/**
 * Whether a Draw setting is on, as the iPad that last changed its tools has it. The two settings
 * with more than two values are on when they are the value asked for (`toggle`: not off, kept).
 */
export function drawSettingOn(state: SlidesState, setting: string, nav = 'toggle', slideChange = 'toggle'): boolean {
	const value = state.penTools.settings?.[setting]
	if (setting === 'nav') return nav === 'toggle' ? value !== undefined && value !== 'off' : value === nav
	if (setting === 'slideChange') return value === (slideChange === 'toggle' ? 'keep' : slideChange)
	return value === true
}

/** The preset in hand (the first is 1), or 0 while the eraser is. */
export function drawPresetInHand(state: SlidesState): number {
	return state.penTools.eraser ? 0 : (state.penTools.preset ?? 0)
}

const lit = { bgcolor: FAMILY.draw.bright, color: FAMILY.draw.ink }

/** Draw's state follows the iPad that last changed its pen tools; an empty state is all off. */
export function drawFeedbacks(ctx: SlidesContext): CompanionFeedbackDefinitions<DrawFeedbacks> {
	const state = ctx.state
	return {
		draw_enabled: {
			type: 'boolean',
			name: 'Drawing is enabled',
			description: 'True while drawing on an iPad goes to the screens.',
			defaultStyle: lit,
			options: [],
			callback: () => state.ink?.enabled === true,
		},
		draw_preset_active: {
			type: 'boolean',
			name: 'Draw: Preset in hand',
			description: 'True while this preset is in hand on the iPad that last changed its tools.',
			defaultStyle: lit,
			options: [
				{
					id: 'preset',
					type: 'number',
					label: 'Preset',
					default: 1,
					min: 1,
					max: DRAW_PRESETS,
					asInteger: true,
				},
			],
			callback: ({ options }) => drawPresetInHand(state) === Math.round(number(options.preset, 1)),
		},
		draw_eraser_on: {
			type: 'boolean',
			name: 'Draw: Eraser in hand',
			description: 'True while the iPad that last changed its tools has the eraser up.',
			defaultStyle: lit,
			options: [],
			callback: () => state.penTools.eraser === true,
		},
		draw_zoomed: {
			type: 'boolean',
			name: 'Draw: Zoomed in',
			description: 'True while the iPad that last changed its tools is zoomed in; Reset Zoom shows the whole slide.',
			defaultStyle: lit,
			options: [],
			callback: () => state.penTools.zoomed === true,
		},
		draw_has_drawing: {
			type: 'boolean',
			name: 'Drawing: The slide has a drawing',
			description: 'True while the slide on screen has a drawing on the screens.',
			defaultStyle: { bgcolor: FAMILY.clear.bright, color: FAMILY.clear.ink },
			options: [],
			callback: () => state.penTools.drawing === true,
		},
		draw_color_is: {
			type: 'boolean',
			name: 'Draw: Color is',
			description: 'True while the preset in hand has this color (never while the eraser is up).',
			defaultStyle: lit,
			options: [{ id: 'color', type: 'colorpicker', label: 'Color', default: 0xff453a, returnType: 'number' }],
			callback: ({ options }) =>
				!state.penTools.eraser && state.penTools.color?.toUpperCase().slice(0, 7) === hexOf(options.color),
		},
		draw_brush_is: {
			type: 'boolean',
			name: 'Draw: Brush is',
			description: 'True while the preset in hand has this brush (never while the eraser is up).',
			defaultStyle: lit,
			options: [
				{
					id: 'brush',
					type: 'dropdown',
					label: 'Brush',
					choices: BRUSHES,
					default: 'pen',
					disableAutoExpression: true,
				},
			],
			callback: ({ options }) => !state.penTools.eraser && state.penTools.brush === text(options.brush),
		},
		draw_setting_on: {
			type: 'boolean',
			name: 'Draw: Setting is on',
			description: 'True while this Draw setting is on, on the iPad that last changed its tools.',
			defaultStyle: lit,
			options: [
				{
					id: 'setting',
					type: 'dropdown',
					label: 'Setting',
					choices: DRAW_SETTINGS,
					default: 'thumbnails',
					disableAutoExpression: true,
				},
				{
					id: 'nav',
					type: 'dropdown',
					label: 'Back and Next buttons',
					choices: [{ id: 'toggle', label: 'On, either side' }, ...NAV_CHOICES.slice(1)],
					default: 'toggle',
					disableAutoExpression: true,
					isVisibleExpression: "$(options:setting) == 'nav'",
				},
				{
					id: 'slideChange',
					type: 'dropdown',
					label: 'The drawing',
					choices: SLIDE_CHANGE_CHOICES.slice(1),
					default: 'keep',
					disableAutoExpression: true,
					isVisibleExpression: "$(options:setting) == 'slideChange'",
				},
			],
			callback: ({ options }) =>
				drawSettingOn(state, text(options.setting), text(options.nav), text(options.slideChange)),
		},
		draw_all_screens: {
			type: 'boolean',
			name: 'Drawing: All Screens, This Slide is on',
			description: 'True while every output with Drawing on shows the slide on screen as designed, with its drawing.',
			defaultStyle: lit,
			options: [],
			callback: () => state.inkLooks?.allScreens === true,
		},
		draw_notes_open: {
			type: 'boolean',
			name: 'Draw: Message notes are open',
			description: 'True while the iPad that last changed its tools shows the message notes beside the slide.',
			defaultStyle: lit,
			options: [],
			callback: () => state.penTools.settings?.notesOpen === true,
		},
	}
}
