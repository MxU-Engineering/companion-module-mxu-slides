import type { CompanionPresetSection } from '@companion-module/base'
import { DRAW_PRESETS, PALETTE_COLORS, PALETTES } from '../actions/draw.js'
import type { ModuleSchema } from '../main.js'
import type { SlidesState } from '../state.js'
import { DIM, FAMILY, WHITE } from '../style.js'
import {
	alternatives,
	box,
	caption,
	expression,
	glyph,
	label,
	layered,
	local,
	localValue,
	press,
	set,
	simple,
	tile,
	tileBase,
	when,
	whenSimple,
	type Expression,
	type Preset,
	type Steps,
} from './kit.js'

type Presets = Record<string, Preset>
type Section = CompanionPresetSection<ModuleSchema>

/** Clear Drawing is quiet like the other clear buttons: dim, and ringed while the slide has a drawing. */
function clearDrawing(): Preset {
	const red = FAMILY.clear.bright
	const steps = press({ actionId: 'draw_clear', options: {} })
	const lit = { feedbackId: 'draw_has_drawing' as const, options: {} }
	return alternatives(
		layered(
			'Drawing: Clear',
			[
				tileBase(),
				glyph('glyph', 'pencil.clear.x.dim'),
				glyph('glyphLit', 'pencil.clear.x', false),
				caption('Clear\nDrawing', DIM),
			],
			steps,
			[
				when(lit, [
					set('tile', 'borderColor', red),
					set('tile', 'borderWidth', 3.47),
					set('glyph', 'enabled', false),
					set('glyphLit', 'enabled', true),
					set('caption', 'color', WHITE),
				]),
			],
		),
		simple('Drawing: Clear', 'Clear\\nDrawing', steps, [whenSimple(lit, { color: red })], { color: DIM }),
	)
}

/** What a dial adds for each click it moved, in one direction. */
function clicks(step: number): Expression {
	return expression(`${step} * abs($(this:delta) ?? 1)`)
}

interface SliderSpec {
	name: string
	title: string
	field: 'streamline' | 'notes_size'
	/** The variable with the value, for the simple variant. */
	variable: string
	steps: Steps
}

/** One of Draw's sliders: its value in big type, for a dial or a key. */
function slider(spec: SliderSpec): Preset {
	const value = local('value')
	const elements = [
		tileBase(),
		label('value', expression(`${value} != '' ? ${value} : '–'`), 4, 8, 64, 34, WHITE, { size: 80, name: 'Value' }),
		caption(spec.title, DIM),
	]
	return alternatives(
		layered(spec.name, elements, spec.steps, [], [localValue('value', 'draw_value', { field: spec.field })]),
		simple(spec.name, `$(${spec.variable})\\n${spec.title}`, spec.steps),
	)
}

/** A color of the palette that is picked: the key wears it, with a ring while it is the one in hand. */
function swatch(place: number, connection: string): Preset {
	const name = `Draw: Color ${place} of the palette`
	const steps = press({ actionId: 'draw_palette_color', options: { place } })
	const lit = { feedbackId: 'draw_palette_color_in_hand' as const, options: { place } }
	const known = `${local('hex')} != ''`
	const elements = [
		tileBase(),
		box('swatch', 14, 9, 44, 34, expression(local('color')), {
			radius: 6,
			border: 0.5,
			borderColor: DIM,
			enabled: expression(known),
			name: 'Color',
		}),
		caption(`Color ${place}`, WHITE),
	]
	return alternatives(
		layered(
			name,
			elements,
			steps,
			[when(lit, [set('tile', 'borderColor', WHITE), set('tile', 'borderWidth', 3.47)])],
			[
				localValue('hex', 'draw_palette_color_value', { place, field: 'hex' }),
				localValue('color', 'draw_palette_color_value', { place, field: 'color' }),
			],
		),
		simple(name, `Color ${place}\\n$(${connection}:draw_palette_color_${place})`, steps, [
			whenSimple(lit, { bgcolor: FAMILY.draw.bright, color: FAMILY.draw.ink }),
		]),
	)
}

/** The ids `make` gives for 1 up to `count`. */
function numbered(count: number, make: (place: number) => string): string[] {
	return Array.from({ length: count }, (_, index) => make(index + 1))
}

