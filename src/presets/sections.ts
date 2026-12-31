import type { SectionGroup } from '../api/types.js'
import { DIM, dimmed, FAMILY, hexColor, inkOn, TILE, TILE_EDGE, WHITE, type FamilyName } from '../style.js'
import {
	alternatives,
	box,
	expression,
	label,
	layered,
	local,
	localValue,
	set,
	simple,
	tileBase,
	when,
	whenSimple,
	type Expression,
	type Lit,
	type Preset,
	type Steps,
} from './kit.js'

interface SlotSpec {
	name: string
	slot: number
	/** What the key says, dimmed, while nothing fills this slot. */
	placeholder: string
	/** The feedback that gives the name and color of what is in this slot. */
	value: 'section_value' | 'tracks_section_value' | 'service_item_value'
	/** The variable with its name, for the simple variant. */
	variable: string
	steps: Steps
	/** Fills the key: the section is on screen or playing. */
	lit: Lit
	/** Rings the key: the section was picked to play next. */
	ringed?: Lit
	family: FamilyName
}

/** A button that takes the name and color of section N of whatever is live, or of item N of the service. */
export function sectionSlot(spec: SlotSpec): Preset {
	const color = expression(local('color'))
	const ink = expression(local('ink'))
	const named = `${local('name')} != ''`
	const elements = [
		tileBase(),
		label(
			'name',
			expression(`${named} ? ${local('name')} : '${spec.placeholder}'`),
			4,
			20,
			64,
			30,
			expression(`${named} ? ${WHITE} : ${dimmed(DIM, 0.5)}`),
			{ size: 46 },
		),
		box('bar', 8, 55, 56, 5, color, { radius: 2.5, enabled: expression(named), name: 'Section color' }),
		box('underline', 26, 52, 20, 3, ink, { radius: 1.5, enabled: false, name: 'Live underline' }),
	]
	const family = FAMILY[spec.family]
	return alternatives(
		layered(
			spec.name,
			elements,
			spec.steps,
			[
				...(spec.ringed
					? [when(spec.ringed, [set('tile', 'borderColor', color), set('tile', 'borderWidth', 3.47)])]
					: []),
				when(spec.lit, [
					set('tile', 'color', color),
					set('tile', 'borderColor', color),
					set('name', 'color', ink),
					set('bar', 'enabled', false),
					set('underline', 'enabled', true),
				]),
			],
			[
				localValue('name', spec.value, { position: spec.slot, field: 'name' }),
				localValue('color', spec.value, { position: spec.slot, field: 'color' }),
				localValue('ink', spec.value, { position: spec.slot, field: 'ink' }),
			],
		),
		simple(spec.name, `$(${spec.variable})`, spec.steps, [
			...(spec.ringed ? [whenSimple(spec.ringed, { color: family.bright })] : []),
			whenSimple(spec.lit, { bgcolor: family.bright, color: family.ink }),
		]),
	)
}

/** A section button of one name (Verse 1, Chorus), in the color the church gave that group. */
export function sectionNamed(name: string, group: SectionGroup, steps: Steps, lit: Lit, ringed?: Lit): Preset {
	const color = hexColor(group.colorHex, DIM)
	const ink = inkOn(color)
	const elements = [
		tileBase(),
		label('name', group.name, 4, 20, 64, 30, WHITE, { size: 46 }),
		// The black of Blank would vanish on the tile, so the bar has an edge.
		box('bar', 8, 55, 56, 5, color, { radius: 2.5, border: 0.5, borderColor: DIM, name: 'Section color' }),
	]
	return alternatives(
		layered(name, elements, steps, [
			...(ringed ? [when(ringed, [set('tile', 'borderColor', color), set('tile', 'borderWidth', 3.47)])] : []),
			when(lit, [set('tile', 'color', color), set('name', 'color', ink), set('bar', 'enabled', false)]),
		]),
		simple(name, group.name, steps, [
			...(ringed ? [whenSimple(ringed, { color })] : []),
			whenSimple(lit, { bgcolor: color, color: ink }),
		]),
	)
}

interface NowSpec {
	name: string
	kind: 'Current' | 'Next'
	steps: Steps
	/** The feedback with the section's name and colors, and the fields that hold them. */
	value: 'show_value' | 'tracks_value'
	nameField: string
	/** The start of the color fields: `section` or `next_section`. */
	part: string
	/** The variable with the section's name, for the simple variant. */
	variable: string
}

/** The current or next section's name; the current one fills with the section's color. */
export function sectionNow(spec: NowSpec): Preset {
	const live = spec.kind === 'Current'
	const kind = spec.kind.toUpperCase()
	// Only the current section fills, and only while something is up.
	const filled = live ? `${local('name')} != ''` : 'false'
	const ink = (off: number): Expression => expression(`${filled} ? ${local('ink')} : ${off}`)
	const elements = [
		tileBase(
			expression(`${filled} ? ${local('color')} : ${TILE}`),
			expression(`${filled} ? ${local('color')} : ${TILE_EDGE}`),
		),
		label('kind', kind, 4, 7, 64, 9, ink(DIM), { size: 80, name: 'Current or Next' }),
		label('name', expression(local('name')), 4, 20, 64, 30, ink(WHITE), { size: 46, name: 'Section' }),
		box('bar', 8, 55, 56, 5, expression(local('color')), {
			radius: 2.5,
			enabled: live ? false : expression(`${local('name')} != ''`),
			name: 'Section color',
		}),
	]
	return alternatives(
		layered(
			spec.name,
			elements,
			spec.steps,
			[],
			[
				localValue('name', spec.value, { field: spec.nameField }),
				localValue('color', spec.value, { field: `${spec.part}_color` }),
				localValue('ink', spec.value, { field: `${spec.part}_ink` }),
			],
		),
		simple(spec.name, `${kind}\\n$(${spec.variable})`, spec.steps),
	)
}
