/* eslint-disable @typescript-eslint/no-floating-promises -- the node:test runner awaits describe() and it() itself */
// The service: its items and timing, and the key, arrangement and timeline rows of its songs.
import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import { transposed } from '../actions/songs.js'
import { rig, until, type Rig } from './harness.js'

let current: Rig | undefined

async function connect(...args: Parameters<typeof rig>): Promise<Rig> {
	current = await rig(...args)
	await until(() => current?.controller.state.runOfShow !== undefined || args[0]?.apiVersion === '1.0', 'the items')
	await current.settle()
	return current
}

afterEach(async () => {
	await current?.close()
	current = undefined
})

const ITEM = { by: 'position', position: 1, name: '', item: '' }
const at = (position: number): typeof ITEM => ({ ...ITEM, position })
const named = (name: string): typeof ITEM => ({ ...ITEM, by: 'name', name })
const chosen = (item: string): typeof ITEM => ({ ...ITEM, by: 'item', item })

describe('service items', () => {
	it('counts them as a person would, without headers, and keeps none of their slides', async () => {
		const { controller, host, feedback } = await connect()
		assert.deepEqual(
			controller.state.serviceItems().map((item) => item.name),
			['Welcome', 'Goodness of God', 'Announcements', 'Sermon: Hope'],
		)
		assert.doesNotMatch(JSON.stringify(controller.state.runOfShow), /slides/)
		assert.equal(host.values.service_item_1_name, 'Welcome')
		assert.equal(host.values.service_item_4_name, 'Sermon: Hope')
		assert.equal(host.values.service_item_5_name, '')
		const value = async (position: number, field: string): Promise<unknown> =>
			feedback('service_item_value', { position, field })
		assert.equal(await value(2, 'name'), 'Goodness of God')
		assert.equal(await value(2, 'color'), 0xbf5af2)
		assert.equal(await value(1, 'color'), 0xffd60a, 'an item with no color lights in the color of Service')
		assert.equal(await value(1, 'ink'), 0x0b0b0b)
		assert.equal(await value(9, 'name'), '')
	})

	it('goes to one by position, by name, or chosen from the list', async () => {
		const { fake, press, feedback, host } = await connect()
		const body = (): unknown => fake.lastBody('/v1/show/service-item')
		assert.equal(await feedback('service_item_live', at(2)), true)
		await press('service_item_goto', at(4))
		assert.deepEqual(body(), { serviceItemId: 'item-3', serviceId: 'service-sunday' })
		assert.equal(host.values.current_item, 'Sermon: Hope')
		assert.equal(await feedback('service_item_live', at(4)), true)
		assert.equal(await feedback('service_item_live', at(2)), false)
		await press('service_item_goto', named(' goodness of god '))
		assert.deepEqual(body(), { serviceItemId: 'item-song-1', serviceId: 'service-sunday' })
		assert.equal(await feedback('service_item_live', named('Goodness of God')), true)
		await press('service_item_goto', chosen('item-3'))
		assert.deepEqual(body(), { serviceItemId: 'item-3', serviceId: 'service-sunday' })
		assert.equal(await feedback('service_item_live', chosen('item-3')), true)
		assert.deepEqual(host.problems(), [])

		const sent = fake.commands().length
		await press('service_item_goto', at(9))
		assert.match(host.problems().at(-1) ?? '', /Go to item: the service has no such item/)
		await press('service_item_goto', chosen(''))
		assert.equal(host.problems().length, 2)
		assert.equal(fake.commands().length, sent)
	})

	it('leaves the id of the service out for a Slides that does not take it', async () => {
		const { fake, press } = await connect({ tracks: false })
		await press('service_item_goto', at(4))
		assert.deepEqual(fake.lastBody('/v1/show/service-item'), { serviceItemId: 'item-3' })
	})

	it('reads the items again for another service, and when the library changes', async () => {
		const { fake, host } = await connect()
		fake.currentServiceId = 'service-wednesday'
		fake.rows = [{ id: 'wed-1', name: 'Prayer', kind: 'presentation' }]
		fake.push('show')
		await until(() => host.values.service_item_1_name === 'Prayer', 'the items of the other service')
		assert.equal(host.values.service_item_2_name, '')
		fake.rows = [{ id: 'wed-1', name: 'Prayer and Worship', kind: 'presentation' }]
		fake.push('library')
		await until(() => host.values.service_item_1_name === 'Prayer and Worship', 'the renamed item')
	})

	it('asks a 1.0 Slides for none of it', async () => {
		const { fake, press, host } = await connect({ apiVersion: '1.0' })
		assert.equal(
			fake.requests.some((request) => /show\/service$|transitions|osc|rosstalk/.test(request.path)),
			false,
		)
		await press('service_item_goto', at(1))
		assert.match(host.problems().at(-1) ?? '', /newer MxU Slides/)
	})

	it('picks a song to play next', async () => {
		const { fake, press, host } = await connect()
		await press('tracks_song', named('Sermon: Hope'))
		assert.deepEqual(fake.lastBody('/v1/timeline'), { action: 'pickSong', serviceItemId: 'item-3' })
		await press('tracks_song', named('Nothing'))
		assert.match(host.problems().at(-1) ?? '', /no such item/)
		fake.serviceItemId = undefined
		fake.push('timecode')
		await until(() => host.values.tracks_position === '', 'no timeline')
		await press('tracks_song', at(1))
		assert.match(host.problems().at(-1) ?? '', /no song is on the timeline/)
	})

	it('says a song needs a newer Slides to be picked', async () => {
		const { press, host } = await connect({ tracks: false })
		await press('tracks_song', at(1))
		assert.match(host.problems().at(-1) ?? '', /newer MxU Slides/)
	})
})

