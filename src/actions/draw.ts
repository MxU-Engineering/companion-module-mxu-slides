import type { CompanionActionDefinitions, DropdownChoice, SomeCompanionActionInputField } from '@companion-module/base'
import { Choices, number, ON_OFF_TOGGLE, picked, resolveToggle, text, type SlidesContext } from '../context.js'

type ToolOptions = Record<string, never>
type Mode = { options: { mode: string } }
type Amount = { options: { how: string; amount: number } }

export type DrawActions = {
	draw_enabled: Mode
	draw_clear: { options: ToolOptions }
	draw_delete: { options: ToolOptions }
	draw_undo: { options: ToolOptions }
	draw_reset_zoom: { options: ToolOptions }
	draw_preset: { options: { preset: number } }
	draw_eraser: Mode
	draw_color: { options: { color: number | string } }
	draw_size: { options: { size: number } }
	draw_opacity: { options: { opacity: number } }
	draw_update_preset: {
		options: { preset: number; brush: string; setColor: boolean; color: number | string; size: string; opacity: string }
	}
	draw_setting: { options: { setting: string; mode: string; nav: string; slideChange: string } }
	draw_all_screens: Mode
	draw_notes: Mode
	draw_keep: Mode
	draw_tools: Mode
	draw_brush: { options: { brush: string } }
	draw_palette: { options: { palette: string } }
	draw_palette_color: { options: { place: number } }
	draw_streamline: Amount
	draw_notes_size: Amount
	draw_notes_side: { options: { side: string } }
	draw_timer: { options: { timer: string } }
	draw_timer_take_over: { options: { timer: string } }
}

/** The presets an iPad in Draw can hold. */
export const DRAW_PRESETS = 6

export const BRUSHES: DropdownChoice<string>[] = [
	{ id: 'pen', label: 'Pen' },
	{ id: 'monoline', label: 'Monoline' },
	{ id: 'marker', label: 'Marker' },
	{ id: 'pencil', label: 'Pencil' },
	{ id: 'chalk', label: 'Chalk' },
	{ id: 'brushPen', label: 'Brush Pen' },
	{ id: 'fountainPen', label: 'Fountain Pen' },
	{ id: 'watercolor', label: 'Watercolor' },
	{ id: 'crayon', label: 'Crayon' },
]

/** The Draw settings a button may change, named as the iPad's Draw Settings name them. */
export const DRAW_SETTINGS: DropdownChoice<string>[] = [
	{ id: 'thumbnails', label: 'Thumbnails' },
	{ id: 'labels', label: 'Labels under thumbnails' },
	{ id: 'timer', label: 'Timer' },
	{ id: 'timerOverride', label: 'Another timer takes over while it runs' },
	{ id: 'nav', label: 'Back and Next buttons' },
	{ id: 'stageMessages', label: 'Stage Messages' },
	{ id: 'swipe', label: 'Change slides with a two-finger swipe' },
	{ id: 'tapThumbnail', label: 'Tap a slide in the strip to go to it' },
	{ id: 'nextPresentation', label: 'Allow moving to the next or previous item' },
	{ id: 'slideChange', label: 'When the slide changes' },
	{ id: 'pencilOnly', label: 'Apple Pencil only' },
	{ id: 'resetZoomOnSlideChange', label: 'Reset zoom on slide change' },
	{ id: 'offerAllScreens', label: 'Offer All Screens for one slide' },
	{ id: 'notesPlainScript', label: 'Plain script in the message notes' },
]

/** The palettes of Draw's color picker, in its order. */
export const PALETTES: DropdownChoice<string>[] = [
	{ id: 'custom1', label: 'Custom 1' },
	{ id: 'custom2', label: 'Custom 2' },
	{ id: 'essentials', label: 'Essentials' },
	{ id: 'grayscale', label: 'Grayscale & Neutrals' },
	{ id: 'neon', label: 'Highlighter / Neon' },
	{ id: 'pastel', label: 'Muted / Pastel' },
	{ id: 'professional', label: 'Cool & Professional' },
]

/** The colors a palette holds. */
export const PALETTE_COLORS = 5

/** The text sizes the message notes take, in points. */
export const NOTES_SIZE = { least: 13, most: 28 }

export const NOTES_SIDES: DropdownChoice<string>[] = [
	{ id: 'right', label: 'Right (below, with the iPad upright)' },
	{ id: 'left', label: 'Left (above, with the iPad upright)' },
]

