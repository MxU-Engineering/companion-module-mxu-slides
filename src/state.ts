import type {
	ActionComboEntry,
	AudioInputStatus,
	AudioMixStatus,
	AudioOutputStatus,
	AudioStatus,
	CaptureStatus,
	FollowStatus,
	InkLooks,
	InkSettings,
	LibraryEntry,
	LibraryKind,
	LinkDevice,
	LinkKind,
	LinkStatus,
	LockStatus,
	MeterLevels,
	MetersFrame,
	MidiDeviceStatus,
	MixerFader,
	MixerKind,
	MixerStatus,
	OutputsStatus,
	PenToolState,
	RunOfShow,
	SchedulerStatus,
	SectionGroup,
	ServerInfo,
	ServiceRow,
	ServiceTrackingStatus,
	ShowStatus,
	TimecodeStatus,
	TimerStatus,
	TransitionsStatus,
	TransportRow,
	VideoInputStatus,
} from './api/types.js'
import { LIBRARY_KINDS, MIXER_KINDS } from './api/types.js'
import { sameSection } from './sections.js'
import { clockCorrection } from './time.js'

/**
 * A part of what MxU Slides reports. Each push is split into these so the module rechecks only
 * the feedbacks that read the part that actually changed.
 */
export type Aspect =
	| 'slide'
	| 'next'
	| 'sections'
	| 'layers'
	| 'overlays'
	| 'alert'
	| 'service'
	| 'confidence'
	| 'timers'
	| 'music'
	| 'transport'
	| 'outputs'
	| 'scheduler'
	| 'timecode'
	| 'lock'
	| 'follow'
	| 'midi'
	| 'videoInputs'
	| 'mixer'
	| 'meters'
	| 'capture'
	| 'serviceTracking'
	| 'runOfShow'
	| 'transitions'
	| 'links'
	| 'library'
	| 'pictures'
	| 'health'
	| 'draw'

export interface MixerStrip {
	id: string
	name: string
	gain: number
	gainDb?: number
	muted: boolean
	/** Inputs only: switched on and heard through the mixer right now. */
	live?: boolean
	/** Inputs only: the operator's own on-air switch. */
	enabled?: boolean
}

const FLOOR_DB = -90

/** The strip over every track channel, In-App Music and In-App Videos: Slides gives these no id of their own. */
export const TRACKS_STRIP = 'tracks-strip'
export const MUSIC_STRIP = 'music-strip'
export const VIDEO_STRIP = 'video-strip'
/** The player of single songs and timeline clips, as Slides names it. */
export const SONG_PLAYER = 'song'

function strip(id: string, name: string, fader: MixerFader): MixerStrip {
	return {
		id,
		name,
		gain: fader.gain,
		muted: fader.muted,
		...(fader.gainDb === undefined ? {} : { gainDb: fader.gainDb }),
	}
}

function same(left: unknown, right: unknown): boolean {
	return JSON.stringify(left) === JSON.stringify(right)
}

function emptyLibrary(): Record<LibraryKind, LibraryEntry[]> {
	const library = {} as Record<LibraryKind, LibraryEntry[]>
	for (const kind of LIBRARY_KINDS) library[kind] = []
	return library
}

/** Everything the module knows about one MxU Slides, and what changed with each update. */
export class SlidesState {
	info: ServerInfo | undefined
	scope = ''
	show: ShowStatus | undefined
	timers: TimerStatus[] = []
	audio: AudioStatus | undefined
	audioAt = 0
	transport: TransportRow[] = []
	transportAt = 0
	outputs: OutputsStatus | undefined
	scheduler: SchedulerStatus | undefined
	timecode: TimecodeStatus | undefined
	lock: LockStatus | undefined
	follow: FollowStatus | undefined
	midi: MidiDeviceStatus[] = []
	videoInputs: VideoInputStatus[] = []
	inputs: AudioInputStatus[] = []
	mixes: AudioMixStatus[] = []
	audioOutputs: AudioOutputStatus[] = []
	trackStrips: MixerStrip[] = []
	appStrips: MixerStrip[] = []
	/** Undefined until a Slides that has them says which are up. */
	players: MixerStrip[] | undefined
	devices: MixerStrip[] = []
	meters: MetersFrame = {}
	capture: CaptureStatus | undefined
	serviceTracking: ServiceTrackingStatus | undefined
	runOfShow: RunOfShow | undefined
	transitions: TransitionsStatus | undefined
	links: Record<LinkKind, LinkDevice[]> = { osc: [], rosstalk: [] }
	library: Record<LibraryKind, LibraryEntry[]> = emptyLibrary()
	combos: ActionComboEntry[] = []
	/** The section names every song shares; empty on a Slides that does not list them. */
	groups: SectionGroup[] = []
	pictures: { live: string | null; next: string | null } = { live: null, next: null }
	/** Draw: the Slides computer's settings, All Screens, and the tools of the iPad that last changed its own. */
	ink: InkSettings | undefined
	inkLooks: InkLooks | undefined
	penTools: PenToolState = {}
	responding = true
	/** Milliseconds to add to this computer's clock to read the clock Slides runs on. */
	clockOffset = 0

