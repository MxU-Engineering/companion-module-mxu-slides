/**
 * The shapes MxU Slides sends over its Local API (`/openapi.json` on a running app is the
 * authority). Fields marked "1.1" only arrive from a Slides that reports `apiVersion` 1.1 or
 * newer, so every one of them is optional here.
 */

export interface ServerInfo {
	name: string
	product: string
	apiVersion: string
	schemaVersion?: number
	stationName?: string
}

export interface ApiErrorBody {
	status?: number
	code?: string
	message?: string
}

export interface FireSource {
	kind: string
	name?: string
}

export interface LiveSlide {
	presentationId: string
	presentationName?: string
	slideId: string
	/** Position in the live run, counted from 0. */
	slideIndex?: number
	slideName?: string
	serviceItemId?: string
	occurrence?: number
	stepIndex?: number
	stepCount?: number
	text?: string
	slideCount?: number
	firedBy?: FireSource
	firedAt?: string
	/** 1.1 */
	sectionId?: string
	sectionName?: string
	sectionColorHex?: string
	notes?: string
	thumbnailVersion?: string
}

export interface NextSlide {
	text?: string
	presentationId?: string
	slideId?: string
	slideIndex?: number
	/** 1.1 */
	sectionName?: string
	sectionColorHex?: string
	notes?: string
	thumbnailVersion?: string
}

/** 1.1: one section of the live presentation, in run order. */
export interface ShowSection {
	id: string
	name: string
	colorHex?: string
	firstSlideIndex: number
	slideCount: number
}

export interface ShowOverlay {
	id: string
	name: string
	layer?: string
}

export interface ShowAlert {
	id: string
	message: string
	behavior: string
	target: string
	layer?: string
}

export interface LayerContent {
	mediaId: string
	mediaName?: string
	loops?: boolean
}

export interface ConfidenceScreen {
	id: string
	name: string
	/** Absent = the Built-in Layout. */
	layoutId?: string
}

export interface ShowPosition {
	currentItemName?: string
	nextItemName?: string
	/** 1.1 */
	currentItemId?: string
	nextItemId?: string
	currentItemIndex?: number
	itemCount?: number
}

export interface ShowStatus {
	liveSlide?: LiveSlide
	nextSlideText?: string
	mediaLayers: Record<string, LayerContent>
	overlays: ShowOverlay[]
	alert?: ShowAlert
	currentServiceId?: string
	service?: { id: string; name: string }
	nextSlide?: NextSlide
	position?: ShowPosition
	confidence?: { screens: ConfidenceScreen[] }
	/** 1.1 */
	sections?: ShowSection[]
	/** Going to a service item takes the id of its service too. */
	rowServiceFires?: boolean
	/** What the Clear panel shows; only the layers' names are read here. */
	clear?: { layers: { id: string; name: string }[] }
}

export type TimerMode = 'countdown' | 'countdownToTime' | 'countUp'

export interface TimerWarning {
	remainingSeconds: number
	colorHex: string
}

export interface TimerStatus {
	id: string
	name: string
	mode: TimerMode
	running: boolean
	displaySeconds: number
	overrun: boolean
	folderId?: string
	folderName?: string
	runningSince?: string
	bankedSeconds?: number
	durationSeconds?: number
	targetTime?: string
	armedAt?: string
	warnings?: TimerWarning[]
	/** 1.1: true from Start until Reset. */
	started?: boolean
}

export interface AudioBus {
	playlistId?: string
	audioItemId?: string
	trackName?: string
	playing: boolean
	position?: number
	duration?: number
	entryId?: string
}

export interface AudioStatus {
	buses: AudioBus[]
}

export interface TransportRow {
	mediaId: string
	name: string
	layer: string
	playing: boolean
	looping: boolean
	position: number
	duration: number
}

export interface OutputScreen {
	id: string
	name: string
	role: string
	backed: boolean
}

export interface OutputPreset {
	id: string
	name: string
	active: boolean
}

export interface OutputsStatus {
	screens: OutputScreen[]
	presets: OutputPreset[]
}

export interface SchedulerTrigger {
	id: string
	name: string
	enabled: boolean
	folderEnabled: boolean
	folderName?: string
	nextFire?: string
	lastFired?: string
	archived?: boolean
}

export interface SchedulerStatus {
	enabled: boolean
	nextFire?: { triggerId: string; name: string; at: string }
	triggers: SchedulerTrigger[]
}

