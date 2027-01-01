/* eslint-disable @typescript-eslint/no-floating-promises -- the node:test runner awaits describe() and it() itself */
import { InstanceStatus } from '@companion-module/base'
import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import { SlidesController } from '../controller.js'
import type { FakeSlides } from './fake-slides.js'
import { rig, sleep, TestHost, TIMING, until, type Rig } from './harness.js'

let open: Rig | undefined

async function connect(...args: Parameters<typeof rig>): Promise<Rig> {
	open = await rig(...args)
	return open
}

afterEach(async () => {
	await open?.close()
	open = undefined
})

describe('connecting', () => {
	it('is ready with the whole state of a 1.1 Slides, read from the subscription', async () => {
		const { host, controller, fake } = await connect()
		assert.equal(host.status, InstanceStatus.Ok)
		assert.equal(controller.state.timers.length, 3)
		assert.equal(controller.state.inputs.length, 4)
		assert.equal(controller.state.audioOutputs.length, 2)
		assert.equal(controller.state.combos.length, 3)
		assert.equal(controller.state.serviceTracking?.state, 'preService')
		assert.equal(controller.state.capture?.recording.active, false)
		const reads = fake.requests.filter((request) => request.method === 'GET').map((request) => request.path)
		for (const pushed of ['/v1/status', '/v1/timers', '/v1/audio/mixer', '/v1/capture', '/v1/outputs']) {
			assert.equal(reads.includes(pushed), false, `${pushed} came with the subscription`)
		}
		assert.equal(reads.includes('/v1/show/lock'), true, 'state without a topic is read once')
	})

	it('logs an exchange that failed as an error, where a refusal is a warning', async () => {
		const { fake, press, host } = await connect()
		fake.silence(true)
		await press('clear_all', {})
		const line = host.logs.find((one) => /Clear All: MxU Slides did not answer in time/.test(one.message))
		assert.equal(line?.level, 'error')
	})

	it('reads each topic once from a 1.0 Slides, which sends nothing on subscribe', async () => {
		const { host, controller, fake } = await connect({ apiVersion: '1.0' })
		assert.equal(host.status, InstanceStatus.Ok)
		assert.equal(controller.state.timers.length, 3)
		assert.equal(controller.state.inputs.length, 4)
		assert.equal(controller.state.mixes.length, 2)
		assert.equal(controller.state.audioOutputs.length, 0)
		assert.equal(controller.state.capture, undefined)
		const reads = fake.requests.filter((request) => request.method === 'GET').map((request) => request.path)
		assert.equal(reads.filter((path) => path === '/v1/status').length, 1)
		assert.equal(reads.includes('/v1/capture'), false)
		assert.equal(reads.includes('/v1/action-combos'), false)
	})

	it('never reads on a timer: a quiet Slides gets no requests at all', async () => {
		const { fake } = await connect()
		const before = fake.requests.length
		await sleep(600)
		assert.equal(fake.requests.length, before)
	})

	it('asks for a configuration before it tries anything', async () => {
		const host = new TestHost()
		const controller = new SlidesController(host, TIMING)
		controller.start({}, {})
		assert.equal(host.status, InstanceStatus.BadConfig)
		controller.restart({ host: '127.0.0.1', port: 6980 }, {})
		assert.equal(host.status, InstanceStatus.BadConfig)
		assert.match(host.statuses.at(-1)?.message ?? '', /API key/)
		controller.stop()
	})

	it('says when the key is wrong, and when it can only view', async () => {
		const view = await connect({ scope: 'view' })
		assert.equal(view.host.status, InstanceStatus.InsufficientPermissions)
		await view.press('clear_all')
		assert.match(view.host.problems().at(-1) ?? '', /Clear All: .*control scope.*Operate key/)

		const host = new TestHost()
		const controller = new SlidesController(host, TIMING)
		controller.start({ host: '127.0.0.1', port: view.fake.port }, { apiKey: 'mxu_wrong' })
		await until(() => host.status === InstanceStatus.AuthenticationFailure, 'the key refused')
		controller.stop()
	})

	it('empties every variable and forgets the state when Slides goes away, then fills them again', async () => {
		const { fake, host, controller } = await connect()
		assert.equal(host.values.deck_name, 'Goodness of God')
		assert.equal(host.values.timer_sermon, '35:00')
		fake.dropConnections()
		await until(() => host.status === InstanceStatus.Disconnected || controller.state.info === undefined, 'disconnect')
		assert.equal(host.values.deck_name, '')
		assert.equal(host.values.timer_sermon, '')
		assert.deepEqual(
			Object.entries(host.values).filter(([, value]) => value !== ''),
			[],
		)
		await until(() => host.values.deck_name === 'Goodness of God', 'variables back')
		assert.equal(host.status, InstanceStatus.Ok)
	})

	it('warns while Slides answers but its window has frozen', async () => {
		const { fake, host, feedback } = await connect()
		fake.freeze(true)
		await until(() => host.status === InstanceStatus.UnknownWarning, 'warning')
		assert.equal(await feedback('not_responding'), true)
		await until(() => host.values.health === 'not responding', 'the health variable')
		fake.freeze(false)
		await until(() => host.status === InstanceStatus.Ok, 'ok again')
		assert.equal(await feedback('not_responding'), false)
	})

	it('stops cleanly: no socket, no timers left running', async () => {
		const { fake, controller, press } = await connect()
		await press('timer', { timer: 'timer-sermon', action: 'play' })
		controller.stop()
		await until(() => fake.connections === 0, 'socket closed')
		const before = fake.requests.length
		await sleep(300)
		assert.equal(fake.requests.length, before)
	})
})

/** A signal that aborts the moment the fake receives a request matching `method path`. */
function abortOn(fake: FakeSlides, method: string, path: RegExp): AbortSignal {
	const abort = new AbortController()
	const push = fake.requests.push.bind(fake.requests)
	fake.requests.push = (...requests) => {
		if (requests.some((request) => request.method === method && path.test(request.path))) abort.abort()
		return push(...requests)
	}
	return abort.signal
}