/** Draw's buttons: each one acts on every iPad in Draw, and lights as the last one to change has it. */
export function drawPresets(state: SlidesState, connection: string): { sections: Section[]; presets: Presets } {
	const presets: Presets = {
		draw_enabled: tile({
			name: 'Drawing: Enabled / Disabled',
			family: 'draw',
			icon: 'pencil',
			label: 'Drawing',
			steps: press({ actionId: 'draw_enabled', options: { mode: 'toggle' } }),
			lit: { feedbackId: 'draw_enabled', options: {} },
		}),
		draw_clear: clearDrawing(),
		draw_delete: tile({
			name: 'Drawing: Delete',
			family: 'draw',
			icon: 'trash-2',
			label: 'Delete\nDrawing',
			plainLabel: 'Delete\\nDrawing',
			steps: press({ actionId: 'draw_delete', options: {} }),
		}),
		draw_undo: tile({
			name: 'Draw: Undo',
			family: 'draw',
			icon: 'undo-2',
			label: 'Undo',
			steps: press({ actionId: 'draw_undo', options: {} }),
		}),
		draw_reset_zoom: tile({
			name: 'Draw: Reset Zoom',
			family: 'draw',
			icon: 'zoom-out',
			label: 'Reset Zoom',
			steps: press({ actionId: 'draw_reset_zoom', options: {} }),
			lit: { feedbackId: 'draw_zoomed', options: {} },
		}),
		draw_eraser: tile({
			name: 'Draw: Eraser',
			family: 'draw',
			icon: 'eraser',
			label: 'Eraser',
			steps: press({ actionId: 'draw_eraser', options: { mode: 'toggle' } }),
			lit: { feedbackId: 'draw_eraser_on', options: {} },
		}),
		draw_notes: tile({
			name: 'Draw: Message Notes',
			family: 'draw',
			icon: 'text-align-start',
			label: 'Message\nNotes',
			plainLabel: 'Message\\nNotes',
			steps: press({ actionId: 'draw_notes', options: { mode: 'toggle' } }),
			lit: { feedbackId: 'draw_notes_open', options: {} },
		}),
		draw_all_screens: tile({
			name: 'Drawing: All Screens, This Slide',
			family: 'draw',
			icon: 'monitor',
			label: 'All Screens',
			steps: press({ actionId: 'draw_all_screens', options: { mode: 'toggle' } }),
			lit: { feedbackId: 'draw_all_screens', options: {} },
		}),
	}
	const main = Object.keys(presets)
	presets.draw_keep = tile({
		name: 'Drawing: Each Slide Keeps Its Drawing',
		family: 'draw',
		icon: 'pin',
		label: 'Slides Keep\nDrawings',
		plainLabel: 'Slides Keep\\nDrawings',
		steps: press({ actionId: 'draw_keep', options: { mode: 'toggle' } }),
		lit: { feedbackId: 'draw_keep_on', options: {} },
	})
	presets.draw_tools = tile({
		name: 'Draw: Show / Hide Tools',
		family: 'draw',
		icon: 'eye',
		label: 'Tools',
		steps: press({ actionId: 'draw_tools', options: { mode: 'toggle' } }),
		lit: { feedbackId: 'draw_tools_shown', options: {} },
	})
	presets.draw_streamline = slider({
		name: 'Draw: Streamline, turn a dial or press for off',
		title: 'Streamline',
		field: 'streamline',
		variable: `${connection}:draw_streamline`,
		steps: [
			{
				down: [{ actionId: 'draw_streamline', options: { how: 'set', amount: 0 } }],
				up: [],
				rotate_left: [{ actionId: 'draw_streamline', options: { how: 'by', amount: clicks(-5) } }],
				rotate_right: [{ actionId: 'draw_streamline', options: { how: 'by', amount: clicks(5) } }],
			},
		],
	})
	presets.draw_streamline_down = tile({
		name: 'Draw: Streamline, 10% less',
		family: 'draw',
		icon: 'minus',
		label: 'Streamline',
		steps: press({ actionId: 'draw_streamline', options: { how: 'by', amount: -10 } }),
	})
	presets.draw_streamline_up = tile({
		name: 'Draw: Streamline, 10% more',
		family: 'draw',
		icon: 'plus',
		label: 'Streamline',
		steps: press({ actionId: 'draw_streamline', options: { how: 'by', amount: 10 } }),
	})
	const more = ['draw_keep', 'draw_tools', 'draw_streamline', 'draw_streamline_down', 'draw_streamline_up']

	const presetIds = numbered(DRAW_PRESETS, (preset) => {
		const id = `draw_preset_${preset}`
		presets[id] = tile({
			name: `Draw: Preset ${preset}`,
			family: 'draw',
			icon: 'brush',
			label: `Preset ${preset}`,
			steps: press({ actionId: 'draw_preset', options: { preset } }),
			lit: { feedbackId: 'draw_preset_active', options: { preset } },
			missing: { feedbackId: 'draw_preset_missing', options: { preset } },
		})
		return id
	})

	const colorIds = numbered(PALETTE_COLORS, (place) => {
		const id = `draw_palette_color_${place}`
		presets[id] = swatch(place, connection)
		return id
	})
	const paletteIds = PALETTES.map((palette) => {
		const id = `draw_palette_${palette.id}`
		presets[id] = tile({
			name: `Draw: Palette ${palette.label}`,
			family: 'draw',
			icon: 'palette',
			label: palette.label,
			steps: press({ actionId: 'draw_palette', options: { palette: palette.id } }),
			lit: { feedbackId: 'draw_palette_is', options: { palette: palette.id } },
		})
		return id
	})

	presets.draw_notes_smaller = tile({
		name: 'Draw: Smaller notes',
		family: 'draw',
		icon: 'a-arrow-down',
		label: 'Smaller\nNotes',
		plainLabel: 'Smaller\\nNotes',
		steps: press({ actionId: 'draw_notes_size', options: { how: 'by', amount: -1 } }),
	})
	presets.draw_notes_size = slider({
		name: 'Draw: Notes text size, turn a dial or press for 17 pt',
		title: 'Notes Size',
		field: 'notes_size',
		variable: `${connection}:draw_notes_size`,
		steps: [
			{
				down: [{ actionId: 'draw_notes_size', options: { how: 'set', amount: 17 } }],
				up: [],
				rotate_left: [{ actionId: 'draw_notes_size', options: { how: 'by', amount: clicks(-1) } }],
				rotate_right: [{ actionId: 'draw_notes_size', options: { how: 'by', amount: clicks(1) } }],
			},
		],
	})
	presets.draw_notes_larger = tile({
		name: 'Draw: Larger notes',
		family: 'draw',
		icon: 'a-arrow-up',
		label: 'Larger\nNotes',
		plainLabel: 'Larger\\nNotes',
		steps: press({ actionId: 'draw_notes_size', options: { how: 'by', amount: 1 } }),
	})
	presets.draw_notes_side = tile({
		name: 'Draw: Notes on the other side',
		family: 'draw',
		icon: 'panel-right',
		label: 'Notes\nSide',
		plainLabel: 'Notes\\nSide',
		steps: press({ actionId: 'draw_notes_side', options: { side: 'toggle' } }),
	})
	const notes = ['draw_notes_smaller', 'draw_notes_size', 'draw_notes_larger', 'draw_notes_side']

	const timers = [{ id: 'auto', name: 'Running Timer' }, { id: 'timeOfDay', name: 'Time of Day' }, ...state.timers]
	const timerIds = timers.map((timer) => {
		const id = `draw_timer_${timer.id}`
		presets[id] = tile({
			name: `Draw: Footer timer, ${timer.name}`,
			family: 'draw',
			icon: 'timer',
			label: timer.name,
			steps: press({ actionId: 'draw_timer', options: { timer: timer.id } }),
			lit: { feedbackId: 'draw_timer_is', options: { timer: timer.id } },
		})
		return id
	})

	const sections: Section[] = [
		{
			id: 'draw',
			name: 'Draw',
			description:
				'For iPads drawing on the slides. Each button acts on every iPad in Draw on this computer, and lights as the iPad that last changed its tools has them.',
			definitions: [
				{ id: 'draw_main', type: 'simple', name: 'Drawing', presets: main },
				{ id: 'draw_presets', type: 'simple', name: 'Pen presets', presets: presetIds },
				{
					id: 'draw_colors',
					type: 'simple',
					name: 'Colors',
					description: 'The first five take the colors of the palette that is picked, and change with it.',
					presets: [...colorIds, ...paletteIds],
				},
				{
					id: 'draw_more',
					type: 'simple',
					name: 'Tools and Streamline',
					description: 'Streamline shows its value: turn a dial to change it, or press it for off.',
					presets: more,
				},
				{ id: 'draw_notes_group', type: 'simple', name: 'Message notes', presets: notes },
				{
					id: 'draw_timers',
					type: 'simple',
					name: 'Timer in the footer',
					description: 'Running Timer shows the running timer that started last.',
					presets: timerIds,
				},
			],
		},
	]
	return { sections, presets }
}