export interface TimecodeAnchor {
	seconds: number
	anchoredAt: string
	running: boolean
	reverse: boolean
}

/** One service in the service picker: its version moves with every save of it or of what it shows. */
export interface ServiceListing {
	id: string
	current?: boolean
	version?: string
}

/** A section name every song shares, from the group palette in MxU Slides (Settings › Groups). */
export interface SectionGroup {
	name: string
	colorHex?: string
}

/** One section of the song on the timeline, in song seconds. */
export interface TrackSection {
	id: string
	name?: string
	colorHex?: string
	start: number
	end: number
}

export interface TimecodeTimeline {
	serviceItemId: string
	position: number
	anchoredAt: string
	/** The same moment to the millisecond. */
	anchoredAtMs?: number
	running: boolean
	length: number
	serviceId?: string
	name?: string
	/** Only for a song with tracks, in the order they play. */
	sections?: TrackSection[]
	/** The ids of the section playing, the one after it, and the one picked to go next. */
	playing?: string
	next?: string
	pick?: string
	loop?: boolean
	fade?: { kind: string }
	/** The service row of the song picked to go next, instead of a section. */
	pickSong?: string
	/** What this Slides takes: Next Song, picking a song, and Jump Now straight to a section. */
	nextSong?: boolean
	songPicks?: boolean
	jumpNowSections?: boolean
}

export interface TimecodeStatus {
	hasInput: boolean
	source: string
	follows: boolean
	state: string
	label?: string
	rate?: string
	reverse: boolean
	offsetFrames: number
	serviceItemId?: string
	anchor?: TimecodeAnchor
	timeline?: TimecodeTimeline
	/** The song on the timeline and its muted rows. */
	mutedRows?: { presentationId: string; rows: string[] }
}

export interface LockStatus {
	locked: boolean
	automatic: boolean
	waitingUpdates: number
	waiting?: string
}

export interface FollowStatus {
	/** `none`, `backingUp`, `inCharge` or `steppedDown`. */
	role: string
	name?: string
	health?: string
}

export interface MidiDeviceStatus {
	id: string
	name: string
	enabled: boolean
	direction: string
	connected: boolean
}

export interface VideoInputStatus {
	id: string
	name: string
	kind?: string
	/** 1.1 */
	live?: boolean
}

export interface AudioInputStatus {
	id: string
	name: string
	/** Switched on and heard through the mixer right now. */
	live: boolean
	/** The operator's own on-air switch. */
	enabled: boolean
	/** Fader position, 0 to 1 (1 = unity). */
	gain: number
	muted: boolean
	mixId?: string
	/** 1.1 */
	gainDb?: number
	pan?: number
}

export interface AudioMixStatus {
	id: string
	name: string
	gain: number
	muted: boolean
	outputIds?: string[]
	/** 1.1 */
	gainDb?: number
}

/** 1.1 */
export interface AudioOutputStatus {
	id: string
	name: string
	deviceUid?: string
	gain: number
	muted: boolean
	gainDb?: number
}

/** A fader and a mute, as every mixer strip has them. */
export interface MixerFader {
	gain: number
	gainDb?: number
	muted: boolean
}

/** 1.1. The strips after `outputs` are absent on an older Slides, and `tracks` until there are any. */
export interface MixerStatus {
	inputs: AudioInputStatus[]
	mixes: AudioMixStatus[]
	outputs: AudioOutputStatus[]
	music?: MixerFader
	video?: MixerFader
	/** The playlists (and the single song) up now: a strip comes and goes with its music. */
	players?: (MixerFader & { id: string; name: string })[]
	/** Devices that feed two or more inputs. */
	devices?: (MixerFader & { uid: string; name: string })[]
	tracks?: MixerFader & { channels: (MixerFader & { id: string; name: string })[] }
}

export interface MeterLevels {
	/** dBFS, one entry per channel, floor -90. */
	peak: number[]
	rms: number[]
}

/** 1.1 */
export interface MetersFrame {
	inputs?: Record<string, MeterLevels>
	mixes?: Record<string, MeterLevels>
	outputs?: Record<string, MeterLevels>
	music?: MeterLevels
	video?: MeterLevels
	players?: Record<string, MeterLevels>
	devices?: Record<string, MeterLevels>
	tracks?: MeterLevels
	trackChannels?: Record<string, MeterLevels>
}