describe('aborted actions', () => {
	it('stops waiting and says nothing when Companion aborts a press', async () => {
		const { fake, host, press } = await connect()
		fake.silence(true)
		host.clear()
		const abort = new AbortController()
		const started = Date.now()
		setTimeout(() => abort.abort(), 20)
		await press('clear_all', {}, abort.signal)
		assert.ok(Date.now() - started < TIMING.requestTimeout, 'it did not wait for the answer')
		assert.deepEqual(host.problems(), [])
	})

	it('stops Mute All at the strip it was sending', async () => {
		const { fake, host, press } = await connect()
		host.clear()
		const signal = abortOn(fake, 'POST', /^\/v1\/audio\/outputs\//)
		await press('output_mute', { strip: 'all', mode: 'on' }, signal)
		assert.equal(fake.commands().filter((command) => command.startsWith('POST /v1/audio/outputs/')).length, 1)
		assert.deepEqual(host.problems(), [])
	})

	it('sets nothing when a MIDI or Lock toggle is aborted while it reads', async () => {
		const { fake, host, press } = await connect()
		host.clear()
		await press('midi_device', { device: 'midi-lights', mode: 'toggle' }, abortOn(fake, 'GET', /^\/v1\/midi\/devices$/))
		await press('lock', { action: 'toggle' }, abortOn(fake, 'GET', /^\/v1\/show\/lock$/))
		assert.deepEqual(
			fake.commands().filter((command) => command.includes('/midi/') || command.includes('/lock')),
			[],
		)
		assert.deepEqual(host.problems(), [])
	})
})

describe('updates', () => {
	it('rechecks only the feedbacks that read what changed', async () => {
		const { fake, host, settle } = await connect()
		host.clear()
		fake.overlays = [{ id: 'overlay-lower', name: 'Lower Third', layer: 'overlays' }]
		fake.push('show')
		await settle()
		assert.deepEqual(host.checks, [['live', 'overlay_live']])
		host.clear()
		fake.push('show')
		await settle()
		assert.deepEqual(host.checks, [], 'a push that changes nothing rechecks nothing')
		assert.deepEqual(host.valueUpdates, [])
	})

	it('sets only the variables whose value changed', async () => {
		const { fake, host, settle } = await connect()
		host.clear()
		fake.slideIndex = 3
		fake.push('show')
		await settle()
		const changed = host.valueUpdates.flat().sort()
		assert.deepEqual(
			changed,
			[
				'next_section_name',
				'next_slide_notes',
				'next_slide_text',
				'slide_name',
				'slide_notes',
				'slide_number',
				'slide_text',
				'slides_left',
			].sort(),
		)
		assert.equal(host.values.slide_number, 4)
	})

	it('rebuilds the lists when the library changes, and not when it does not', async () => {
		const { fake, host, settle } = await connect()
		const before = host.definitions
		fake.library.overlays.push({ id: 'overlay-new', name: 'Verse Reference' })
		fake.push('library')
		await until(() => 'overlay_overlay-new' in host.presets, 'the new overlay preset', 4000)
		assert.equal(host.definitions, before + 1)
		fake.push('library')
		await sleep(700)
		await settle()
		assert.equal(host.definitions, before + 1, 'an unchanged library is not redefined')
	})

	it('leaves the lists alone for meters, pictures and health, which are in no list', async () => {
		const { controller, host, settle } = await connect()
		const before = host.definitions
		controller.state.timers[1].name = 'Message'
		controller.changed(['meters', 'pictures', 'health'])
		await settle()
		assert.equal(host.definitions, before)
		controller.changed(['timers'])
		await settle()
		assert.equal(host.definitions, before + 1)
	})

	it('drops a library read still waiting when Slides goes away', async () => {
		const { fake, controller } = await connect()
		const libraryReads = (): number =>
			fake.requests.filter((request) => request.path === '/v1/library/presentations').length
		fake.push('library')
		await sleep(50)
		const before = libraryReads()
		fake.dropConnections()
		await until(() => controller.state.info === undefined, 'forgotten')
		await until(() => controller.state.info !== undefined, 'back')
		await sleep(600)
		assert.equal(libraryReads(), before + 1, 'read once on connecting again, not again for the old push')
	})

	it('counts timers itself, once a second, from the anchors', async () => {
		const { fake, host, press } = await connect()
		await press('timer', { timer: 'timer-countdown', action: 'play' })
		await until(() => host.values.timer_countdown_state === 'running', 'running')
		host.clear()
		const requests = fake.requests.length
		await until(() => host.values.timer_countdown === '4:58', 'two seconds counted', 4000)
		assert.equal(fake.requests.length, requests, 'counting asks Slides for nothing')
		assert.ok(host.checks.some((ids) => ids.includes('timer_value')))
		assert.ok(host.valueUpdates.flat().includes('timer_countdown'))
		assert.equal(host.valueUpdates.flat().includes('deck_name'), false)
	})

	it('fetches a slide picture only when its version changes, and reuses the one that was next', async () => {
		const { fake, controller, settle } = await connect({}, { pictures: true })
		await until(
			() => controller.state.pictures.live !== null && controller.state.pictures.next !== null,
			'both pictures',
		)
		const pictures = (): number => fake.requests.filter((request) => request.path.includes('/thumbnail/')).length
		assert.equal(pictures(), 2)
		fake.overlays = [{ id: 'overlay-bug', name: 'Logo Bug' }]
		fake.push('show')
		await settle()
		assert.equal(pictures(), 2, 'the same slide is not fetched again')

		const wasNext = controller.state.pictures.next
		fake.slideIndex = 3
		fake.push('show')
		await until(() => pictures() === 3, 'the new next picture')
		await settle()
		assert.equal(controller.state.pictures.live, wasNext, 'the picture that was next is the live one now')
		assert.equal(pictures(), 3, 'only the new next slide was fetched')

		fake.slideIndex = 9
		fake.push('show')
		await until(() => pictures() === 5, 'two new pictures after a jump')
		fake.deck = undefined
		fake.push('show')
		await until(() => controller.state.pictures.live === null, 'picture cleared')
	})

	it('leaves pictures and meters alone when they are switched off', async () => {
		const { fake, controller } = await connect({}, { pictures: false, meters: false })
		await sleep(250)
		assert.equal(fake.requests.filter((request) => request.path.includes('/thumbnail/')).length, 0)
		assert.deepEqual(controller.state.meters, {})
	})

	it('follows the meters about ten times a second when they are on', async () => {
		const { host, controller, feedback } = await connect({}, { meters: true })
		await until(() => Object.keys(controller.state.meters).length > 0, 'meters')
		host.clear()
		await sleep(550)
		const meterChecks = host.checks.filter((ids) => ids.includes('mix_meter'))
		assert.ok(
			meterChecks.length >= 3 && meterChecks.length <= 8,
			`rechecked ${meterChecks.length} times in half a second`,
		)
		assert.ok(host.valueUpdates.length <= 3, 'meter variables follow at an easier pace')
		const level = (await feedback('mix_meter', { strip: 'mix-stream', channel: 'left' })) as number
		assert.ok(level <= 0 && level >= -60)
		assert.equal(
			await feedback('input_meter', { strip: 'in-video', channel: 'max' }),
			-60,
			'a muted strip shows nothing',
		)
	})
})

describe('actions on today’s routes', () => {
	it('moves through slides', async () => {
		const { fake, press, feedback, host } = await connect({ apiVersion: '1.0' })
		// An older Slides sends no sections: the Current tile falls back to the presentation's name.
		assert.equal(await feedback('show_value', { field: 'label' }), 'Goodness of God')
		assert.equal(await feedback('show_value', { field: 'next_label' }), '')
		assert.equal(await feedback('slide_picture', { which: 'live' }), null)
		await press('slide_next', { skipBuilds: false })
		assert.deepEqual(fake.lastBody('/v1/show/advance'), { steps: 1, settled: false })
		await press('slide_next', { skipBuilds: true })
		assert.deepEqual(fake.lastBody('/v1/show/advance'), { steps: 1, settled: true })
		await press('slide_previous')
		assert.deepEqual(fake.lastBody('/v1/show/advance'), { steps: -1 })
		await press('slide_goto', { deck: 'live', slide: '7' })
		assert.deepEqual(fake.lastBody('/v1/show/slide'), { serviceItemId: 'item-song-1', occurrence: 6 })
		await press('slide_goto', { deck: 'deck-sermon', slide: 2 })
		assert.deepEqual(fake.lastBody('/v1/show/slide'), { presentationId: 'deck-sermon', slideIndex: 1 })
		assert.equal(host.values.slide_number, 2)
		assert.equal(host.values.deck_name, 'Sermon: Hope')
		await press('slide_goto', { deck: 'live', slide: 'x' })
		assert.match(host.problems().at(-1) ?? '', /not a slide number/)
		await press('slide_goto', { deck: 'live', slide: '99' })
		assert.match(host.problems().at(-1) ?? '', /Slide: Go to slide: Slide index 98 is out of range/)
		await press('service_select', { service: 'service-wednesday' })
		assert.equal(host.values.service_name, 'Wednesday Night')
	})

	it('clears', async () => {
		const { fake, press, feedback } = await connect({ apiVersion: '1.0' })
		assert.equal(await feedback('live', { target: 'slides' }), true)
		await press('clear', { target: 'slides' })
		assert.deepEqual(fake.lastBody('/v1/show/clear'), { function: 'slides' })
		assert.equal(await feedback('live', { target: 'slides' }), false)
		await press('clear_layer', { layer: 'overlays' })
		assert.deepEqual(fake.lastBody('/v1/show/clear'), { layer: 'overlays' })
		await press('clear_all')
		assert.equal(fake.commands().at(-1), 'POST /v1/show/clear-all')
		assert.equal(await feedback('live', { target: 'anything' }), false)
	})

	it('plays media and drives the video that is playing', async () => {
		const { fake, press, feedback, host } = await connect({ apiVersion: '1.0' })
		await press('video_transport', { target: 'any', action: 'toggle', seconds: '0' })
		assert.match(host.problems().at(-1) ?? '', /no video is playing/)
		await press('media_fire', { media: 'media-welcome' })
		assert.equal(fake.commands().at(-1), 'POST /v1/media/media-welcome/fire')
		assert.equal(await feedback('video_playing', { target: 'any' }), true)
		assert.equal(await feedback('live', { target: 'media' }), true)
		assert.equal(host.values.video_name, 'Welcome Loop')
		await press('video_transport', { target: 'any', action: 'pause', seconds: '0' })
		assert.deepEqual(fake.lastBody('/v1/transport/media-welcome'), { action: 'pause' })
		assert.equal(await feedback('video_playing', { target: 'videos' }), false)
		await press('video_transport', { target: 'any', action: 'seek', seconds: '1:30' })
		assert.deepEqual(fake.lastBody('/v1/transport/media-welcome'), { action: 'seek', position: 90 })
		await press('video_transport', { target: 'any', action: 'skip', seconds: '-10' })
		assert.deepEqual(fake.lastBody('/v1/transport/media-welcome'), { action: 'seek', position: 80 })
		await press('video_transport', { target: 'any', action: 'end', seconds: '5' })
		assert.deepEqual(fake.lastBody('/v1/transport/media-welcome'), { action: 'seek', position: 115 })
		assert.equal(await feedback('video_value', { target: 'any', field: 'remaining' }), '-0:05')
		assert.equal(await feedback('video_value', { target: 'any', field: 'name' }), 'Welcome Loop')
		await press('video_transport', { target: 'any', action: 'reset', seconds: '0' })
		assert.deepEqual(fake.lastBody('/v1/transport/media-welcome'), { action: 'reset' })
	})

	it('shows and hides overlays and alerts', async () => {
		const { fake, press, feedback, host } = await connect({ apiVersion: '1.0' })
		await press('overlay', { overlay: 'overlay-lower', mode: 'toggle' })
		assert.equal(fake.commands().at(-1), 'POST /v1/overlays/overlay-lower/fire', 'toggle works on 1.0 from the state')
		assert.equal(await feedback('overlay_live', { overlay: 'overlay-lower' }), true)
		assert.equal(await feedback('overlay_live', { overlay: 'any' }), true)
		assert.equal(await feedback('overlay_live', { overlay: 'overlay-bug' }), false)
		await press('overlay', { overlay: 'overlay-lower', mode: 'toggle' })
		assert.equal(fake.commands().at(-1), 'POST /v1/overlays/overlay-lower/dismiss')
		await press('overlay', { overlay: 'overlay-bug', mode: 'show' })
		await press('overlay', { overlay: 'overlay-bug', mode: 'hide' })
		assert.equal(await feedback('overlay_live', { overlay: 'any' }), false)

		await press('alert_preset', { preset: 'alert-nursery', tokens: 'number=214, room = B' })
		assert.deepEqual(fake.lastBody('/v1/alerts/fire'), {
			presetId: 'alert-nursery',
			tokens: { number: '214', room: 'B' },
		})
		assert.equal(await feedback('alert_showing', { match: 'any', preset: '', text: '' }), true)
		assert.equal(await feedback('alert_showing', { match: 'preset', preset: 'alert-nursery', text: '' }), true)
		assert.equal(await feedback('alert_showing', { match: 'preset', preset: 'alert-wrap', text: '' }), false)
		assert.equal(await feedback('alert_showing', { match: 'text', preset: '', text: '214' }), true)
		assert.equal(host.values.alert_text, 'Nursery 214 B')
		await press('alert_text', { message: 'Wrap it up', target: 'confidence', behavior: 'flash' })
		assert.deepEqual(fake.lastBody('/v1/alerts/fire'), {
			message: 'Wrap it up',
			target: 'confidence',
			behavior: 'flash',
		})
		assert.equal(host.values.alert_target, 'confidence')
		await press('alert_text', { message: '  ', target: 'both', behavior: 'persist' })
		assert.match(host.problems().at(-1) ?? '', /the message is empty/)
		await press('alert_hide')
		assert.equal(await feedback('alert_showing', { match: 'any', preset: '', text: '' }), false)
	})

	it('starts, pauses and resets timers', async () => {
		const { fake, press, feedback, host } = await connect({ apiVersion: '1.0' })
		const state = async (wanted: string): Promise<unknown> =>
			feedback('timer_state', { timer: 'timer-sermon', state: wanted })
		assert.equal(await state('idle'), true)
		await press('timer', { timer: 'timer-sermon', action: 'toggle' })
		assert.equal(fake.commands().at(-1), 'POST /v1/timers/timer-sermon/play', 'toggle works on 1.0 from the state')
		assert.equal(await state('running'), true)
		assert.equal(await feedback('timer_value', { timer: 'timer-sermon', field: 'name' }), 'Sermon')
		await press('timer', { timer: 'timer-sermon', action: 'toggle' })
		assert.equal(fake.commands().at(-1), 'POST /v1/timers/timer-sermon/pause')
		assert.equal(await state('paused'), true)
		assert.equal(await state('running'), false)
		// Paused after running over (its warning colors on): still paused, not running.
		fake.timers = fake.timers.map((t) =>
			t.id === 'timer-sermon' ? { ...t, durationSeconds: 1, bankedSeconds: 30 } : t,
		)
		fake.push('timers')
		await new Promise((done) => setTimeout(done, 150))
		assert.equal(await state('running'), false)
		assert.equal(await state('paused'), true)
		await press('timer', { timer: 'timer-sermon', action: 'reset' })
		assert.equal(await state('idle'), true)
		assert.equal(await feedback('timer_value', { timer: 'timer-sermon', field: 'time' }), '35:00')
		assert.equal(await feedback('timer_value', { timer: 'timer-sermon', field: 'progress' }), 0)
		assert.equal(host.values.timer_sermon_length, 2100)
		assert.equal(await feedback('timer_state', { timer: 'service_tracking.service.elapsed', state: 'running' }), true)
		assert.match(String(host.values.timer_service), /^12:(4[89]|5\d)$/)
	})

	it('plays music', async () => {
		const { fake, press, feedback, host } = await connect({ apiVersion: '1.0' })
		await press('music_playlist', { playlist: 'playlist-pre' })
		assert.equal(await feedback('music_playing', { playlist: 'any' }), true)
		assert.equal(await feedback('music_playing', { playlist: 'playlist-pre' }), true)
		assert.equal(await feedback('music_playing', { playlist: 'playlist-walkout' }), false)
		assert.equal(await feedback('live', { target: 'audio' }), true)
		assert.equal(host.values.music_playlist, 'Pre-Service')
		assert.equal(host.values.music_track, 'Pre-Service 1')
		await press('music_transport', { action: 'next', position: '0' })
		assert.deepEqual(fake.lastBody('/v1/audio/transport'), { action: 'next' })
		await press('music_transport', { action: 'seek', position: '1:05' })
		assert.deepEqual(fake.lastBody('/v1/audio/transport'), { action: 'seek', position: 65 })
		assert.equal(await feedback('music_paused', {}), false)
		await press('music_transport', { action: 'playPause', position: '0' })
		assert.equal(await feedback('music_playing', { playlist: 'any' }), false)
		// Paused: still loaded, so Play shows amber and Stop stays red.
		assert.equal(await feedback('music_paused', {}), true)
		assert.equal(await feedback('live', { target: 'audio' }), true)
		await press('music_item', { item: 'audio-sting' })
		assert.equal(fake.commands().at(-1), 'POST /v1/audio/items/audio-sting/fire')
		await press('music_transport', { action: 'stop', position: '0' })
		assert.equal(fake.commands().at(-1), 'POST /v1/audio/stop')
		assert.equal(await feedback('music_paused', {}), false)
		assert.equal(await feedback('live', { target: 'audio' }), false)
	})

	it('drives the input strips of the mixer, and reads them back on a Slides that does not push them', async () => {
		const { fake, press, feedback, host, settle } = await connect({ apiVersion: '1.0' })
		assert.equal(await feedback('input_on_air', { strip: 'in-pastor' }), true)
		assert.equal(await feedback('input_on_air', { strip: 'in-lobby' }), false)
		assert.equal(await feedback('input_muted', { strip: 'in-video' }), true)
		assert.equal(await feedback('input_value', { strip: 'in-pastor', field: 'db' }), '-6.0')
		assert.equal(await feedback('input_value', { strip: 'in-video', field: 'state' }), 'muted')
		assert.equal(await feedback('input_value', { strip: 'in-lobby', field: 'state' }), 'off')
		assert.equal(await feedback('input_value', { strip: 'in-pastor', field: 'name' }), 'Pastor')
		await press('input_on_air', { strip: 'in-lobby', mode: 'toggle' })
		assert.deepEqual(fake.lastBody('/v1/inputs/audio/in-lobby/mixer'), { enabled: true })
		assert.equal(await feedback('input_on_air', { strip: 'in-lobby' }), true)
		await press('input_mute', { strip: 'in-video', mode: 'off' })
		assert.equal(await feedback('input_muted', { strip: 'in-video' }), false)
		await press('input_level', { strip: 'in-pastor', db: -12 })
		assert.equal(await feedback('input_value', { strip: 'in-pastor', field: 'db' }), '-12.0')
		// A dial sends its turns faster than MxU Slides answers: two at once still add up.
		await Promise.all([
			press('input_nudge', { strip: 'in-pastor', step: -1 }),
			press('input_nudge', { strip: 'in-pastor', step: -1 }),
		])
		await settle()
		assert.equal(
			await feedback('input_value', { strip: 'in-pastor', field: 'db' }),
			'-14.0',
			'two turns before the first answer',
		)
		await press('input_level', { strip: 'in-pastor', db: -12 })
		await press('input_nudge', { strip: 'in-pastor', step: 2 })
		await press('input_nudge', { strip: 'in-pastor', step: 2 })
		assert.equal(
			await feedback('input_value', { strip: 'in-pastor', field: 'db' }),
			'-8.0',
			'two turns of a dial add up',
		)
		assert.equal(
			await feedback('input_value', { strip: 'in-pastor', field: 'fader' }),
			63.1,
			'the knob sits where -8 dB is',
		)
		assert.equal(host.values.input_pastor_db, '-8.0')
		await press('input_level', { strip: 'in-pastor', db: -60 })
		assert.equal(await feedback('input_value', { strip: 'in-pastor', field: 'db' }), '-inf')
		await press('input_nudge', { strip: 'in-pastor', step: 1, faster: false, clicks: 1 })
		assert.equal(await feedback('input_value', { strip: 'in-pastor', field: 'db' }), '-59.0')
		assert.ok(fake.requests.some((request) => request.method === 'GET' && request.path === '/v1/inputs/audio'))
	})

	it('switches screens and runs combos', async () => {
		const { fake, press, feedback, host } = await connect({ apiVersion: '1.0' })
		assert.equal(await feedback('output_preset_active', { preset: 'look-worship' }), true)
		await press('output_preset', { preset: 'look-sermon' })
		assert.equal(await feedback('output_preset_active', { preset: 'look-sermon' }), true)
		assert.equal(await feedback('output_preset_active', { preset: 'look-worship' }), false)
		assert.equal(host.values.output_preset, 'Sermon')
		await press('output_preset', { preset: 'none' })
		assert.equal(fake.commands().at(-1), 'POST /v1/output-presets/none/activate')
		assert.equal(await feedback('output_preset_active', { preset: 'none' }), true)
		await press('combo_run', { combo: 'combo-live' })
		assert.equal(fake.commands().at(-1), 'POST /v1/action-combos/combo-live/fire')
		await press('combo_run', { combo: 'nope' })
		assert.match(host.problems().at(-1) ?? '', /Action Combo: Run: No action combo 'nope'/)
	})

	it('runs the scheduler, MIDI devices, the Lock and Follow', async () => {
		const { fake, press, feedback, host } = await connect({ apiVersion: '1.0' })
		assert.equal(await feedback('scheduler_on'), true)
		await press('scheduler', { mode: 'toggle' })
		assert.deepEqual(fake.lastBody('/v1/scheduler/enabled'), { enabled: false })
		assert.equal(await feedback('scheduler_on'), false)
		assert.equal(await feedback('trigger_enabled', { trigger: 'trigger-doors' }), false)
		await press('scheduler_trigger', { trigger: 'trigger-doors', action: 'toggle' })
		assert.equal(await feedback('trigger_enabled', { trigger: 'trigger-doors' }), true)
		await press('scheduler_trigger', { trigger: 'trigger-doors', action: 'pause' })
		assert.equal(await feedback('trigger_enabled', { trigger: 'trigger-doors' }), false)
		await press('scheduler_trigger', { trigger: 'trigger-preservice', action: 'run' })
		assert.equal(fake.commands().at(-1), 'POST /v1/scheduler/triggers/trigger-preservice/fire')
		assert.equal(host.values.scheduler_next_name, 'Preservice')

		assert.equal(await feedback('midi_device_on', { device: 'midi-lights' }), true)
		await press('midi_device', { device: 'midi-lights', mode: 'off' })
		await until(() => host.checks.some((ids) => ids.includes('midi_device_on')), 'midi read back')
		assert.equal(await feedback('midi_device_on', { device: 'midi-lights' }), false)

		assert.equal(await feedback('lock_on'), false)
		await press('lock', { action: 'on' })
		assert.deepEqual(fake.lastBody('/v1/show/lock'), { locked: true })
		await until(() => host.values.lock === true, 'lock read back')
		assert.equal(await feedback('lock_on'), true)
		fake.lock = { ...fake.lock, waitingUpdates: 2, waiting: '2 updates from Sarah' }
		await press('lock', { action: 'toggle' })
		await until(() => host.values.updates_waiting === 2, 'updates waiting')
		assert.equal(await feedback('updates_waiting'), true)
		await press('lock', { action: 'pull' })
		assert.deepEqual(fake.lastBody('/v1/show/lock'), { pullUpdates: true })
		await until(() => host.values.updates_waiting === 0, 'updates pulled')

		// The Lock turns itself on with the service and says nothing: a toggle reads it first.
		fake.lock = { ...fake.lock, locked: true, automatic: true }
		await press('lock', { action: 'toggle' })
		assert.deepEqual(fake.lastBody('/v1/show/lock'), { locked: false })
		await until(() => host.values.lock === false, 'lock off')
		fake.lock = { ...fake.lock, locked: true, automatic: true }
		fake.slideIndex = 5
		fake.push('show')
		await until(() => host.values.lock === true, 'the Lock read again when the show moved')

		assert.equal(await feedback('follow_role', { role: 'in_charge' }), true)
		assert.equal(
			await feedback('follow_role', { role: 'took_over' }),
			false,
			'a computer with no backup never took over',
		)
		await press('follow', { action: 'takeover' })
		assert.match(host.problems().at(-1) ?? '', /Follow: Take Over, Hand Back: This computer isn't backing up another/)
		assert.equal(host.logs.at(-1)?.level, 'warn', 'MxU Slides declining is a warning, not an error')

		// A backup that follows the booth computer: Take Over, then Hand Back.
		fake.follow = { role: 'backingUp', name: 'Booth Mac', health: 'live' }
		await press('follow', { action: 'takeover' })
		await until(() => host.checks.some((ids) => ids.includes('follow_role')), 'role read back')
		assert.equal(await feedback('follow_role', { role: 'took_over' }), true)
		assert.equal(await feedback('follow_role', { role: 'in_charge' }), true)
		assert.equal(host.values.in_charge, true)
		await press('follow', { action: 'handback' })
		await until(() => host.values.in_charge === false, 'backing up again')
		assert.equal(await feedback('follow_role', { role: 'backing_up' }), true)
		assert.equal(await feedback('follow_role', { role: 'in_charge' }), false)

		// The booth computer whose backup took over: Take Back.
		fake.follow = { role: 'steppedDown', name: 'Backup Mac' }
		await press('follow', { action: 'takeback' })
		assert.equal(fake.commands().at(-1), 'POST /v1/follow/takeback')
		await until(() => host.values.in_charge === true, 'in charge again')
	})
})

describe('actions that need a newer MxU Slides', () => {
	const newer: [action: Parameters<Rig['press']>[0], options: Record<string, string | number | boolean>][] = [
		['section_goto', { by: 'position', position: '1', name: '' }],
		['service_item', { direction: 'next' }],
		['service_start', {}],
		['video_input_fire', { input: 'cam-1' }],
		['timeline', { action: 'play' }],
		['tracks_section', { by: 'position', position: 1, name: '', when: 'next' }],
		['tracks_control', { action: 'jumpNow' }],
		['tracks_loop', { mode: 'on' }],
		['timer_set', { timer: 'timer-sermon', mode: 'countdown', length: '5:00', hour: 9, minute: 0 }],
		['timer_adjust', { timer: 'timer-sermon', direction: 'add', amount: '30' }],
		['mix_mute', { strip: 'mix-stream', mode: 'on' }],
		['mix_level', { strip: 'mix-stream', db: -3 }],
		['mix_nudge', { strip: 'mix-stream', step: 1 }],
		['output_mute', { strip: 'out-main', mode: 'on' }],
		['output_level', { strip: 'out-main', db: -3 }],
		['output_nudge', { strip: 'out-main', step: 1 }],
		['confidence_layout', { screen: 'screen-stage', layout: 'layout-lyrics' }],
		['screens_identify', {}],
		['recording', { mode: 'start', preset: 'default' }],
		['streaming', { mode: 'start', preset: 'default' }],
		['service_item_goto', { by: 'position', position: 1, name: '', item: '' }],
		['service_end', {}],
		['service_take_over', {}],
		['service_item_timing', { action: 'pause' }],
		['tracks_song', { by: 'position', position: 1, name: '', item: '' }],
		['song_key', { action: 'up', key: 'C' }],
		['song_arrangement', { name: '', unsaved: 'keep' }],
		['timeline_row_mute', { row: 'slide', mode: 'on' }],
		['transition_set', { layer: 'slide', style: 'cut', seconds: '', side: 'keep', direction: 'keep' }],
		['osc_device', { device: 'osc-lights', action: 'on' }],
		['rosstalk_device', { device: 'ross-switcher', action: 'on' }],
	]

	it('logs one clear line against a 1.0 Slides and sends nothing', async () => {
		const { fake, press, host } = await connect({ apiVersion: '1.0' })
		for (const [action, options] of newer) {
			host.clear()
			const before = fake.commands().length
			await press(action, options)
			assert.equal(fake.commands().length, before, `${action} sent nothing`)
			assert.equal(host.problems().length, 1, `${action} logged one line`)
			assert.match(host.problems()[0], /needs a newer MxU Slides \(this one has API 1\.0\)/)
		}
	})

	it('goes to sections and service items', async () => {
		const { fake, press, feedback, host } = await connect({ tracks: false })
		await press('section_goto', { by: 'name', position: '1', name: 'bridge' })
		assert.deepEqual(fake.lastBody('/v1/show/slide'), { serviceItemId: 'item-song-1', occurrence: 8 })
		assert.equal(await feedback('section_live', { by: 'name', position: '1', name: 'Bridge' }), true)
		assert.equal(await feedback('section_live', { by: 'position', position: '5', name: '' }), true)
		assert.equal(host.values.section_name, 'Bridge')
		assert.equal(host.values.section_color, '#BF5AF2')
		assert.equal(host.values.section_5_name, 'Bridge')
		await press('section_goto', { by: 'position', position: '4', name: '' })
		assert.deepEqual(fake.lastBody('/v1/show/slide'), { serviceItemId: 'item-song-1', occurrence: 6 })
		assert.equal(await feedback('section_live', { by: 'position', position: '4', name: '' }), true)
		assert.equal(
			await feedback('section_live', { by: 'position', position: '2', name: '' }),
			false,
			'the first Chorus is not the live one',
		)
		assert.equal(await feedback('section_value', { position: '2', field: 'name' }), 'Chorus')
		assert.equal(await feedback('section_value', { position: '2', field: 'color' }), 0xff9f0a)
		assert.equal(await feedback('section_value', { position: '9', field: 'name' }), '')
		await press('section_goto', { by: 'name', position: '1', name: 'Tag' })
		assert.match(host.problems().at(-1) ?? '', /no such section/)

		await press('service_item', { direction: 'next' })
		assert.deepEqual(fake.lastBody('/v1/show/advance-item'), { steps: 1 })
		assert.equal(host.values.current_item, 'Announcements')
		await press('service_item', { direction: 'previous' })
		assert.deepEqual(fake.lastBody('/v1/show/advance-item'), { steps: -1 })
		assert.equal(await feedback('service_state', { state: 'preService' }), true)
		await press('service_start')
		assert.equal(await feedback('service_state', { state: 'running' }), true)
		assert.equal(host.values.service_state, 'running')
	})

	it('reads the show for a button', async () => {
		const { feedback } = await connect()
		assert.equal(await feedback('show_value', { field: 'position' }), '3 / 14')
		assert.equal(await feedback('show_value', { field: 'next_position' }), '4 / 14')
		assert.equal(await feedback('show_value', { field: 'slides_left' }), 11)
		assert.equal(await feedback('show_value', { field: 'section' }), 'Chorus')
		assert.equal(await feedback('show_value', { field: 'label' }), 'Chorus')
		assert.equal(await feedback('show_value', { field: 'next_label' }), 'Chorus')
		assert.equal(await feedback('show_value', { field: 'text' }), 'Line 3 of Goodness of God')
		assert.equal(await feedback('show_value', { field: 'section_color' }), 0xff9f0a)
		assert.equal(await feedback('show_value', { field: 'next_section' }), 'Chorus')
		assert.equal(await feedback('show_value', { field: 'deck' }), 'Goodness of God')
		assert.equal(await feedback('show_value', { field: 'notes' }), 'Notes for slide 3')
		assert.equal(await feedback('show_value', { field: 'item' }), 'Goodness of God')
		assert.equal(await feedback('deck_live', { deck: 'deck-goodness' }), true)
		assert.equal(await feedback('slide_number', { slide: '3' }), true)
		assert.equal(await feedback('slide_number', { slide: 4 }), false)
	})

	it('sets and adjusts timers by the rule for before and during a run', async () => {
		const { fake, press, feedback } = await connect()
		const time = async (): Promise<unknown> => feedback('timer_value', { timer: 'timer-countdown', field: 'time' })
		await press('timer_adjust', { timer: 'timer-countdown', direction: 'add', amount: '1:00' })
		assert.deepEqual(fake.lastBody('/v1/timers/timer-countdown/adjust'), { seconds: 60 })
		assert.equal(await time(), '6:00', 'time added before the start becomes the length')
		await press('timer', { timer: 'timer-countdown', action: 'toggle' })
		assert.equal(fake.commands().at(-1), 'POST /v1/timers/timer-countdown/play')
		await press('timer_adjust', { timer: 'timer-countdown', direction: 'subtract', amount: '30' })
		assert.deepEqual(fake.lastBody('/v1/timers/timer-countdown/adjust'), { seconds: -30 })
		assert.match(String(await time()), /^5:(29|30)$/)
		await press('timer', { timer: 'timer-countdown', action: 'reset' })
		assert.equal(await time(), '6:00', 'Reset returns to the length it had before the start')
		await press('timer_set', { timer: 'timer-countdown', mode: 'countdown', length: '9m', hour: 0, minute: 0 })
		assert.deepEqual(fake.lastBody('/v1/timers/timer-countdown/configure'), { mode: 'countdown', durationSeconds: 540 })
		assert.equal(await time(), '9:00')
		await press('timer_set', { timer: 'timer-countdown', mode: 'countdownToTime', length: '', hour: 9, minute: 30 })
		assert.deepEqual(fake.lastBody('/v1/timers/timer-countdown/configure'), {
			mode: 'countdownToTime',
			hour: 9,
			minute: 30,
		})
		assert.equal(await feedback('timer_state', { timer: 'timer-countdown', state: 'running' }), true)
	})

	it('reports an adjustment Slides refuses against that action only', async () => {
		const { press, host } = await connect()
		await press('timer_adjust', { timer: 'service_tracking.service.elapsed', direction: 'add', amount: '30' })
		assert.match(
			host.problems().at(-1) ?? '',
			/Timer: Add or subtract time: A Service Tracking timer cannot be adjusted/,
		)
		await press('timer_adjust', { timer: 'timer-sermon', direction: 'add', amount: 'soon' })
		assert.match(host.problems().at(-1) ?? '', /"soon" is not an amount of time/)
		assert.equal(host.status, InstanceStatus.Ok, 'a failed command does not change the connection status')
	})

	it('drives mixes and outputs, and keeps up from the pushes', async () => {
		const { fake, press, feedback, host } = await connect()
		assert.equal(await feedback('mix_value', { strip: 'mix-stream', field: 'db' }), '-4.0')
		await press('mix_mute', { strip: 'mix-stream', mode: 'toggle' })
		assert.deepEqual(fake.lastBody('/v1/audio/mixes/mix-stream/mixer'), { muted: true })
		assert.equal(await feedback('mix_muted', { strip: 'mix-stream' }), true)
		assert.equal(await feedback('mix_value', { strip: 'mix-stream', field: 'state' }), 'muted')
		await press('mix_nudge', { strip: 'mix-room', step: -2 })
		assert.equal(await feedback('mix_value', { strip: 'mix-room', field: 'db' }), '-14.0')
		await press('output_level', { strip: 'out-stream', db: -10 })
		assert.equal(await feedback('output_value', { strip: 'out-stream', field: 'db' }), '-10.0')
		assert.equal(host.values.output_stream_out_db, '-10.0')
		assert.equal(await feedback('output_muted', { strip: 'all' }), false)
		await press('output_mute', { strip: 'all', mode: 'toggle' })
		assert.equal(
			fake.audioOutputs.every((output) => output.muted),
			true,
		)
		assert.equal(await feedback('output_muted', { strip: 'all' }), true)
		assert.equal(await feedback('output_muted', { strip: 'out-main' }), true)
		await press('output_mute', { strip: 'all', mode: 'toggle' })
		assert.equal(await feedback('output_muted', { strip: 'all' }), false)
		assert.equal(
			fake.requests.some((request) => request.method === 'GET' && request.path === '/v1/audio/mixer'),
			false,
			'the mixer pushes its changes; nothing is read back',
		)
		fake.inputs[0].muted = true
		fake.push('mixer')
		await until(() => host.values.input_pastor_muted === true, 'a change made in the app')
	})

	it('drives the tracks, in-app audio, players and devices', async () => {
		const { fake, press, feedback, host, settle } = await connect()
		const nudge = async (action: Parameters<Rig['press']>[0], strip: string, step: number): Promise<void> =>
			press(action, { strip, step, faster: true, clicks: 1 })

		assert.equal(await feedback('track_value', { strip: 'track-click', field: 'name' }), 'Click')
		await press('track_mute', { strip: 'track-click', mode: 'toggle' })
		assert.deepEqual(fake.lastBody('/v1/audio/tracks/track-click/mixer'), { muted: true })
		assert.equal(await feedback('track_muted', { strip: 'track-click' }), true)
		assert.equal(await feedback('track_muted', { strip: 'tracks-strip' }), false)
		assert.equal(host.values.track_click_muted, true)
		await nudge('track_nudge', 'track-guide', -1)
		assert.equal(await feedback('track_value', { strip: 'track-guide', field: 'db' }), '-7.0')
		await press('track_level', { strip: 'tracks-strip', db: -10 })
		assert.equal(fake.commands().at(-1), 'POST /v1/audio/tracks/mixer')
		assert.equal(await feedback('track_value', { strip: 'tracks-strip', field: 'db' }), '-10.0')
		assert.equal(host.values.track_tracks_db, '-10.0')

		await nudge('app_nudge', 'music-strip', -2)
		assert.equal(fake.commands().at(-1), 'POST /v1/audio/music/mixer')
		assert.equal(host.values.app_in_app_music_db, '-3.9')
		await press('app_mute', { strip: 'video-strip', mode: 'on' })
		assert.deepEqual(fake.lastBody('/v1/audio/video/mixer'), { muted: true })
		assert.equal(await feedback('app_muted', { strip: 'video-strip' }), true)

		await press('device_level', { strip: 'usb:console', db: -6 })
		assert.equal(fake.commands().at(-1), 'POST /v1/audio/devices/usb%3Aconsole/mixer')
		assert.equal(await feedback('device_value', { strip: 'usb:console', field: 'db' }), '-6.0')
		await press('device_mute', { strip: 'all', mode: 'toggle' })
		assert.equal(await feedback('device_muted', { strip: 'all' }), true)

		// A playlist has a strip only while its music is up; its button keeps its name either way.
		assert.equal(await feedback('player_value', { strip: 'playlist-pre', field: 'name' }), 'Pre-Service')
		assert.equal(await feedback('player_value', { strip: 'playlist-pre', field: 'state' }), 'off')
		assert.equal(host.values.player_pre_service_db, '')
		await nudge('player_nudge', 'playlist-pre', -1)
		assert.match(host.problems().at(-1) ?? '', /Music Player: Nudge level: that music is not playing/)
		const sent = fake.commands().length
		await press('player_mute', { strip: 'playlist-pre', mode: 'on' })
		assert.match(host.problems().at(-1) ?? '', /Music Player: Mute: that music is not playing/)
		assert.equal(fake.commands().length, sent)
		await settle()
		const definitions = host.definitions
		await press('music_playlist', { playlist: 'playlist-pre' })
		assert.equal(await feedback('player_value', { strip: 'playlist-pre', field: 'state' }), 'on')
		await nudge('player_nudge', 'playlist-pre', -1)
		assert.equal(await feedback('player_value', { strip: 'playlist-pre', field: 'db' }), '-1.0')
		assert.equal(host.values.player_pre_service_db, '-1.0')
		await press('player_mute', { strip: 'playlist-pre', mode: 'on' })
		assert.equal(await feedback('player_muted', { strip: 'playlist-pre' }), true)
		await press('music_transport', { action: 'stop', position: '0' })
		assert.equal(host.values.player_pre_service_db, '')
		await settle()
		assert.equal(host.definitions, definitions, 'music starting and stopping changes no list')
	})

	it('moves a level further on a fast spin, unless its steps are fixed', async () => {
		const { fake, press, feedback, settle } = await connect()
		const spin = async (faster: boolean, clicks: number): Promise<number> => {
			await press('track_level', { strip: 'track-drums', db: 0 })
			await settle()
			const signal = new AbortController().signal
			const turns: Promise<void>[] = []
			for (let turn = 0; turn < 6; turn++) {
				turns.push(press('track_nudge', { strip: 'track-drums', step: -1, faster, clicks }, signal))
				await sleep(20)
			}
			await Promise.all(turns)
			await settle()
			return Number(await feedback('track_value', { strip: 'track-drums', field: 'db' }))
		}
		assert.equal(await spin(false, 1), -6, 'fixed steps')
		assert.equal(await spin(false, 2), -12, 'every click of a turn counts')
		assert.ok((await spin(true, 1)) < -8, 'a spin goes further than its clicks')
		assert.equal(fake.trackChannels[2].gain < 1, true)
		// A button made before these options were there still moves by its step.
		await press('track_level', { strip: 'track-drums', db: 0 })
		await settle()
		await press('track_nudge', { strip: 'track-drums', step: -1 })
		assert.equal(await feedback('track_value', { strip: 'track-drums', field: 'db' }), '-1.0')
	})

	it('shows only the mixer it has on a Slides from before tracks', async () => {
		const { host, press } = await connect({ tracks: false })
		const mixer = host.sections.find((section) => section.id === 'mixer')
		assert.deepEqual(
			(mixer?.definitions ?? []).map((group) => (typeof group === 'string' ? group : group.id)),
			[
				'mixer_input',
				'mixer_input_dials',
				'mixer_mix',
				'mixer_mix_dials',
				'mixer_output',
				'mixer_output_dials',
				'mixer_all',
			],
		)
		await press('app_nudge', { strip: 'music-strip', step: 1 })
		assert.match(host.problems().at(-1) ?? '', /no in-app channel with that id in MxU Slides/)
	})

	it('fires video inputs, timelines, layouts and identify', async () => {
		const { fake, press, feedback, host } = await connect()
		await press('video_input_fire', { input: 'cam-2' })
		assert.equal(fake.commands().at(-1), 'POST /v1/inputs/video/cam-2/fire')
		await until(() => host.checks.some((ids) => ids.includes('video_input_live')), 'inputs pushed')
		assert.equal(await feedback('video_input_live', { input: 'cam-2' }), true)
		assert.equal(await feedback('video_input_live', { input: 'cam-1' }), false)
		assert.equal(await feedback('live', { target: 'inputs' }), true)
		await press('clear', { target: 'inputs' })
		assert.equal(await feedback('live', { target: 'inputs' }), false)

		await press('timeline', { action: 'play' })
		assert.deepEqual(fake.lastBody('/v1/timeline'), { action: 'play' })
		assert.equal(await feedback('timeline_playing'), true)
		await press('timeline', { action: 'stop' })
		assert.equal(await feedback('timeline_playing'), false)

		assert.equal(await feedback('confidence_layout', { screen: 'screen-stage', layout: 'built-in' }), true)
		await press('confidence_layout', { screen: 'screen-stage', layout: 'layout-lyrics' })
		assert.deepEqual(fake.lastBody('/v1/confidence/screens/screen-stage/layout'), { layoutId: 'layout-lyrics' })
		assert.equal(await feedback('confidence_layout', { screen: 'screen-stage', layout: 'layout-lyrics' }), true)
		assert.equal(host.values.confidence_stage_layout, 'Lyrics Layout')
		await press('confidence_layout', { screen: 'screen-stage', layout: 'built-in' })
		assert.deepEqual(fake.lastBody('/v1/confidence/screens/screen-stage/layout'), { layoutId: null })
		assert.equal(host.values.confidence_stage_layout, 'Built-in Layout')
		await press('screens_identify')
		assert.equal(fake.commands().at(-1), 'POST /v1/outputs/identify')
	})

	it('records and streams, with the time running', async () => {
		const { fake, press, feedback, host } = await connect()
		assert.equal(await feedback('recording'), false)
		await press('recording', { mode: 'toggle', preset: 'default' })
		assert.equal(fake.commands().at(-1), 'POST /v1/capture/recording/toggle')
		assert.deepEqual(fake.lastBody('/v1/capture/recording/toggle'), {})
		assert.equal(await feedback('recording'), true)
		assert.equal(await feedback('streaming'), false)
		assert.equal(await feedback('capture_value', { side: 'recording' }), '0:00')
		assert.equal(await feedback('capture_value', { side: 'streaming' }), '')
		await until(() => host.values.recording_time === '0:01', 'the recording counting', 3000)
		await press('streaming', { mode: 'start', preset: 'stream-youtube' })
		assert.deepEqual(fake.lastBody('/v1/capture/streaming/start'), { presetId: 'stream-youtube' })
		assert.equal(host.values.streaming, true)
		await press('recording', { mode: 'stop', preset: 'stream-youtube' })
		assert.deepEqual(fake.lastBody('/v1/capture/recording/stop'), {}, 'stop names no preset')
		assert.equal(host.values.recording, false)
		assert.equal(host.values.recording_time, '')
	})

	it('toggles overlays through the state on any Slides', async () => {
		const { fake, press } = await connect()
		await press('overlay', { overlay: 'overlay-lower', mode: 'toggle' })
		assert.equal(fake.commands().at(-1), 'POST /v1/overlays/overlay-lower/fire')
	})
})

describe('what is defined', () => {
	it('defines every action, feedback and both composite elements', async () => {
		const { host } = await connect()
		assert.equal(Object.keys(host.actions ?? {}).length, 95)
		assert.equal(Object.keys(host.feedbacks ?? {}).length, 87)
		assert.deepEqual(host.composites, ['channel_strip', 'stereo_meter'])
		for (const [id, definition] of Object.entries({ ...host.actions, ...host.feedbacks })) {
			assert.ok(definition && definition.name.length > 0, `${id} has a name`)
		}
	})

	it('fills dropdowns from the library, and says so when a list is empty', async () => {
		const { host } = await connect()
		const choices = (action: string, option: string): { id: string; label: string }[] => {
			const definition = host.actions?.[action as keyof typeof host.actions] as {
				options: { id: string; choices?: { id: string; label: string }[] }[]
			}
			return definition.options.find((field) => field.id === option)?.choices ?? []
		}
		assert.deepEqual(
			choices('combo_run', 'combo').map((choice) => choice.label),
			['Preservice', 'Go Live', 'House Lights'],
		)
		assert.deepEqual(choices('media_fire', 'media')[0], { id: 'media-welcome', label: 'Loops / Welcome Loop' })
		assert.deepEqual(
			choices('timer', 'timer').map((choice) => choice.id),
			['service_tracking.service.elapsed', 'timer-sermon', 'timer-countdown'],
		)
		assert.equal(choices('slide_goto', 'deck')[0].id, 'live')
		assert.deepEqual(choices('music_item', 'item'), [{ id: 'audio-sting', label: 'Sting' }])

		const empty = new TestHost()
		const controller = new SlidesController(empty, TIMING)
		controller.start({}, {})
		const definition = empty.actions?.combo_run as { options: { choices?: { id: string; label: string }[] }[] }
		assert.deepEqual(definition.options[0].choices, [{ id: '', label: '(none in MxU Slides yet)' }])
		controller.stop()
	})

	it("names variables in preset text by the connection's label, and follows a rename", async () => {
		const { fake, host, controller } = await connect()
		const text = (): string => JSON.stringify(host.presets)
		assert.match(text(), /\$\(slides:timer_sermon\)/)
		host.label = 'booth'
		controller.restart({ host: '127.0.0.1', port: fake.port, meters: false }, { apiKey: fake.options.key })
		await until(() => text().includes('$(booth:timer_sermon)'), 'the presets under the new label', 4000)
		assert.doesNotMatch(text(), /\$\(slides:/)
	})

	it('sends nothing for a button made before MxU Slides listed anything, and says what to pick', async () => {
		const { fake, host, press } = await connect()
		const cases: [Parameters<Rig['press']>[0], Record<string, string>, string][] = [
			['media_fire', { media: '' }, 'a media item'],
			['service_select', { service: '' }, 'a service'],
			['video_input_fire', { input: '' }, 'a video input'],
			['overlay', { overlay: '', mode: 'toggle' }, 'an overlay'],
			['combo_run', { combo: '' }, 'an Action Combo'],
			['timer', { timer: '', action: 'toggle' }, 'a timer'],
			['timer_set', { timer: '', mode: 'countdown', length: '5:00' }, 'a timer'],
			['timer_adjust', { timer: '', direction: 'add', amount: '30' }, 'a timer'],
			['midi_device', { device: '', mode: 'toggle' }, 'a MIDI device'],
			['input_mute', { strip: '', mode: 'toggle' }, 'an input'],
		]
		const before = fake.commands().length
		for (const [action, options, what] of cases) {
			await press(action, options)
			assert.match(host.problems().at(-1) ?? '', new RegExp(`: Pick ${what} first\\.$`), action)
		}
		assert.equal(fake.commands().length, before)
		assert.equal(fake.requests.filter((request) => request.path.startsWith('/v1/midi/devices')).length, 1)
	})

	it('defines a variable for every value it sets', async () => {
		const { host } = await connect()
		const defined = new Set(Object.keys(host.variableDefinitions))
		for (const id of Object.keys(host.values)) assert.ok(defined.has(id), `${id} is defined`)
		assert.ok(defined.has('timer_sermon_seconds'))
		assert.ok(defined.has('input_pastor_meter'))
		assert.ok(defined.has('output_stream_out_db'))
	})
})