/** What the timer in Draw's footer can be, before the timers of MxU Slides. */
export const TIMER_AUTO = { id: 'auto', label: 'The running timer started last' }
export const TIMER_TIME_OF_DAY = { id: 'timeOfDay', label: 'Time of Day' }
export const TIMER_NONE = { id: 'none', label: "Don't change" }

export const NAV_CHOICES: DropdownChoice<string>[] = [
	{ id: 'toggle', label: 'Off / On the right' },
	{ id: 'right', label: 'On the right' },
	{ id: 'left', label: 'On the left' },
	{ id: 'off', label: 'Off' },
]

export const SLIDE_CHANGE_CHOICES: DropdownChoice<string>[] = [
	{ id: 'toggle', label: 'Keep / Clear' },
	{ id: 'keep', label: 'Keep it with its slide' },
	{ id: 'clear', label: 'Clear it' },
]

export const PLACE_OPTION = {
	id: 'place',
	type: 'number',
	label: 'Color',
	description: 'The first color of the palette is 1.',
	default: 1,
	min: 1,
	max: PALETTE_COLORS,
	asInteger: true,
} as const

export const PRESET_OPTION = {
	id: 'preset',
	type: 'number',
	label: 'Preset',
	description: 'The first preset on the iPad is 1.',
	default: 1,
	min: 1,
	max: DRAW_PRESETS,
	asInteger: true,
} as const

/** A color option as `#RRGGBB`: a Companion color number, or a hex string from an expression. */
export function hexOf(value: unknown): string | undefined {
	if (typeof value === 'number' && Number.isFinite(value)) {
		return `#${(value & 0xffffff).toString(16).padStart(6, '0').toUpperCase()}`
	}
	const match = /^#?([0-9a-f]{6})$/i.exec(text(value).trim())
	return match ? `#${match[1].toUpperCase()}` : undefined
}

type Definition<K extends keyof DrawActions> = Exclude<CompanionActionDefinitions<DrawActions>[K], false | undefined>

/** A percent typed in an option; undefined when left empty, so the value stays as it is. */
function percent(value: unknown): number | undefined {
	if (text(value).trim() === '') return undefined
	return Math.min(100, Math.max(0, number(value)))
}

/**
 * Draw's pen tools, sent through MxU Slides to every iPad drawing on it, which each do what the
 * tap on that iPad would.
 */
