import type { CompanionPresetSection } from '@companion-module/base'
import { DRAW_PRESETS } from '../actions/draw.js'
import type { ModuleSchema } from '../main.js'
import { DIM, FAMILY, WHITE } from '../style.js'
import {
	alternatives,
	caption,
	glyph,
	layered,
	press,
	set,
	simple,
	tile,
	tileBase,
	when,
	whenSimple,
	type Preset,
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

/** Draw's buttons: each one acts on every iPad in Draw, and lights as the last one to change has it. */
export function drawPresets(): { sections: Section[]; presets: Presets } {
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
	const presetIds: string[] = []
	for (let preset = 1; preset <= DRAW_PRESETS; preset++) {
		const id = `draw_preset_${preset}`
		presetIds.push(id)
		presets[id] = tile({
			name: `Draw: Preset ${preset}`,
			family: 'draw',
			icon: 'brush',
			label: `Preset ${preset}`,
			steps: press({ actionId: 'draw_preset', options: { preset } }),
			lit: { feedbackId: 'draw_preset_active', options: { preset } },
		})
	}

	const sections: Section[] = [
		{
			id: 'draw',
			name: 'Draw',
			description:
				'For iPads drawing on the slides. Each button acts on every iPad in Draw on this computer, and lights as the iPad that last changed its tools has them.',
			definitions: [
				'draw_enabled',
				'draw_clear',
				'draw_delete',
				'draw_all_screens',
				'draw_undo',
				'draw_reset_zoom',
				'draw_eraser',
				'draw_notes',
				...presetIds,
			],
		},
	]
	return { sections, presets }
}