	/** The time on the clock MxU Slides stamps its anchors with. */
	now(): number {
		return Date.now() + this.clockOffset
	}

	/** Takes one topic's push (or the matching read) and returns the parts that changed. */
	apply(topic: string, data: unknown, receivedAt = Date.now()): Aspect[] {
		switch (topic) {
			case 'show':
				return this.#applyShow(data as ShowStatus)
			case 'timers': {
				const timers = (data as TimerStatus[] | undefined) ?? []
				const correction = clockCorrection(timers, receivedAt)
				if (correction !== undefined) this.clockOffset = correction
				if (same(timers, this.timers)) return []
				this.timers = timers
				return ['timers']
			}
			case 'audio': {
				const audio = data as AudioStatus
				const changed = !same(audio, this.audio)
				this.audio = audio
				this.audioAt = receivedAt
				return changed ? ['music'] : []
			}
			case 'transport': {
				const rows = (data as TransportRow[] | undefined) ?? []
				const changed = !same(rows, this.transport)
				this.transport = rows
				this.transportAt = receivedAt
				return changed ? ['transport'] : []
			}
			case 'outputs':
				return this.#set('outputs', data as OutputsStatus, 'outputs')
			case 'scheduler':
				return this.#set('scheduler', data as SchedulerStatus, 'scheduler')
			case 'timecode':
				return this.#set('timecode', data as TimecodeStatus, 'timecode')
			case 'capture':
				return this.#set('capture', data as CaptureStatus, 'capture')
			case 'serviceTracking':
				return this.#set('serviceTracking', data as ServiceTrackingStatus, 'serviceTracking')
			case 'runOfShow':
				return this.#set('runOfShow', slimRunOfShow(data as RunOfShow | undefined), 'runOfShow')
			case 'transitions':
				return this.#set('transitions', data as TransitionsStatus, 'transitions')
			case 'osc':
				return this.#applyLinks('osc', data as LinkStatus | undefined)
			case 'rossTalk':
				return this.#applyLinks('rosstalk', data as LinkStatus | undefined)
			case 'heldChanges':
			case 'lock':
				return this.#set('lock', data as LockStatus, 'lock')
			case 'follow':
				return this.#set('follow', data as FollowStatus, 'follow')
			case 'midi':
				return this.#set('midi', (data as MidiDeviceStatus[] | undefined) ?? [], 'midi')
			case 'inputs':
				return this.#set('videoInputs', (data as VideoInputStatus[] | undefined) ?? [], 'videoInputs')
			case 'mixer': {
				const mixer = data as Partial<MixerStatus>
				const lists = this.applyMixer(mixer.inputs, mixer.mixes, mixer.outputs)
				const strips = this.#applyAppMixer(mixer)
				return lists.length ? lists : strips
			}
			case 'ink':
				return this.#set('ink', data as InkSettings, 'draw')
			case 'inkLooks':
				return this.#set('inkLooks', { allScreens: (data as InkLooks | undefined)?.allScreens }, 'draw')
			case 'inkToolState':
				return this.#set('penTools', (data as PenToolState | undefined) ?? {}, 'draw')
			case 'meters':
				this.meters = (data as MetersFrame | undefined) ?? {}
				return ['meters']
			default:
				return []
		}
	}

	/** Any of the three mixer lists; an absent list is left as it is. */
	applyMixer(inputs?: AudioInputStatus[], mixes?: AudioMixStatus[], outputs?: AudioOutputStatus[]): Aspect[] {
		let changed = false
		if (inputs && !same(inputs, this.inputs)) {
			this.inputs = inputs
			changed = true
		}
		if (mixes && !same(mixes, this.mixes)) {
			this.mixes = mixes
			changed = true
		}
		if (outputs && !same(outputs, this.audioOutputs)) {
			this.audioOutputs = outputs
			changed = true
		}
		return changed ? ['mixer'] : []
	}