export function drawActions(ctx: SlidesContext, choices: Choices): CompanionActionDefinitions<DrawActions> {
	const tool = async (name: string, signal: AbortSignal, body: Record<string, unknown>): Promise<void> =>
		ctx.run(name, undefined, signal, async (client) => client.post('/v1/ink/tools', body))
	const onOff = (label: string, choices = ON_OFF_TOGGLE): SomeCompanionActionInputField<'mode'>[] => [
		{ id: 'mode', type: 'dropdown', label, choices, default: 'toggle', disableAutoExpression: true },
	]
	/** Sets a slider of Draw, or moves it by some: what a dial does. */
	const amount = (unit: string, start: number, by: number): Definition<'draw_streamline'>['options'] => [
		{
			id: 'how',
			type: 'dropdown',
			label: 'Do',
			choices: [
				{ id: 'set', label: 'Set to' },
				{ id: 'by', label: 'Change by' },
			],
			default: 'set',
			disableAutoExpression: true,
		},
		{
			id: 'amount',
			type: 'number',
			label: unit,
			description: `To change it by some, such as ${by} or -${by}.`,
			default: start,
			min: -100,
			max: 100,
			clampValues: true,
		},
	]

	return {
		draw_enabled: {
			name: 'Drawing: Enabled / Disabled',
			description:
				'While drawing is disabled, someone drawing on an iPad does not send it to the screens. What is already drawn stays.',
			options: [
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Drawing',
					choices: ON_OFF_TOGGLE,
					default: 'toggle',
					disableAutoExpression: true,
				},
			],
			callback: async ({ options }, { signal }) => {
				const on = resolveToggle(options.mode, ctx.state.ink?.enabled !== false)
				await ctx.run('Drawing: Enabled / Disabled', undefined, signal, async (client) =>
					client.post(on ? '/v1/ink/enable' : '/v1/ink/disable'),
				)
			},
		},
		draw_clear: {
			name: 'Drawing: Clear',
			description:
				'Takes the drawing off the screens and keeps it with its slide: showing the slide again brings it back.',
			options: [],
			callback: async (_action, { signal }) => {
				await ctx.run('Drawing: Clear', undefined, signal, async (client) =>
					client.post('/v1/show/clear', { function: 'drawing' }),
				)
			},
		},
		draw_delete: {
			name: 'Drawing: Delete',
			description: 'Deletes the drawing of the slide on screen, every line of it. This cannot be undone.',
			options: [],
			callback: async (_action, { signal }) => {
				await ctx.run('Drawing: Delete', undefined, signal, async (client) => client.delete('/v1/ink/drawing'))
			},
		},
		draw_undo: {
			name: 'Draw: Undo',
			description: 'Each iPad in Draw takes back its own last line.',
			options: [],
			callback: async (_action, { signal }) => tool('Draw: Undo', signal, { action: 'undo' }),
		},
		draw_reset_zoom: {
			name: 'Draw: Reset Zoom',
			description: 'Each iPad in Draw shows the whole slide again.',
			options: [],
			callback: async (_action, { signal }) => tool('Draw: Reset Zoom', signal, { action: 'resetZoom' }),
		},
		draw_preset: {
			name: 'Draw: Switch Preset',
			description: 'Each iPad in Draw picks up this preset, as a tap on it would.',
			options: [PRESET_OPTION],
			callback: async ({ options }, { signal }) =>
				tool('Draw: Switch Preset', signal, { action: 'preset', preset: Math.round(number(options.preset, 1)) }),
		},
		draw_eraser: {
			name: 'Draw: Eraser',
			description: 'Picks up the eraser on each iPad in Draw, or puts it down.',
			options: [
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Eraser',
					choices: ON_OFF_TOGGLE,
					default: 'toggle',
					disableAutoExpression: true,
				},
			],
			callback: async ({ options }, { signal }) => {
				const mode = text(options.mode)
				// A toggle is each iPad's own: one may have the eraser up while another does not.
				const body = mode === 'toggle' ? { action: 'eraser' } : { action: 'eraser', on: mode === 'on' }
				await tool('Draw: Eraser', signal, body)
			},
		},
		draw_color: {
			name: 'Draw: Set Color',
			description: 'Sets the color of the preset in hand on each iPad in Draw.',
			options: [{ id: 'color', type: 'colorpicker', label: 'Color', default: 0xff453a, returnType: 'number' }],
			callback: async ({ options }, { signal }) => {
				const color = hexOf(options.color)
				if (!color) {
					ctx.log('warn', 'Draw: Set Color: Pick a color first.')
					return
				}
				await tool('Draw: Set Color', signal, { action: 'color', color })
			},
		},
		draw_size: {
			name: 'Draw: Set Size',
			description:
				"Sets the size on each iPad in Draw, as a place on its Size slider: 0% is the brush's least, 100% its most.",
			options: [{ id: 'size', type: 'number', label: 'Size (%)', default: 50, min: 0, max: 100, range: true, step: 1 }],
			callback: async ({ options }, { signal }) =>
				tool('Draw: Set Size', signal, { action: 'size', size: Math.min(100, Math.max(0, number(options.size, 50))) }),
		},
		draw_opacity: {
			name: 'Draw: Set Opacity',
			description: 'Sets the opacity of the preset in hand on each iPad in Draw (10% is the least).',
			options: [
				{ id: 'opacity', type: 'number', label: 'Opacity (%)', default: 100, min: 10, max: 100, range: true, step: 1 },
			],
			callback: async ({ options }, { signal }) =>
				tool('Draw: Set Opacity', signal, {
					action: 'opacity',
					opacity: Math.min(100, Math.max(10, number(options.opacity, 100))),
				}),
		},
		draw_update_preset: {
			name: 'Draw: Update Preset',
			description: 'Changes one preset on each iPad in Draw. What is left empty stays as it is.',
			options: [
				PRESET_OPTION,
				{
					id: 'brush',
					type: 'dropdown',
					label: 'Brush',
					choices: [{ id: '', label: 'Leave as it is' }, ...BRUSHES],
					default: '',
					disableAutoExpression: true,
				},
				{ id: 'setColor', type: 'checkbox', label: 'Change the color', default: false },
				{
					id: 'color',
					type: 'colorpicker',
					label: 'Color',
					default: 0xff453a,
					returnType: 'number',
					isVisibleExpression: '$(options:setColor)',
				},
				{ id: 'size', type: 'textinput', label: 'Size (%), empty to leave it', default: '' },
				{ id: 'opacity', type: 'textinput', label: 'Opacity (%), empty to leave it', default: '' },
			],
			callback: async ({ options }, { signal }) => {
				const body: Record<string, unknown> = {
					action: 'updatePreset',
					preset: Math.round(number(options.preset, 1)),
				}
				const brush = text(options.brush)
				if (brush) body.brush = brush
				if (options.setColor === true) {
					const color = hexOf(options.color)
					if (color) body.color = color
				}
				const size = percent(options.size)
				if (size !== undefined) body.size = size
				const opacity = percent(options.opacity)
				if (opacity !== undefined) body.opacity = Math.max(10, opacity)
				await tool('Draw: Update Preset', signal, body)
			},
		},
		draw_setting: {
			name: 'Draw: Setting',
			description: "Changes one of Draw's settings on each iPad in Draw.",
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
					id: 'mode',
					type: 'dropdown',
					label: 'Switch',
					choices: ON_OFF_TOGGLE,
					default: 'toggle',
					disableAutoExpression: true,
					isVisibleExpression: "$(options:setting) != 'nav' && $(options:setting) != 'slideChange'",
				},
				{
					id: 'nav',
					type: 'dropdown',
					label: 'Back and Next buttons',
					choices: NAV_CHOICES,
					default: 'toggle',
					disableAutoExpression: true,
					isVisibleExpression: "$(options:setting) == 'nav'",
				},
				{
					id: 'slideChange',
					type: 'dropdown',
					label: 'The drawing',
					choices: SLIDE_CHANGE_CHOICES,
					default: 'toggle',
					disableAutoExpression: true,
					isVisibleExpression: "$(options:setting) == 'slideChange'",
				},
			],
			callback: async ({ options }, { signal }) => {
				const setting = text(options.setting)
				const body: Record<string, unknown> = { action: 'setting', setting }
				const value =
					setting === 'nav' ? text(options.nav) : setting === 'slideChange' ? text(options.slideChange) : undefined
				if (value === undefined) {
					const mode = text(options.mode)
					if (mode !== 'toggle') body.on = mode === 'on'
				} else if (value !== 'toggle') {
					body.value = value
				}
				await tool('Draw: Setting', signal, body)
			},
		},
		draw_all_screens: {
			name: 'Drawing: All Screens, This Slide',
			description:
				'Shows the slide on screen as designed, with its drawing, on every output with Drawing on, until another slide goes live.',
			options: [
				{
					id: 'mode',
					type: 'dropdown',
					label: 'All Screens, This Slide',
					choices: ON_OFF_TOGGLE,
					default: 'toggle',
					disableAutoExpression: true,
				},
			],
			callback: async ({ options }, { signal }) => {
				const on = resolveToggle(options.mode, ctx.state.inkLooks?.allScreens === true)
				await ctx.run('Drawing: All Screens, This Slide', undefined, signal, async (client) =>
					client.post('/v1/ink/all-screens', { on }),
				)
			},
		},
		draw_notes: {
			name: 'Draw: Message Notes',
			description: 'Opens or closes the message notes beside the slide on each iPad in Draw.',
			options: [
				{
					id: 'mode',
					type: 'dropdown',
					label: 'Message notes',
					choices: [
						{ id: 'toggle', label: 'Open / Close' },
						{ id: 'on', label: 'Open' },
						{ id: 'off', label: 'Close' },
					],
					default: 'toggle',
					disableAutoExpression: true,
				},
			],
			callback: async ({ options }, { signal }) => {
				const mode = text(options.mode)
				// A toggle is each iPad's own, as its notes button is.
				const body: Record<string, unknown> = { action: 'setting', setting: 'notesOpen' }
				if (mode !== 'toggle') body.on = mode === 'on'
				await tool('Draw: Message Notes', signal, body)
			},
		},
		draw_keep: {
			name: 'Drawing: Each Slide Keeps Its Drawing',
			description:
				'On: a drawing comes back with its slide. Off: a drawing is gone once another slide goes live. A setting of MxU Slides, for every iPad.',
			options: onOff('Each slide keeps its drawing'),
			callback: async ({ options }, { signal }) => {
				const keepWithSlide = resolveToggle(options.mode, ctx.state.ink?.keepWithSlide !== false)
				await ctx.run('Drawing: Each Slide Keeps Its Drawing', undefined, signal, async (client) =>
					client.put('/v1/ink/settings', { keepWithSlide }),
				)
			},
		},
		draw_tools: {
			name: 'Draw: Show / Hide Tools',
			description: 'Shows or hides the drawing tools on each iPad in Draw, so only the slide is left.',
			options: onOff('Tools', [
				{ id: 'toggle', label: 'Show / Hide' },
				{ id: 'on', label: 'Show' },
				{ id: 'off', label: 'Hide' },
			]),
			callback: async ({ options }, { signal }) => {
				const mode = text(options.mode)
				await tool('Draw: Show / Hide Tools', signal, {
					action: 'tools',
					...(mode === 'toggle' ? {} : { on: mode === 'on' }),
				})
			},
		},
		draw_brush: {
			name: 'Draw: Set Brush',
			description: 'Gives the preset in hand another brush on each iPad in Draw.',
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
			callback: async ({ options }, { signal }) =>
				tool('Draw: Set Brush', signal, { action: 'brush', brush: text(options.brush) }),
		},
		draw_palette: {
			name: 'Draw: Color Palette',
			description: 'Picks the palette of the color picker on each iPad in Draw. The color in hand stays.',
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
			callback: async ({ options }, { signal }) =>
				tool('Draw: Color Palette', signal, { action: 'palette', palette: text(options.palette) }),
		},
		draw_palette_color: {
			name: 'Draw: Color from the Palette',
			description: 'Gives the preset in hand a color of the palette that is picked, by its place.',
			options: [PLACE_OPTION],
			callback: async ({ options }, { signal }) =>
				tool('Draw: Color from the Palette', signal, {
					action: 'paletteColor',
					place: Math.min(PALETTE_COLORS, Math.max(1, Math.round(number(options.place, 1)))),
				}),
		},
		draw_streamline: {
			name: 'Draw: Streamline',
			description: 'How much the line eases behind the pen on each iPad in Draw, for a steadier hand. 0% is off.',
			options: amount('Percent', 50, 5),
			callback: async ({ options }, { signal }) => {
				const value = number(options.amount)
				await tool('Draw: Streamline', signal, {
					action: 'setting',
					setting: 'streamline',
					...(text(options.how) === 'by' ? { by: value } : { amount: Math.min(100, Math.max(0, value)) }),
				})
			},
		},
		draw_notes_size: {
			name: 'Draw: Message Notes Text Size',
			description: `The size of the message notes on each iPad in Draw, from ${NOTES_SIZE.least} to ${NOTES_SIZE.most} points.`,
			options: amount('Points', 17, 1),
			callback: async ({ options }, { signal }) => {
				const value = number(options.amount)
				await tool('Draw: Message Notes Text Size', signal, {
					action: 'setting',
					setting: 'notesTextSize',
					...(text(options.how) === 'by'
						? { by: value }
						: { amount: Math.min(NOTES_SIZE.most, Math.max(NOTES_SIZE.least, value)) }),
				})
			},
		},
		draw_notes_side: {
			name: 'Draw: Message Notes Side',
			description: 'Which side of the slide the message notes are on, on each iPad in Draw.',
			options: [
				{
					id: 'side',
					type: 'dropdown',
					label: 'Side',
					choices: [{ id: 'toggle', label: 'The other side' }, ...NOTES_SIDES],
					default: 'toggle',
					disableAutoExpression: true,
				},
			],
			callback: async ({ options }, { signal }) => {
				const side = text(options.side)
				await tool('Draw: Message Notes Side', signal, {
					action: 'setting',
					setting: 'notesSide',
					...(side === 'toggle' ? {} : { value: side }),
				})
			},
		},
		draw_timer: {
			name: 'Draw: Timer in the footer',
			description: 'Picks the timer in the footer of each iPad in Draw.',
			options: [
				{
					id: 'timer',
					type: 'dropdown',
					label: 'Timer',
					choices: [TIMER_AUTO, TIMER_TIME_OF_DAY, ...choices.known(ctx.state.timers)],
					default: TIMER_AUTO.id,
					allowCustom: true,
				},
			],
			callback: async ({ options }, { signal }) => {
				const value = picked(ctx, 'Draw: Timer in the footer', 'a timer', options.timer)
				if (value) await tool('Draw: Timer in the footer', signal, { action: 'setting', setting: 'timerPick', value })
			},
		},
		draw_timer_take_over: {
			name: 'Draw: Timer that takes over the footer',
			description: 'While this timer runs, the footer of each iPad in Draw shows it in place of the one picked.',
			options: [
				{
					id: 'timer',
					type: 'dropdown',
					label: 'While another timer runs, show',
					choices: [TIMER_NONE, ...choices.known(ctx.state.timers)],
					default: TIMER_NONE.id,
					allowCustom: true,
				},
			],
			callback: async ({ options }, { signal }) => {
				const value = picked(ctx, 'Draw: Timer that takes over the footer', 'a timer', options.timer)
				if (!value) return
				await tool('Draw: Timer that takes over the footer', signal, {
					action: 'setting',
					setting: 'timerTakeOver',
					value,
				})
			},
		},
	}
}
