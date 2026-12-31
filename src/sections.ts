import type { TimecodeTimeline, TrackSection } from './api/types.js'
import { timelinePosition } from './time.js'

/** A section's name as it is compared: letters and digits only, and Chorus 1 is the same as Chorus. */
function plain(name: string): string {
	return name
		.normalize('NFKD')
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]/gu, '')
		.replace(/(\p{L})1$/u, '$1')
}

/** Whether two names mean the same section, the way MxU Slides finds one for a button. */
export function sameSection(one: string | undefined, other: string | undefined): boolean {
	const wanted = plain(one ?? '')
	return wanted !== '' && wanted === plain(other ?? '')
}

/** The section the tracks are in: the one playing, or the one the playhead rests in while they are paused. */
export function trackSection(timeline: TimecodeTimeline | undefined, now: number): TrackSection | undefined {
	const sections = timeline?.sections
	if (!timeline || !sections?.length) return undefined
	if (timeline.playing) return sections.find((section) => section.id === timeline.playing)
	const position = timelinePosition(timeline, now)
	return sections.find((section) => position >= section.start && position < section.end)
}

/** The section that plays when this one ends: the one picked, the loop, or the one after it. */
export function nextTrackSection(timeline: TimecodeTimeline | undefined, now: number): TrackSection | undefined {
	const sections = timeline?.sections
	if (!timeline || !sections?.length) return undefined
	const next = timeline.pick ?? timeline.next
	if (next) return sections.find((section) => section.id === next)
	const current = trackSection(timeline, now)
	return current ? sections[sections.indexOf(current) + 1] : undefined
}
