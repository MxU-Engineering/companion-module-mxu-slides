import type { CompanionFeedbackDefinitions } from '@companion-module/base'
import {
	BRUSHES,
	DRAW_SETTINGS,
	hexOf,
	NAV_CHOICES,
	NOTES_SIDES,
	PALETTES,
	PLACE_OPTION,
	PRESET_OPTION,
	SLIDE_CHANGE_CHOICES,
	TIMER_AUTO,
	TIMER_NONE,
	TIMER_TIME_OF_DAY,
} from '../actions/draw.js'
import { number, text, type Choices, type SlidesContext } from '../context.js'
import type { SlidesState } from '../state.js'
import { DIM, dimmed, FAMILY, hexColor, inkOn } from '../style.js'

type None = Record<string, never>

export type DrawFeedbacks = {
	draw_enabled: { type: 'boolean'; options: None }
	draw_preset_active: { type: 'boolean'; options: { preset: number } }
	draw_preset_missing: { type: 'boolean'; options: { preset: number } }
	draw_eraser_on: { type: 'boolean'; options: None }
	draw_zoomed: { type: 'boolean'; options: None }
	draw_has_drawing: { type: 'boolean'; options: None }
	draw_color_is: { type: 'boolean'; options: { color: number | string } }
	draw_brush_is: { type: 'boolean'; options: { brush: string } }
	draw_setting_on: { type: 'boolean'; options: { setting: string; nav: string; slideChange: string } }
	draw_all_screens: { type: 'boolean'; options: None }
	draw_notes_open: { type: 'boolean'; options: None }
	draw_keep_on: { type: 'boolean'; options: None }
	draw_tools_shown: { type: 'boolean'; options: None }
	draw_palette_is: { type: 'boolean'; options: { palette: string } }
	draw_palette_color_in_hand: { type: 'boolean'; options: { place: number } }
	draw_notes_side_is: { type: 'boolean'; options: { side: string } }
	draw_timer_is: { type: 'boolean'; options: { timer: string } }
	draw_timer_take_over_is: { type: 'boolean'; options: { timer: string } }
	draw_value: { type: 'value'; options: { field: string } }
	draw_palette_color_value: { type: 'value'; options: { place: number; field: string } }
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

/** A color of the palette that is picked, as `#RRGGBB`; the first is 1. */
export function paletteColor(state: SlidesState, place: number): string | undefined {
	return state.penTools.paletteColors?.[Math.round(place) - 1]?.toUpperCase().slice(0, 7)
}

/** One of Draw's sliders as a button says it: `Off`, `40%`, `17 pt`. Empty until an iPad has reported it. */
export function drawValue(state: SlidesState, field: string): string {
	const value = state.penTools.settings?.[field === 'notes_size' ? 'notesTextSize' : 'streamline']
	if (typeof value !== 'number') return ''
	if (field === 'notes_size') return `${Math.round(value)} pt`
	return value > 0 ? `${Math.round(value)}%` : 'Off'
}

const lit = { bgcolor: FAMILY.draw.bright, color: FAMILY.draw.ink }

/** Draw's state follows the iPad that last changed its pen tools; an empty state is all off. */
export function drawFeedbacks(ctx: SlidesContext, choices: Choices): CompanionFeedbackDefinitions<DrawFeedbacks> {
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
			options: [PRESET_OPTION],
			callback: ({ options }) => drawPresetInHand(state) === Math.round(number(options.preset, 1)),
		},
		draw_preset_missing: {
			type: 'boolean',
			name: 'Draw: Preset is not there',
			description: 'True while the iPad that last changed its tools has fewer presets than this.',
			defaultStyle: { color: dimmed(DIM, 0.5) },
			options: [PRESET_OPTION],
			callback: ({ options }) => {
				const presets = state.penTools.presets
				return presets !== undefined && Math.round(number(options.preset, 1)) > presets.length
			},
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
		draw_keep_on: {
			type: 'boolean',
			name: 'Drawing: Each slide keeps its drawing',
			description: 'True while a drawing comes back with its slide.',
			defaultStyle: lit,
			options: [],
			callback: () => state.ink?.keepWithSlide === true,
		},
		draw_tools_shown: {
			type: 'boolean',
			name: 'Draw: Tools are shown',
			description: 'True while the iPad that last changed its tools shows them.',
			defaultStyle: lit,
			options: [],
			callback: () => state.penTools.toolsVisible === true,
		},
		draw_palette_is: {
			type: 'boolean',
			name: 'Draw: Color palette is',
			description: 'True while the color picker is on this palette.',
			defaultStyle: lit,
			options: [
				{
					id: 'palette',
					type: 'dropdown',
					label: 'Palette',
					choices: PALETTES,
					default: 'essentials',
					disableAutoExpression: true,
				},
			],
			callback: ({ options }) => state.penTools.palette === text(options.palette),
		},
		draw_palette_color_in_hand: {
			type: 'boolean',
			name: 'Draw: Color of the palette is in hand',
			description: 'True while the preset in hand has this color of the palette (never while the eraser is up).',
			defaultStyle: lit,
			options: [PLACE_OPTION],
			callback: ({ options }) => {
				const color = paletteColor(state, number(options.place, 1))
				return (
					color !== undefined && !state.penTools.eraser && state.penTools.color?.toUpperCase().slice(0, 7) === color
				)
			},
		},
		draw_notes_side_is: {
			type: 'boolean',
			name: 'Draw: Message notes side is',
			description: 'True while the message notes are on this side of the slide.',
			defaultStyle: lit,
			options: [
				{
					id: 'side',
					type: 'dropdown',
					label: 'Side',
					choices: NOTES_SIDES,
					default: 'right',
					disableAutoExpression: true,
				},
			],
			callback: ({ options }) => state.penTools.settings?.notesSide === text(options.side),
		},
		draw_timer_is: {
			type: 'boolean',
			name: 'Draw: Timer in the footer is',
			description: "True while this timer is the one picked for the iPad's footer.",
			defaultStyle: lit,
			options: [
				{
					id: 'timer',
					type: 'dropdown',
					label: 'Timer',
					choices: [TIMER_AUTO, TIMER_TIME_OF_DAY, ...choices.known(state.timers)],
					default: TIMER_AUTO.id,
					allowCustom: true,
				},
			],
			callback: ({ options }) => state.penTools.settings?.timerPick === text(options.timer),
		},
		draw_timer_take_over_is: {
			type: 'boolean',
			name: 'Draw: Timer that takes over the footer is',
			description: 'True while this timer is set to take over the footer when it runs.',
			defaultStyle: lit,
			options: [
				{
					id: 'timer',
					type: 'dropdown',
					label: 'Timer',
					choices: [TIMER_NONE, ...choices.known(state.timers)],
					default: TIMER_NONE.id,
					allowCustom: true,
				},
			],
			callback: ({ options }) => state.penTools.settings?.timerTakeOver === text(options.timer),
		},
		draw_value: {
			type: 'value',
			name: 'Draw: a value',
			description: 'Streamline, or the text size of the message notes, as a button says it.',
			options: [
				{
					id: 'field',
					type: 'dropdown',
					label: 'Value',
					disableAutoExpression: true,
					choices: [
						{ id: 'streamline', label: 'Streamline' },
						{ id: 'notes_size', label: 'Message notes text size' },
					],
					default: 'streamline',
				},
			],
			callback: ({ options }) => drawValue(state, text(options.field)),
		},
		draw_palette_color_value: {
			type: 'value',
			name: 'Draw: Color of the palette',
			description: 'A color of the palette that is picked, so a button can wear it.',
			options: [
				PLACE_OPTION,
				{
					id: 'field',
					type: 'dropdown',
					label: 'Value',
					disableAutoExpression: true,
					choices: [
						{ id: 'hex', label: 'The color as #RRGGBB, empty when there is none' },
						{ id: 'color', label: 'The color, for a style' },
						{ id: 'ink', label: 'Letters that read on it' },
					],
					default: 'color',
				},
			],
			callback: ({ options }) => {
				const hex = paletteColor(state, number(options.place, 1))
				if (text(options.field) === 'hex') return hex ?? ''
				const color = hexColor(hex, DIM)
				return text(options.field) === 'ink' ? inkOn(color) : color
			},
		},
	}
}
