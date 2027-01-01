/* eslint-disable @typescript-eslint/no-floating-promises -- the node:test runner awaits describe() and it() itself */
import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import type { TimecodeTimeline } from '../api/types.js'
import { nextTrackSection, sameSection, trackSection } from '../sections.js'
import { timelinePosition } from '../time.js'
import { rig, until, type Rig } from './harness.js'

let current: Rig | undefined

async function connect(...args: Parameters<typeof rig>): Promise<Rig> {
	current = await rig(...args)
	return current
}

afterEach(async () => {
	await current?.close()
	current = undefined
})

describe('section names', () => {
	it('match the way MxU Slides matches them', () => {
		assert.equal(sameSection('Pre-Chorus', 'pre chorus'), true)
		assert.equal(sameSection('Chorus 1', 'Chorus'), true)
		assert.equal(sameSection('Chorus', 'CHORUS 1'), true)
		assert.equal(sameSection('Chorus 2', 'Chorus'), false)
		assert.equal(sameSection('Verse 11', 'Verse 1'), false)
		assert.equal(sameSection('Estribillo', 'estribillo'), true)
		assert.equal(sameSection('', ''), false)
		assert.equal(sameSection(undefined, 'Chorus'), false)
	})
})

describe('the playhead', () => {
	const now = Date.parse('2026-11-15T15:00:10.000Z')
	const timeline: TimecodeTimeline = {
		serviceItemId: 'item',
		position: 5,
		anchoredAt: '2026-11-15T15:00:00Z',
		anchoredAtMs: now - 10_000,
		running: true,
		length: 30,
		sections: [
			{ id: 'a', name: 'Intro', start: 0, end: 10 },
			{ id: 'b', name: 'Verse', start: 10, end: 20 },
			{ id: 'c', name: 'Chorus', start: 20, end: 30 },
		],
	}

	it('counts on from its anchor, and stops at the end of the song', () => {
		assert.equal(timelinePosition(timeline, now), 15)
		assert.equal(timelinePosition(timeline, now + 60_000), 30)
		assert.equal(timelinePosition({ ...timeline, running: false }, now), 5)
		assert.equal(timelinePosition({ ...timeline, anchoredAtMs: undefined }, now), 14.5, 'from a whole-second anchor')
		assert.equal(timelinePosition({ ...timeline, length: 0 }, now + 60_000), 75)
	})

	it('knows its section and the one that follows, from Slides or from where it rests', () => {
		assert.equal(trackSection({ ...timeline, playing: 'c' }, now)?.id, 'c')
		assert.equal(trackSection(timeline, now)?.id, 'b')
		assert.equal(trackSection({ ...timeline, sections: [] }, now), undefined)
		assert.equal(trackSection(undefined, now), undefined)
		assert.equal(nextTrackSection({ ...timeline, next: 'a' }, now)?.id, 'a')
		assert.equal(nextTrackSection({ ...timeline, next: 'a', pick: 'c' }, now)?.id, 'c')
		assert.equal(nextTrackSection(timeline, now)?.id, 'c')
		assert.equal(nextTrackSection({ ...timeline, position: 25 }, now)?.id, undefined)
		assert.equal(nextTrackSection(undefined, now), undefined)
	})
})

