import type { CompanionPresetDefinitions, CompanionPresetSection } from '@companion-module/base'
import type { ModuleSchema } from './main.js'
import { drawPresets } from './presets/draw.js'
import { mediaPresets } from './presets/media.js'
import { mixerPresets } from './presets/mixer.js'
import { roomPresets } from './presets/room.js'
import { showPresets } from './presets/show.js'
import { systemPresets } from './presets/system.js'
import { tracksPresets } from './presets/tracks.js'
import { timerPresets } from './presets/timers.js'
import type { SlidesState } from './state.js'

/**
 * Every preset, in the order the Presets tab shows them. The lists (combos, timers, overlays,
 * mixer strips and so on) come from the connected MxU Slides and are rebuilt when it changes.
 * Preset ids are built from the ids MxU Slides gives its items, so they stay the same across
 * renames and updates. `connection` is the connection's label, which the fallback text uses to
 * name its variables.
 */
export function GetPresets(
	state: SlidesState,
	connection: string,
): {
	sections: CompanionPresetSection<ModuleSchema>[]
	presets: CompanionPresetDefinitions<ModuleSchema>
} {
	const show = showPresets(state, connection)
	const timers = timerPresets(state, connection)
	const media = mediaPresets(state, connection)
	const tracks = tracksPresets(state, connection)
	const mixer = mixerPresets(state, connection)
	const room = roomPresets(state)
	const system = systemPresets(state, connection)
	const draw = drawPresets(state, connection)

	// Slides, Service, Songs, Clear, Action Combos, Timers, Media, Overlays, Alerts, Music, Tracks, Audio Mixer, Transitions, OSC and RossTalk, then the rest.
	return {
		sections: [
			...show.sections,
			...timers.sections,
			...media.sections,
			...tracks.sections,
			...mixer.sections,
			...room.sections,
			...system.sections,
			...draw.sections,
		],
		presets: {
			...show.presets,
			...timers.presets,
			...media.presets,
			...tracks.presets,
			...mixer.presets,
			...room.presets,
			...system.presets,
			...draw.presets,
		},
	}
}