	/** The mixer's own channels: tracks, In-App Music and Videos, the players and the devices. */
	#applyAppMixer(mixer: Partial<MixerStatus>): Aspect[] {
		const tracks = mixer.tracks
		const changed = [
			assign(
				this,
				'trackStrips',
				tracks
					? [strip(TRACKS_STRIP, 'Tracks', tracks), ...tracks.channels.map((one) => strip(one.id, one.name, one))]
					: [],
			),
			assign(this, 'appStrips', [
				...(mixer.music ? [strip(MUSIC_STRIP, 'In-App Music', mixer.music)] : []),
				...(mixer.video ? [strip(VIDEO_STRIP, 'In-App Videos', mixer.video)] : []),
			]),
			assign(
				this,
				'players',
				mixer.players?.map((one) => strip(one.id, one.name, one)),
			),
			assign(
				this,
				'devices',
				(mixer.devices ?? []).map((one) => strip(one.uid, one.name, one)),
			),
		]
		return changed.includes(true) ? ['mixer'] : []
	}

	#applyLinks(kind: LinkKind, status: LinkStatus | undefined): Aspect[] {
		const devices = status?.devices ?? []
		if (same(devices, this.links[kind])) return []
		this.links[kind] = devices
		return ['links']
	}

	applyLibrary(kind: LibraryKind, entries: LibraryEntry[]): Aspect[] {
		if (same(entries, this.library[kind])) return []
		this.library[kind] = entries
		return ['library']
	}

	applyGroups(groups: SectionGroup[]): Aspect[] {
		// Of two names that mean the same section, Slides goes by the first.
		const first = groups.filter(({ name }, at) => groups.findIndex((other) => sameSection(other.name, name)) === at)
		return this.#set(
			'groups',
			first.map(({ name, colorHex }) => ({ name, colorHex })),
			'library',
		)
	}

	applyCombos(combos: ActionComboEntry[]): Aspect[] {
		if (same(combos, this.combos)) return []
		this.combos = combos
		return ['library']
	}

	applyPicture(which: 'live' | 'next', picture: string | null): Aspect[] {
		if (this.pictures[which] === picture) return []
		this.pictures[which] = picture
		return ['pictures']
	}

	applyResponding(responding: boolean): Aspect[] {
		if (this.responding === responding) return []
		this.responding = responding
		return ['health']
	}

	/** Forgets everything, as on a disconnect. */
	reset(): void {
		Object.assign(this, new SlidesState())
	}

	strips(kind: MixerKind): MixerStrip[] {
		switch (kind) {
			case 'input':
				return this.inputs
			case 'mix':
				return this.mixes
			case 'output':
				return this.audioOutputs
			case 'track':
				return this.trackStrips
			case 'app':
				return this.appStrips
			case 'player':
				return this.players ?? []
			case 'device':
				return this.devices
		}
	}

	/**
	 * The strips a button can be made for. They are the ones in the mixer now, except that a player
	 * is there only while its music is up, so every playlist counts as one.
	 */
	slots(kind: MixerKind): { id: string; name: string }[] {
		if (kind !== 'player') return this.strips(kind)
		if (!this.players) return []
		const playlists = this.library.playlists.map(({ id, name }) => ({ id, name }))
		return [{ id: SONG_PLAYER, name: 'Single Song' }, ...playlists]
	}

	/** The items of the service that can go on screen or play, in order. */
	serviceItems(): ServiceRow[] {
		return (this.runOfShow?.items ?? []).filter((item) => item.kind !== 'header' && item.kind !== 'info')
	}

	strip(kind: MixerKind, id: string): MixerStrip | undefined {
		return this.strips(kind).find((strip) => strip.id === id)
	}

	/** A strip's meter in dBFS: the loudest channel, or one channel when asked. Floor when silent. */
	meter(kind: MixerKind, id: string, channel?: number, measure: 'peak' | 'rms' = 'peak'): number {
		const levels = this.#levels(kind, id)
		const values = levels?.[measure]
		if (!values?.length) return FLOOR_DB
		if (channel !== undefined) return values[Math.min(channel, values.length - 1)] ?? FLOOR_DB
		return Math.max(...values)
	}

	#levels(kind: MixerKind, id: string): MeterLevels | undefined {
		const meters = this.meters
		switch (kind) {
			case 'input':
				return meters.inputs?.[id]
			case 'mix':
				return meters.mixes?.[id]
			case 'output':
				return meters.outputs?.[id]
			case 'track':
				return id === TRACKS_STRIP ? meters.tracks : meters.trackChannels?.[id]
			case 'app':
				return id === MUSIC_STRIP ? meters.music : meters.video
			case 'player':
				return meters.players?.[id]
			case 'device':
				return meters.devices?.[id]
		}
	}

	#applyShow(show: ShowStatus | undefined): Aspect[] {
		const before = this.show
		this.show = show
		const changed: Aspect[] = []
		if (!same(show?.liveSlide, before?.liveSlide)) changed.push('slide')
		if (!same([show?.nextSlide, show?.nextSlideText], [before?.nextSlide, before?.nextSlideText])) changed.push('next')
		if (!same(show?.sections, before?.sections)) changed.push('sections')
		if (!same(show?.mediaLayers, before?.mediaLayers)) changed.push('layers')
		if (!same(show?.overlays, before?.overlays)) changed.push('overlays')
		if (!same(show?.alert, before?.alert)) changed.push('alert')
		if (
			!same(
				[show?.service, show?.currentServiceId, show?.position],
				[before?.service, before?.currentServiceId, before?.position],
			)
		) {
			changed.push('service')
		}
		if (!same(show?.confidence, before?.confidence)) changed.push('confidence')
		return changed
	}

	#set<K extends keyof SlidesState>(key: K, value: SlidesState[K], aspect: Aspect): Aspect[] {
		return assign(this, key, value) ? [aspect] : []
	}
}

