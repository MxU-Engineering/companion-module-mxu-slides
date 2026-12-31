import type { CompanionPresetSection } from '@companion-module/base'
import { MIXER_KINDS, type MixerKind } from '../api/types.js'
import type { ModuleSchema } from '../main.js'
import type { SlidesState } from '../state.js'
import { STRIP_KINDS, stripNoun } from '../strips.js'
import { DIM, FAMILY, MUTED_TILE, TILE, TILE_EDGE } from '../style.js'
import { stripVariable } from '../variables.js'
import {
	alternatives,
	caption,
	expression,
	glyph,
	layered,
	local,
	localValue,
	press,
	set,
	simple,
	tileBase,
	when,
	whenSimple,
	type Element,
	type LocalVariable,
	type Preset,
	type Step,
	type Steps,
} from './kit.js'

type Presets = Record<string, Preset>
type Section = CompanionPresetSection<ModuleSchema>

/** The local variables a strip reads: its name, level, state and meter. */
function stripVariables(kind: MixerKind, strip: string, stereo: boolean): LocalVariable[] {
	const value = `${kind}_value` as const
	const meter = `${kind}_meter` as const
	return [
		localValue('name', value, { strip, field: 'name' }),
		localValue('level', value, { strip, field: 'db' }),
		localValue('state', value, { strip, field: 'state' }),
		localValue('fader', value, { strip, field: 'fader' }),
		localValue('meterLeft', meter, { strip, channel: stereo ? 'left' : 'max' }),
		localValue('meterRight', meter, { strip, channel: 'right' }),
	]
}

/** The clicks of a dial's turn. Companion before 5.1 does not say, and each turn counts as one. */
const CLICKS = expression('abs($(this:delta) ?? 1)')

function nudgeAction(kind: MixerKind, strip: string, step: number): Step['down'][number] {
	return { actionId: `${kind}_nudge`, options: { strip, step, faster: true, clicks: CLICKS } }
}

/**
 * A mixer strip on a button: meter, fader, name, level and a pill. An input's button switches
 * it on or off; a mix or an output's button mutes it. The dial version rides the level instead.
 */
function strip(state: SlidesState, kind: MixerKind, id: string, dial: boolean, connection: string): Preset {
	const stereo = kind !== 'input'
	const name = `${STRIP_KINDS[kind].label}${dial ? ' dial' : ''}`
	const muted = `${local('state')} == 'muted'`
	const elements: Element[] = [
		tileBase(expression(`${muted} ? ${MUTED_TILE} : ${TILE}`), expression(`${muted} ? ${MUTED_TILE} : ${TILE_EDGE}`)),
		{
			type: 'composite',
			id: 'strip',
			name: 'Channel strip',
			elementId: 'channel_strip',
			x: 0,
			y: 0,
			width: 100,
			height: 100,
			options: {
				name: expression(local('name')),
				level: expression(local('level')),
				state: expression(local('state')),
				onLabel: 'ON',
				stereo,
				meterLeft: expression(local('meterLeft')),
				meterRight: expression(local('meterRight')),
				fader: expression(local('fader')),
			},
		},
	]
	const mute: Step['down'][number] = { actionId: `${kind}_mute`, options: { strip: id, mode: 'toggle' } }
	const steps: Steps = dial
		? [{ down: [mute], up: [], rotate_left: [nudgeAction(kind, id, -1)], rotate_right: [nudgeAction(kind, id, 1)] }]
		: press(kind === 'input' ? { actionId: 'input_on_air', options: { strip: id, mode: 'toggle' } } : mute)
	const variable = stripVariable(state, kind, id)
	return alternatives(
		layered(name, elements, steps, [], stripVariables(kind, id, stereo)),
		simple(name, `$(${connection}:${variable}_name)\\n$(${connection}:${variable}_db) dB`, steps, [
			whenSimple(
				{ feedbackId: `${kind}_muted`, options: { strip: id } },
				{ bgcolor: FAMILY.clear.bright, color: FAMILY.clear.ink },
			),
		]),
	)
}

/** What pressing a kind's buttons does, where it is not plain mute. */
const PRESS: Partial<Record<MixerKind, string>> = {
	input: 'Press to switch the input on or off.',
	track: 'Press to mute or unmute the track. Tracks is every one of them at once.',
	player: 'Press to mute or unmute the playlist. It reads OFF until its music is up.',
}

export function mixerPresets(state: SlidesState, connection: string): { sections: Section[]; presets: Presets } {
	const presets: Presets = {}
	const groups: Extract<Section['definitions'][number], object>[] = []
	for (const kind of MIXER_KINDS) {
		const strips = state.slots(kind)
		if (!strips.length) continue
		const buttons: string[] = []
		const dials: string[] = []
		for (const one of strips) {
			presets[`${kind}_${one.id}_strip`] = strip(state, kind, one.id, false, connection)
			presets[`${kind}_${one.id}_dial`] = strip(state, kind, one.id, true, connection)
			buttons.push(`${kind}_${one.id}_strip`)
			dials.push(`${kind}_${one.id}_dial`)
		}
		const plural = STRIP_KINDS[kind].many
		groups.push({
			id: `mixer_${kind}`,
			type: 'simple',
			name: plural,
			description: PRESS[kind] ?? `Press to mute or unmute the ${stripNoun(kind)}.`,
			presets: buttons,
		})
		groups.push({
			id: `mixer_${kind}_dials`,
			type: 'simple',
			name: `${plural}, for dials`,
			description:
				'For a Stream Deck + dial or another encoder: turn to ride the level, spin to move it faster, press to mute.',
			presets: dials,
		})
	}
	if (state.audioOutputs.length) {
		// Grey while nothing is muted (a colored speaker read as already muted); red once every output is.
		const red = FAMILY.clear
		const lit = { feedbackId: 'output_muted' as const, options: { strip: 'all' } }
		const steps = press({ actionId: 'output_mute', options: { strip: 'all', mode: 'toggle' } })
		presets.mixer_mute_all = alternatives(
			layered(
				'Mute every output',
				[
					tileBase(),
					glyph('glyph', 'volume-x.rest'),
					glyph('glyphLit', 'volume-x.clear.ink', false),
					caption('Mute All', DIM),
				],
				steps,
				[
					when(lit, [
						set('tile', 'color', red.bright),
						set('tile', 'borderColor', red.bright),
						set('glyph', 'enabled', false),
						set('glyphLit', 'enabled', true),
						set('caption', 'color', red.ink),
					]),
				],
			),
			simple('Mute every output', 'Mute All', steps, [whenSimple(lit, { bgcolor: red.bright, color: red.ink })], {
				color: DIM,
			}),
		)
		groups.push({ id: 'mixer_all', type: 'simple', name: 'Everything', presets: ['mixer_mute_all'] })
	}
	if (!groups.length) return { sections: [], presets }
	return {
		sections: [
			{
				id: 'mixer',
				name: 'Audio Mixer',
				description: 'A strip for everything in the mixer: name, level, meter and state. Each has a button and a dial.',
				definitions: groups,
			},
		],
		presets,
	}
}
