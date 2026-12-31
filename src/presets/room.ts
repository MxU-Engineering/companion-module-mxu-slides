import type { CompanionPresetSection } from '@companion-module/base'
import { LINK_LABEL, TRANSITION_LAYERS } from '../actions/room.js'
import type { LinkKind } from '../api/types.js'
import type { ModuleSchema } from '../main.js'
import type { SlidesState } from '../state.js'
import { press, tile, type Preset } from './kit.js'

type Presets = Record<string, Preset>
type Section = CompanionPresetSection<ModuleSchema>
type Group = Extract<Section['definitions'][number], object>

/** The transitions slides and media use, one button per style MxU Slides has. */
function transitions(state: SlidesState, presets: Presets): Section[] {
	const styles = state.transitions?.styles.filter((style) => style.id !== 'cut')
	if (!styles) return []
	const definitions = TRANSITION_LAYERS.map((layer): Group => {
		const ids = [{ id: 'cut', name: 'Cut' }, ...styles].map((style) => {
			const id = `transition_${layer.id}_${style.id}`
			presets[id] = tile({
				name: `Transition: ${layer.label}, ${style.name}`,
				family: layer.id === 'media' ? 'media' : 'go',
				icon: style.id === 'cut' ? 'scissors' : 'blend',
				label: style.name,
				steps: press({
					actionId: 'transition_set',
					options: { layer: layer.id, style: style.id, seconds: '', side: 'keep', direction: 'keep' },
				}),
				lit: { feedbackId: 'transition_is', options: { layer: layer.id, style: style.id } },
			})
			return id
		})
		return { id: `transitions_${layer.id}`, type: 'simple', name: layer.label, presets: ids }
	})
	return [
		{
			id: 'transitions',
			name: 'Transitions',
			description:
				'What slides and media use when they have no transition of their own. The length, the side and the direction stay as they are.',
			definitions,
		},
	]
}

/** On, off and reconnect for each OSC and RossTalk device. */
function connections(state: SlidesState, presets: Presets): Section[] {
	const definitions = (['osc', 'rosstalk'] as LinkKind[]).flatMap((kind): Group[] => {
		const ids = state.links[kind].flatMap((device) => {
			const on = `${kind}_${device.id}_on`
			const again = `${kind}_${device.id}_reconnect`
			presets[on] = tile({
				name: `${LINK_LABEL[kind]}: ${device.name}, On / Off`,
				family: 'system',
				icon: kind === 'osc' ? 'network' : 'cable',
				label: device.name,
				steps: press({ actionId: `${kind}_device`, options: { device: device.id, action: 'toggle' } }),
				lit: { feedbackId: `${kind}_device_is`, options: { device: device.id, state: 'on' } },
				trouble: { feedbackId: `${kind}_device_is`, options: { device: device.id, state: 'failed' } },
			})
			presets[again] = tile({
				name: `${LINK_LABEL[kind]}: ${device.name}, Reconnect`,
				family: 'system',
				icon: 'refresh-cw',
				label: `Reconnect\n${device.name}`,
				steps: press({ actionId: `${kind}_device`, options: { device: device.id, action: 'reconnect' } }),
			})
			return [on, again]
		})
		return ids.length ? [{ id: `connections_${kind}`, type: 'simple', name: LINK_LABEL[kind], presets: ids }] : []
	})
	if (!definitions.length) return []
	return [
		{
			id: 'connections',
			name: 'OSC and RossTalk',
			description: 'Lit while the device is on, with a red ring while MxU Slides cannot reach it.',
			definitions,
		},
	]
}

export function roomPresets(state: SlidesState): { sections: Section[]; presets: Presets } {
	const presets: Presets = {}
	return { sections: [...transitions(state, presets), ...connections(state, presets)], presets }
}
