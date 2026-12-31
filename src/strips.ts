import type { MixerKind } from './api/types.js'
import { MUSIC_STRIP, TRACKS_STRIP } from './state.js'

/** What one kind of mixer strip is called, in the words MxU Slides uses, and where its fader is. */
export interface StripKind {
	/** The start of an action's or a feedback's name. */
	label: string
	/** In a sentence, with its article: "an input". */
	one: string
	/** The heading over the presets of the kind. */
	many: string
	path: (id: string) => string
}

export const STRIP_KINDS: Record<MixerKind, StripKind> = {
	input: { label: 'Input', one: 'an input', many: 'Inputs', path: (id) => `/v1/inputs/audio/${id}/mixer` },
	mix: { label: 'Mix', one: 'a mix', many: 'Mixes', path: (id) => `/v1/audio/mixes/${id}/mixer` },
	output: { label: 'Output', one: 'an output', many: 'Outputs', path: (id) => `/v1/audio/outputs/${id}/mixer` },
	track: {
		label: 'Track',
		one: 'a track',
		many: 'Tracks',
		path: (id) => (id === TRACKS_STRIP ? '/v1/audio/tracks/mixer' : `/v1/audio/tracks/${id}/mixer`),
	},
	app: {
		label: 'In-App Audio',
		one: 'an in-app channel',
		many: 'In-App Audio',
		path: (id) => `/v1/audio/${id === MUSIC_STRIP ? 'music' : 'video'}/mixer`,
	},
	player: {
		label: 'Music Player',
		one: 'a music player',
		many: 'Music Players',
		path: (id) => `/v1/audio/players/${id}/mixer`,
	},
	device: {
		label: 'Audio Device',
		one: 'an audio device',
		many: 'Audio Devices',
		path: (id) => `/v1/audio/devices/${id}/mixer`,
	},
}

/** The kind without its article: "input". */
export function stripNoun(kind: MixerKind): string {
	return STRIP_KINDS[kind].one.replace(/^an? /, '')
}