describe('service timing', () => {
	it('starts, pauses, resumes, completes and ends', async () => {
		const { fake, press, feedback, host } = await connect()
		const item = (): unknown => fake.lastBody('/v1/service-tracking/item')
		await press('service_end')
		assert.match(host.problems().at(-1) ?? '', /no service time is live/)
		await press('service_item_timing', { action: 'pause' })
		assert.match(host.problems().at(-1) ?? '', /no item of the service is being timed/)
		host.clear()

		await press('service_start')
		assert.equal(host.values.service_time, 'Sunday 9:00 AM')
		assert.equal(host.values.service_item_state, 'running')
		await press('service_item_timing', { action: 'toggle' })
		assert.deepEqual(item(), { action: 'pause', serviceItemId: 'item-song-1' })
		assert.equal(await feedback('service_item_state', { state: 'paused' }), true)
		await press('service_item_timing', { action: 'toggle' })
		assert.deepEqual(item(), { action: 'resume', serviceItemId: 'item-song-1' })
		assert.equal(await feedback('service_item_state', { state: 'paused' }), false)
		await press('service_item_timing', { action: 'complete' })
		assert.deepEqual(item(), { action: 'complete', serviceItemId: 'item-song-1' })
		assert.equal(host.values.service_item_state, 'stopped')

		await press('service_end')
		assert.deepEqual(fake.lastBody('/v1/service-tracking/end'), { timeId: 'time-9' })
		assert.equal(await feedback('service_state', { state: 'ended' }), true)
		assert.deepEqual(host.problems(), [])
	})

	it('takes the timing over from another computer', async () => {
		const { fake, press, feedback, host } = await connect()
		fake.serviceTracking = { ...fake.serviceTracking, trackedBy: { name: 'Lobby Mac', thisComputer: false } }
		await press('service_start')
		assert.equal(host.values.service_tracked_by, 'Lobby Mac')
		assert.equal(await feedback('service_tracked_elsewhere'), true)
		await press('service_take_over')
		assert.deepEqual(fake.lastBody('/v1/service-tracking/take-over'), { timeId: 'time-9' })
		assert.equal(await feedback('service_tracked_elsewhere'), false)
	})
})