/** Stores one field; false when it already held the same value. */
function assign<K extends keyof SlidesState>(state: SlidesState, key: K, value: SlidesState[K]): boolean {
	if (same(value, state[key])) return false
	state[key] = value
	return true
}

/** The run of show without its slides: a service can hold hundreds, and only its items are used here. */
function slimRunOfShow(run: RunOfShow | undefined): RunOfShow {
	return {
		...(run?.service ? { service: { id: run.service.id, name: run.service.name } } : {}),
		items: (run?.items ?? []).map(({ id, name, kind, colorHex, presentation }) => ({
			id,
			name,
			kind,
			colorHex,
			...(presentation
				? {
						presentation: {
							id: presentation.id,
							name: presentation.name,
							arrangementId: presentation.arrangementId,
							arrangementName: presentation.arrangementName,
							musicKey: presentation.musicKey,
							displayKey: presentation.displayKey,
						},
					}
				: {}),
		})),
	}
}

/** Fader position (0 to 1) as dB, the way a mixer strip reads it. Slides sends `gainDb` from 1.1. */
export function stripDb(strip: { gain: number; gainDb?: number }): number {
	if (typeof strip.gainDb === 'number') return strip.gainDb
	return strip.gain <= 0 ? FLOOR_DB : Math.max(FLOOR_DB, 20 * Math.log10(strip.gain))
}

export function dbToGain(db: number): number {
	return db <= -60 ? 0 : Math.min(1, 10 ** (db / 20))
}

/** `-6.0`, `0.0`, and `-inf` for a fader all the way down. */
export function formatDb(db: number): string {
	if (db <= -60) return '-inf'
	const rounded = Math.round(db * 10) / 10
	return Object.is(rounded, -0) ? '0.0' : rounded.toFixed(1)
}

/** What a strip's pill says. */
export function stripState(strip: MixerStrip): 'on' | 'muted' | 'off' {
	if (strip.muted) return 'muted'
	return strip.live === false ? 'off' : 'on'
}

/**
 * The ids and names every list of choices, variable definition and preset is built from. When
 * this string changes, the lists are rebuilt; when it does not, nothing is redefined.
 */
export function shapeKey(state: SlidesState): string {
	const names = (items: { id: string; name: string }[] | undefined): string[][] =>
		(items ?? []).map((item) => [item.id, item.name])
	return JSON.stringify([
		state.info?.apiVersion,
		names(state.timers),
		MIXER_KINDS.map((kind) => names(state.slots(kind))),
		names(state.serviceItems()),
		names(state.transitions?.styles),
		names(state.links.osc),
		names(state.links.rosstalk),
		names(state.show?.clear?.layers),
		names(state.videoInputs),
		names(state.midi),
		names(state.outputs?.presets),
		names(state.outputs?.screens),
		names(state.show?.confidence?.screens),
		names(state.scheduler?.triggers),
		state.library,
		state.combos,
		state.groups,
	])
}
