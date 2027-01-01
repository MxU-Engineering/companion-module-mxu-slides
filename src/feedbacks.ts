import type { CompanionFeedbackDefinitions } from '@companion-module/base'
import { Choices, type SlidesContext } from './context.js'
import { audioFeedbacks, type AudioFeedbacks } from './feedbacks/audio.js'
import { drawFeedbacks, type DrawFeedbacks } from './feedbacks/draw.js'
import { mediaFeedbacks, type MediaFeedbacks } from './feedbacks/media.js'
import { roomFeedbacks, type RoomFeedbacks } from './feedbacks/room.js'
import { serviceFeedbacks, type ServiceFeedbacks } from './feedbacks/service.js'
import { showFeedbacks, type ShowFeedbacks } from './feedbacks/show.js'
import { songsFeedbacks, type SongsFeedbacks } from './feedbacks/songs.js'
import { systemFeedbacks, type SystemFeedbacks } from './feedbacks/system.js'
import { timerFeedbacks, type TimerFeedbacks } from './feedbacks/timers.js'
import { tracksFeedbacks, type TracksFeedbacks } from './feedbacks/tracks.js'
import type { Aspect } from './state.js'

export type FeedbacksSchema = ShowFeedbacks &
	ServiceFeedbacks &
	SongsFeedbacks &
	MediaFeedbacks &
	TracksFeedbacks &
	TimerFeedbacks &
	AudioFeedbacks &
	SystemFeedbacks &
	RoomFeedbacks &
	DrawFeedbacks

export type FeedbackId = keyof FeedbacksSchema

/** Every feedback, with its lists built from what the connected MxU Slides has. */
export function GetFeedbacks(ctx: SlidesContext): CompanionFeedbackDefinitions<FeedbacksSchema> {
	const choices = new Choices(ctx.state)
	return {
		...showFeedbacks(ctx, choices),
		...serviceFeedbacks(ctx, choices),
		...songsFeedbacks(ctx),
		...mediaFeedbacks(ctx, choices),
		...tracksFeedbacks(ctx),
		...timerFeedbacks(ctx, choices),
		...audioFeedbacks(ctx, choices),
		...systemFeedbacks(ctx, choices),
		...roomFeedbacks(ctx, choices),
		...drawFeedbacks(ctx, choices),
	}
}

/** Which feedbacks read which part of the state, so a change rechecks only those. */
const READS: Record<Aspect, FeedbackId[]> = {
	slide: [
		'live',
		'deck_live',
		'slide_number',
		'section_live',
		'show_value',
		'service_item_live',
		'song_key_is',
		'song_arrangement_is',
		'song_value',
	],
	next: ['show_value'],
	sections: ['section_live', 'section_value'],
	layers: ['live'],
	overlays: ['live', 'overlay_live'],
	alert: ['live', 'alert_showing'],
	service: ['show_value', 'service_item_live', 'song_key_is', 'song_arrangement_is', 'song_value'],
	confidence: ['confidence_layout'],
	timers: ['timer_state', 'timer_value'],
	music: ['live', 'music_playing', 'music_paused'],
	transport: ['video_playing', 'video_value'],
	outputs: ['output_preset_active'],
	scheduler: ['scheduler_on', 'trigger_enabled'],
	timecode: [
		'timeline_playing',
		'tracks_section_is',
		'tracks_state',
		'tracks_value',
		'tracks_section_value',
		'timeline_row_muted',
	],
	lock: ['lock_on', 'updates_waiting'],
	follow: ['follow_role'],
	midi: ['midi_device_on'],
	videoInputs: ['live', 'video_input_live'],
	mixer: [
		'input_on_air',
		'input_muted',
		'mix_muted',
		'output_muted',
		'input_value',
		'mix_value',
		'output_value',
		'input_meter',
		'mix_meter',
		'output_meter',
		'track_muted',
		'track_value',
		'track_meter',
		'app_muted',
		'app_value',
		'app_meter',
		'player_muted',
		'player_value',
		'player_meter',
		'device_muted',
		'device_value',
		'device_meter',
	],
	meters: ['input_meter', 'mix_meter', 'output_meter', 'track_meter', 'app_meter', 'player_meter', 'device_meter'],
	capture: ['recording', 'streaming', 'capture_value'],
	serviceTracking: ['service_state', 'service_item_state', 'service_tracked_elsewhere'],
	runOfShow: ['service_item_live', 'service_item_value', 'song_key_is', 'song_arrangement_is', 'song_value'],
	transitions: ['transition_is'],
	links: ['osc_device_is', 'rosstalk_device_is'],
	library: [],
	pictures: ['slide_picture'],
	health: ['not_responding'],
	draw: [
		'draw_enabled',
		'draw_preset_active',
		'draw_preset_missing',
		'draw_eraser_on',
		'draw_zoomed',
		'draw_has_drawing',
		'draw_color_is',
		'draw_brush_is',
		'draw_setting_on',
		'draw_all_screens',
		'draw_notes_open',
		'draw_keep_on',
		'draw_tools_shown',
		'draw_palette_is',
		'draw_palette_color_in_hand',
		'draw_notes_side_is',
		'draw_timer_is',
		'draw_timer_take_over_is',
		'draw_value',
		'draw_palette_color_value',
	],
}

/** The feedbacks to recheck after these parts of the state changed. */
export function feedbacksFor(aspects: Iterable<Aspect>): FeedbackId[] {
	const ids = new Set<FeedbackId>()
	for (const aspect of aspects) {
		for (const id of READS[aspect]) ids.add(id)
	}
	return [...ids]
}

/** The feedbacks whose answer moves with the clock, rechecked once a second while something runs. */
export const CLOCK_FEEDBACKS: FeedbackId[] = [
	'timer_state',
	'timer_value',
	'video_value',
	'capture_value',
	'tracks_value',
]