export interface CaptureSide {
	active: boolean
	startedAt?: string
	presetId?: string
	presetName?: string
}

/** 1.1 */
export interface CaptureStatus {
	recording: CaptureSide
	streaming: CaptureSide
}

/** 1.1 */
export interface ServiceTrackingStatus {
	/** `idle`, `preService`, `running` or `ended`. */
	state: string
	plannedStart?: string
	startedAt?: string
	/** The item the timers describe, with its state in MxU: `running`, `paused` or `stopped`. */
	currentRow?: { serviceItemId?: string; name: string; state?: string }
	/** The service time that is live. */
	serviceTime?: { timeId: string; label: string; live: boolean }
	/** The computer that drives the timing of this service. */
	trackedBy?: { name: string; thisComputer: boolean }
}

/** One item of the service, as the run of show lists it. */
export interface ServiceRow {
	id: string
	name: string
	/** `presentation`, `media`, `audio`, `playlist`, `header` or `info`. */
	kind: string
	colorHex?: string
	presentation?: {
		id: string
		name: string
		arrangementId?: string
		arrangementName?: string
		/** The key the chords are written in, and the one they are shown in when it differs. */
		musicKey?: string
		displayKey?: string
	}
}

/** 1.1 */
export interface RunOfShow {
	service?: { id: string; name: string }
	items: ServiceRow[]
}

export interface LayerTransition {
	/** `cut`, or the id of one of the styles. */
	style: string
	/** As MxU Slides words it: "Dissolve 0.7 s". */
	description: string
	durationSeconds: number
	edge?: string
	out?: boolean
}

export type TransitionLayer = 'media' | 'slide'

export interface TransitionsStatus {
	media: LayerTransition
	slide: LayerTransition
	styles: { id: string; name: string; direction?: string }[]
}

/** An OSC or RossTalk device. */
export interface LinkDevice {
	id: string
	name: string
	enabled: boolean
	/** `connecting`, `connected`, `retrying` or `gaveUp`; absent while it is off or only sends in. */
	connection?: string
}

export interface LinkStatus {
	devices: LinkDevice[]
}

export type LinkKind = 'osc' | 'rosstalk'

export interface LibraryEntry {
	id: string
	name: string
	kind?: string
	folder?: string
}

/** 1.1 */
export interface ActionComboEntry {
	id: string
	name: string
	colorHex?: string
	iconName?: string
	folderName?: string
}

export interface FireEvent {
	seq: number
	kind: string
	id?: string
	locked?: boolean
}

/** Draw: the Slides computer's Draw settings (the `ink` topic). */
export interface InkSettings {
	enabled?: boolean
	keepWithSlide?: boolean
}

/** Draw: the looks the Drawing outputs show (the `inkLooks` topic); only All Screens is read. */
export interface InkLooks {
	allScreens?: boolean
}

export interface PenToolPreset {
	name?: string
	brush?: string
	color?: string
	/** Percent of the brush's size range. */
	size?: number
	/** Percent. */
	opacity?: number
}

/**
 * Draw: the pen tools of the iPad that last changed its own (the `inkToolState` topic). Empty
 * until an iPad in Draw has reported. Presets count from 1.
 */
export interface PenToolState {
	preset?: number
	brush?: string
	color?: string
	size?: number
	opacity?: number
	eraser?: boolean
	zoomed?: boolean
	/** The live slide has a drawing on the screens. */
	drawing?: boolean
	presets?: PenToolPreset[]
	/** The drawing tools are on the iPad's screen. */
	toolsVisible?: boolean
	palette?: string
	paletteColors?: string[]
	settings?: Record<string, boolean | string | number | undefined>
}

/** The library sections the module lists in dropdowns and presets. */
export const LIBRARY_KINDS = [
	'presentations',
	'services',
	'media',
	'audio',
	'playlists',
	'overlays',
	'alert-presets',
	'stream-presets',
	'action-combos',
	'confidence-layouts',
] as const
export type LibraryKind = (typeof LIBRARY_KINDS)[number]

/**
 * The kinds of mixer strip. `track` is the Tracks strip and each of its channels, `app` is In-App
 * Music and In-App Videos, `player` is one playlist, `device` is a device that feeds several inputs.
 */
export const MIXER_KINDS = ['input', 'mix', 'output', 'track', 'app', 'player', 'device'] as const
export type MixerKind = (typeof MIXER_KINDS)[number]