describe('songs', () => {
	it('moves the key up and down, sets it, and goes back to the original', async () => {
		const { fake, press, feedback, host } = await connect()
		const key = async (action: string, to = 'C'): Promise<unknown> => {
			await press('song_key', { action, key: to })
			return fake.lastBody('/v1/presentations/deck-goodness/key')
		}
		assert.equal(host.values.song_key, 'B')
		assert.deepEqual(await key('up'), { key: 'C' })
		await until(() => host.values.song_key === 'C', 'the new key')
		assert.equal(host.values.song_key_written, 'B')
		assert.equal(await feedback('song_key_is', { key: 'C' }), true)
		assert.equal(await feedback('song_value', { field: 'key' }), 'C')
		assert.equal(await feedback('song_value', { field: 'written_key' }), 'B')
		assert.deepEqual(await key('down'), { key: 'B' })
		await until(() => host.values.song_key === 'B', 'back down')
		assert.deepEqual(await key('set', 'Eb'), { key: 'Eb' })
		await until(() => host.values.song_key === 'Eb', 'Eb')
		assert.deepEqual(await key('original'), { key: null })
		await until(() => host.values.song_key === 'B', 'the original')
		assert.deepEqual(host.problems(), [])
	})

	it('follows a key picked in MxU Slides itself', async () => {
		const { fake, press, host, settle } = await connect()
		const song = fake.rows[2].presentation
		assert.ok(song)
		song.musicKey = undefined
		fake.saveService()
		await until(() => host.values.song_key === '', 'a song with no key')
		song.displayKey = 'D'
		fake.saveService()
		await until(() => host.values.song_key === 'D', 'the key picked in Slides')
		await press('song_key', { action: 'up', key: 'C' })
		assert.deepEqual(fake.lastBody('/v1/presentations/deck-goodness/key'), { key: 'Eb' })
		await until(() => host.values.song_key === 'Eb', 'a half step up')
		assert.deepEqual(host.problems(), [])

		await settle()
		await new Promise((resolve) => setTimeout(resolve, 500))
		const reads = (): number => fake.requests.filter((request) => request.path === '/v1/show/service').length
		const before = reads()
		fake.push('services')
		await new Promise((resolve) => setTimeout(resolve, 500))
		assert.equal(reads(), before, 'nothing was saved, so nothing is read')
	})

	it('keeps a minor song minor', async () => {
		assert.equal(transposed('Am', 1), 'Bbm')
		assert.equal(transposed('C', -1), 'B')
		assert.equal(transposed('H', 1), undefined)
		const { fake, press, host } = await connect()
		const song = fake.rows[2].presentation
		assert.ok(song)
		song.musicKey = 'Am'
		fake.push('library')
		await until(() => host.values.song_key === 'Am', 'the minor key')
		await press('song_key', { action: 'set', key: 'D' })
		assert.deepEqual(fake.lastBody('/v1/presentations/deck-goodness/key'), { key: 'Dm' })
	})

	it('says so when the song has no key to move, or no song is up', async () => {
		const { fake, press, feedback, host } = await connect()
		await press('service_item_goto', at(4))
		await press('song_key', { action: 'up', key: 'C' })
		assert.match(host.problems().at(-1) ?? '', /the song has no key yet/)
		await press('service_item_goto', at(1))
		const sent = fake.commands().length
		await press('song_key', { action: 'original', key: 'C' })
		assert.match(host.problems().at(-1) ?? '', /no song is up/)
		await press('song_arrangement', { name: '', unsaved: 'keep' })
		assert.match(host.problems().at(-1) ?? '', /no song of the service is up/)
		assert.equal(fake.commands().length, sent)
		assert.equal(host.values.song_key, '')
		assert.equal(await feedback('song_value', { field: 'arrangement' }), '')
	})

	it('plays another arrangement by its name', async () => {
		const { fake, press, feedback, host } = await connect()
		const path = '/v1/services/service-sunday/items/item-song-1/arrangement'
		assert.equal(host.values.song_arrangement, 'Default')
		await press('song_arrangement', { name: 'youth night', unsaved: 'keep' })
		assert.deepEqual(fake.lastBody(path), { arrangementId: 'arr-youth' })
		await until(() => host.values.song_arrangement === 'Youth Night', 'the arrangement')
		assert.equal(await feedback('song_arrangement_is', { name: 'Youth night' }), true)
		assert.equal(await feedback('song_arrangement_is', { name: '' }), false)

		fake.unsavedArrangement = true
		await press('song_arrangement', { name: '', unsaved: 'keep' })
		assert.match(host.problems().at(-1) ?? '', /moved and not saved/)
		await press('song_arrangement', { name: '', unsaved: 'discard' })
		assert.deepEqual(fake.lastBody(path), { arrangementId: null, unsavedChanges: 'discard' })
		await until(() => host.values.song_arrangement === 'Default', 'the default')
		assert.equal(await feedback('song_arrangement_is', { name: '' }), true)
		await press('song_arrangement', { name: 'Acoustic', unsaved: 'keep' })
		assert.match(host.problems().at(-1) ?? '', /no arrangement called "Acoustic"/)
	})

	it('mutes a row of the timeline and lights for it', async () => {
		const { fake, press, feedback, host } = await connect()
		const path = '/v1/presentations/deck-goodness/timeline/rows/audio/muted'
		await press('timeline_row_mute', { row: 'audio', mode: 'toggle' })
		assert.deepEqual(fake.lastBody(path), { muted: true })
		assert.equal(await feedback('timeline_row_muted', { row: 'audio' }), true)
		assert.equal(await feedback('timeline_row_muted', { row: 'slide' }), false)
		await press('timeline_row_mute', { row: 'audio', mode: 'toggle' })
		assert.deepEqual(fake.lastBody(path), { muted: false })
		assert.equal(await feedback('timeline_row_muted', { row: 'audio' }), false)
		fake.deck = undefined
		fake.push('timecode')
		await until(() => current?.controller.state.timecode?.mutedRows === undefined, 'no song')
		await press('timeline_row_mute', { row: 'audio', mode: 'on' })
		assert.match(host.problems().at(-1) ?? '', /no song is on the timeline/)
	})
})