describe('tracks', () => {
	const at = (position: number): { by: string; position: number; name: string } => ({
		by: 'position',
		position,
		name: '',
	})
	const named = (name: string): { by: string; position: number; name: string } => ({ by: 'name', position: 1, name })

	it('plays, pauses, rewinds and seeks the timeline', async () => {
		const { fake, press, feedback, host } = await connect()
		await press('timeline', { action: 'toggle', seconds: '0' })
		assert.deepEqual(fake.lastBody('/v1/timeline'), { action: 'play' })
		assert.equal(await feedback('timeline_playing'), true)
		assert.equal(host.values.tracks_playing, true)
		await press('timeline', { action: 'toggle', seconds: '0' })
		assert.deepEqual(fake.lastBody('/v1/timeline'), { action: 'stop' })
		assert.equal(host.values.tracks_playing, false)
		await press('timeline', { action: 'seek', seconds: '1:15' })
		assert.deepEqual(fake.lastBody('/v1/timeline'), { action: 'seek', seconds: 75 })
		assert.equal(await feedback('tracks_value', { field: 'position' }), '1:15')
		assert.equal(await feedback('tracks_value', { field: 'section' }), 'Verse 2')
		await press('timeline', { action: 'seek', seconds: 'later' })
		assert.match(host.problems().at(-1) ?? '', /"later" is not a time/)
	})

	it('reads the song, its sections and the time left', async () => {
		const { press, feedback, host } = await connect()
		await press('timeline', { action: 'seek', seconds: '45' })
		assert.equal(host.values.tracks_song, 'Goodness of God')
		assert.equal(host.values.tracks_section, 'Chorus')
		assert.equal(host.values.tracks_next_section, 'Verse 2')
		assert.equal(host.values.tracks_section_remaining, '-0:25')
		assert.equal(host.values.tracks_position, '0:45')
		assert.equal(host.values.tracks_remaining, '-3:15')
		assert.equal(host.values.tracks_section_6_name, 'Bridge')
		assert.equal(host.values.tracks_section_12_name, '')
		const value = async (field: string): Promise<unknown> => feedback('tracks_value', { field })
		assert.equal(await value('song'), 'Goodness of God')
		assert.equal(await value('section_color'), 0xcc004e)
		assert.equal(await value('section_ink'), 0xffffff, 'light letters on a dark color')
		assert.equal(await value('next_section'), 'Verse 2')
		assert.equal(await value('next_section_color'), 0x0067cc)
		assert.equal(await value('next_section_ink'), 0xffffff)
		assert.equal(await value('section_remaining'), '-0:25')
		assert.equal(await value('remaining'), '-3:15')
		assert.equal(await value('progress'), 0.188)
		assert.equal(await feedback('tracks_section_value', { position: 1, field: 'name' }), 'Intro')
		assert.equal(await feedback('tracks_section_value', { position: 1, field: 'color' }), 0xb3a724)
		assert.equal(await feedback('tracks_section_value', { position: 9, field: 'name' }), '')
	})

	it('counts the time left while the song plays', async () => {
		const { press, host } = await connect()
		await press('timeline', { action: 'play', seconds: '0' })
		const before = host.values.tracks_remaining
		host.clear()
		await until(
			() => host.checks.some((ids) => ids.includes('tracks_value') && ids.includes('timer_value')),
			'the clock',
		)
		await until(() => host.values.tracks_remaining !== before, 'a second on the song')
	})

	it('plays a section next, by position or by name, and jumps', async () => {
		const { fake, press, feedback } = await connect()
		const is = async (section: object, state: string): Promise<unknown> =>
			feedback('tracks_section_is', { ...section, state })
		await press('timeline', { action: 'play', seconds: '0' })
		assert.equal(await is(at(1), 'playing'), true)
		assert.equal(await is(at(2), 'next'), true)
		assert.equal(await is(at(2), 'picked'), false)

		await press('tracks_section', { ...at(6), when: 'next' })
		assert.deepEqual(fake.lastBody('/v1/timeline'), { action: 'pick', section: 't-br' })
		assert.equal(await is(at(6), 'picked'), true)
		assert.equal(await is(named('bridge'), 'next'), true)
		assert.equal(await feedback('tracks_state', { state: 'picked' }), true)
		await press('tracks_control', { action: 'unpick' })
		assert.equal(await feedback('tracks_state', { state: 'picked' }), false)

		await press('tracks_section', { ...named('Chorus 1'), when: 'next' })
		assert.deepEqual(fake.lastBody('/v1/sections/tracks'), { name: 'Chorus 1' })
		assert.equal(await is(at(3), 'picked'), true, 'the first Chorus coming up')
		await press('tracks_control', { action: 'jumpNow' })
		assert.equal(await is(named('Chorus'), 'playing'), true)
		assert.equal(await is(at(3), 'playing'), true)
		assert.equal(await is(at(5), 'playing'), false, 'the second Chorus is not the one playing')

		await press('tracks_section', { ...at(7), when: 'now' })
		assert.deepEqual(fake.lastBody('/v1/timeline'), { action: 'jumpNow', section: 't-out' })
		assert.equal(await is(at(7), 'playing'), true)
		await press('tracks_section', { ...named('Bridge'), when: 'now' })
		assert.deepEqual(fake.lastBody('/v1/timeline'), { action: 'jumpNow' })
		assert.equal(await is(at(6), 'playing'), true)
	})

	it('goes to the next section now, picked or not', async () => {
		const { fake, press, feedback, host } = await connect()
		const section = async (): Promise<unknown> => feedback('tracks_value', { field: 'section' })
		await press('tracks_control', { action: 'nextSection' })
		assert.deepEqual(fake.lastBody('/v1/timeline'), { action: 'pick', section: 't-v1' }, 'paused, the playhead moves')
		assert.equal(await section(), 'Verse 1')
		await press('timeline', { action: 'play', seconds: '0' })
		await press('tracks_control', { action: 'nextSection' })
		assert.deepEqual(fake.lastBody('/v1/timeline'), { action: 'jumpNow', section: 't-ch' })
		assert.equal(await section(), 'Chorus')
		await press('tracks_section', { ...at(7), when: 'next' })
		await press('tracks_control', { action: 'nextSection' })
		assert.deepEqual(fake.lastBody('/v1/timeline'), { action: 'jumpNow', section: 't-out' }, 'the one that was picked')
		assert.equal(await section(), 'Outro')
		await press('tracks_control', { action: 'nextSection' })
		assert.match(host.problems().at(-1) ?? '', /this is the last section of the song/)
	})

	it('moves the playhead while paused, without a jump', async () => {
		const { fake, press, feedback } = await connect()
		await press('tracks_section', { ...named('Bridge'), when: 'now' })
		assert.equal(fake.commands().at(-1), 'POST /v1/sections/tracks')
		assert.equal(await feedback('tracks_value', { field: 'section' }), 'Bridge')
		await press('tracks_section', { ...at(2), when: 'now' })
		assert.deepEqual(fake.lastBody('/v1/timeline'), { action: 'pick', section: 't-v1' })
		assert.equal(await feedback('tracks_value', { field: 'section' }), 'Verse 1')
	})

	it('loops, fades and goes to the next song', async () => {
		const { fake, press, feedback, host } = await connect()
		const is = async (state: string): Promise<unknown> => feedback('tracks_state', { state })
		assert.equal(await is('open'), true)
		await press('timeline', { action: 'play', seconds: '0' })
		await press('tracks_loop', { mode: 'toggle' })
		assert.deepEqual(fake.lastBody('/v1/timeline'), { action: 'loop', on: true })
		assert.equal(await is('loop'), true)
		assert.equal(host.values.tracks_loop, true)
		assert.equal(host.values.tracks_next_section, 'Intro')
		await press('tracks_loop', { mode: 'toggle' })
		assert.equal(await is('loop'), false)
		await press('tracks_control', { action: 'fadeOut' })
		assert.equal(await is('fading_out'), true)
		await press('tracks_control', { action: 'cancelFade' })
		assert.equal(await is('fading_out'), false)
		await press('tracks_control', { action: 'fadeIn' })
		assert.equal(await is('fading_in'), true)
		await press('tracks_control', { action: 'next' })
		assert.equal(host.values.tracks_song, 'Announcements')
		fake.itemIndex = 3
		await press('tracks_control', { action: 'next' })
		assert.match(host.problems().at(-1) ?? '', /Next Song: No song with a timeline comes after this one/)
		await press('tracks_control', { action: 'jumpNow' })
		assert.match(host.problems().at(-1) ?? '', /Pick a section first/)
		await press('tracks_section', { ...at(9), when: 'next' })
		assert.match(host.problems().at(-1) ?? '', /the song has no such section/)
		await press('tracks_section', { ...named('Tag'), when: 'next' })
		assert.match(host.problems().at(-1) ?? '', /The song has no such section/)
	})

	it('finds sections itself on a Slides that has tracks but no section buttons', async () => {
		const { fake, controller, press, host } = await connect({ tracks: false })
		const timeline = { serviceItemId: 'x', position: 0, anchoredAt: '', running: true, length: 60 }
		const sections = [{ id: 'one', name: 'Chorus', start: 0, end: 60 }]
		controller.state.apply('timecode', { ...fake.timecode, timeline: { ...timeline, sections } })
		await press('tracks_section', { ...named('Chorus 1'), when: 'now' })
		assert.deepEqual(
			fake.commands().slice(-2),
			['POST /v1/sections/tracks', 'POST /v1/timeline'],
			'the refused pick ends the press',
		)
		assert.deepEqual(fake.lastBody('/v1/timeline'), { action: 'pick', section: 'one' })
		await press('tracks_control', { action: 'next' })
		assert.match(host.problems().at(-1) ?? '', /Next Song needs a newer MxU Slides/)
	})

	it('says so when no song with tracks is open', async () => {
		const { fake, press, feedback, host } = await connect({ tracks: false })
		const before = fake.commands().length
		for (const [action, options] of [
			['tracks_section', { ...at(1), when: 'next' }],
			['tracks_control', { action: 'fadeOut' }],
			['tracks_loop', { mode: 'on' }],
		] as const) {
			await press(action, options)
			assert.match(host.problems().at(-1) ?? '', /no song with tracks is open/, action)
		}
		assert.equal(fake.commands().length, before)
		assert.equal(await feedback('tracks_state', { state: 'open' }), false)
		assert.equal(host.values.tracks_section, '')
		assert.equal(host.values.tracks_loop, '')
		fake.serviceItemId = undefined
		fake.push('timecode')
		await until(() => host.values.tracks_position === '', 'no timeline')
		assert.equal(await feedback('tracks_value', { field: 'song' }), '')
		assert.equal(await feedback('tracks_value', { field: 'progress' }), 0)
		assert.equal(await feedback('tracks_value', { field: 'section' }), '')
		await press('tracks_control', { action: 'next' })
		assert.match(host.problems().at(-1) ?? '', /no song is on the timeline/)
	})

	it('goes to the slides of a section by name, the next time it comes up', async () => {
		const { fake, press, feedback, host } = await connect()
		const by = named('chorus 1')
		assert.equal(await feedback('section_live', by), true)
		assert.equal(host.values.slide_number, 3)
		await press('section_goto', by)
		assert.deepEqual(fake.lastBody('/v1/sections/slides'), { name: 'chorus 1' })
		assert.equal(host.values.slide_number, 7, 'from inside the first Chorus, the second')
		await press('section_goto', named('Tag'))
		assert.match(host.problems().at(-1) ?? '', /The song has no such section/)
	})

	it('has a button for every group, for the slides and for the tracks', async () => {
		const { host } = await connect()
		await until(() => 'tracks_group_blank' in host.presets, 'the groups')
		for (const id of ['verse_1', 'chorus', 'bridge', 'blank']) {
			assert.ok(`section_group_${id}` in host.presets, id)
			assert.ok(`tracks_group_${id}` in host.presets, id)
		}
	})

	it('has one button for two groups Slides takes for the same section', async () => {
		const { controller } = await connect()
		controller.state.applyGroups([
			{ name: 'Pre-Chorus', colorHex: '#111111' },
			{ name: 'PreChorus', colorHex: '#222222' },
			{ name: 'Tag', colorHex: '#333333' },
		])
		assert.deepEqual(controller.state.groups, [
			{ name: 'Pre-Chorus', colorHex: '#111111' },
			{ name: 'Tag', colorHex: '#333333' },
		])
	})
})
