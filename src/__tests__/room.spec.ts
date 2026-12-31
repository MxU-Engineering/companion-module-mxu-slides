/* eslint-disable @typescript-eslint/no-floating-promises -- the node:test runner awaits describe() and it() itself */
// The transitions slides and media use, and the OSC and RossTalk devices.
import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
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

const set = (options: object): Record<string, string> => ({
	layer: 'slide',
	style: 'cut',
	seconds: '',
	side: 'keep',
	direction: 'keep',
	...options,
})

describe('transitions', () => {
	it('sets the style, the length, the side and the direction', async () => {
		const { fake, press, feedback, host } = await connect()
		assert.equal(host.values.transition_slide, 'Dissolve 0.7 s')
		assert.equal(await feedback('transition_is', { layer: 'slide', style: 'dissolve' }), true)
		await press('transition_set', set({ style: 'cut', seconds: '3', side: 'left' }))
		assert.deepEqual(fake.lastBody('/v1/transitions/slide'), { style: 'cut' }, 'a cut has no length')
		assert.equal(host.values.transition_slide, 'Cut')
		assert.equal(await feedback('transition_is', { layer: 'slide', style: 'cut' }), true)
		assert.equal(await feedback('transition_is', { layer: 'media', style: 'cut' }), true)

		await press('transition_set', set({ style: 'push', seconds: '1.5', side: 'left', direction: 'out' }))
		assert.deepEqual(fake.lastBody('/v1/transitions/slide'), { style: 'push', durationSeconds: 1.5, edge: 'left' })
		await press('transition_set', set({ style: 'keep', side: 'top' }))
		assert.deepEqual(fake.lastBody('/v1/transitions/slide'), { edge: 'top' })
		await press('transition_set', set({ layer: 'media', style: 'zoom', seconds: '90', side: 'top', direction: 'out' }))
		assert.deepEqual(fake.lastBody('/v1/transitions/media'), { style: 'zoom', durationSeconds: 30, out: true })
		assert.equal(host.values.transition_media, 'Zoom 30 s')
		await press('transition_set', set({ layer: 'media', style: 'dissolve' }))
		assert.deepEqual(fake.lastBody('/v1/transitions/media'), { style: 'dissolve' }, 'the length stays')
		assert.deepEqual(host.problems(), [])
	})

	it('sends nothing when there is nothing to change, or the length is not one', async () => {
		const { fake, press, host } = await connect()
		const sent = fake.commands().length
		await press('transition_set', set({ style: 'keep' }))
		assert.match(host.problems().at(-1) ?? '', /nothing to change was chosen/)
		await press('transition_set', set({ style: 'dissolve', seconds: 'slow' }))
		assert.match(host.problems().at(-1) ?? '', /"slow" is not a number of seconds/)
		await press('transition_set', set({ style: 'dissolve', seconds: '-1' }))
		assert.match(host.problems().at(-1) ?? '', /"-1" is not a number of seconds/)
		assert.equal(fake.commands().length, sent)
	})

	it('needs a Slides that has them, and stays connected to one that does not', async () => {
		const { press, host, controller } = await connect({ tracks: false })
		assert.equal(host.values.transition_slide, '')
		await press('transition_set', set({}))
		assert.match(host.problems().at(-1) ?? '', /newer MxU Slides/)
		assert.ok(controller.state.info)
		assert.equal('transition_slide_cut' in host.presets, false)
	})
})

describe('OSC and RossTalk devices', () => {
	it('turns a device on and off, and reconnects it', async () => {
		const { fake, press, feedback, host } = await connect()
		const is = async (device: string, state: string): Promise<unknown> => feedback('osc_device_is', { device, state })
		assert.equal(await is('osc-lights', 'on'), true)
		assert.equal(await is('osc-lights', 'connected'), true)
		assert.equal(await is('osc-ableton', 'on'), false)
		await press('osc_device', { device: 'osc-lights', action: 'toggle' })
		assert.deepEqual(fake.lastBody('/v1/osc/devices/osc-lights/enabled'), { enabled: false })
		assert.equal(await is('osc-lights', 'on'), false)
		assert.equal(await is('osc-lights', 'connected'), false)
		await press('osc_device', { device: 'osc-ableton', action: 'on' })
		assert.deepEqual(fake.lastBody('/v1/osc/devices/osc-ableton/enabled'), { enabled: true })
		assert.equal(await is('osc-ableton', 'on'), true)
		assert.equal(await is('osc-ableton', 'connected'), false, 'it is still connecting')
		assert.equal(await is('osc-ableton', 'failed'), false)

		const ross = { device: 'ross-switcher', state: 'failed' }
		assert.equal(await feedback('rosstalk_device_is', ross), true)
		await press('rosstalk_device', { device: 'ross-switcher', action: 'reconnect' })
		assert.equal(fake.commands().at(-1), 'POST /v1/rosstalk/devices/ross-switcher/reconnect')
		assert.equal(await feedback('rosstalk_device_is', ross), false)
		await press('rosstalk_device', { device: 'ross-switcher', action: 'off' })
		assert.deepEqual(fake.lastBody('/v1/rosstalk/devices/ross-switcher/enabled'), { enabled: false })
		assert.deepEqual(host.problems(), [])
	})

	it('says so when no device was picked, or Slides refuses', async () => {
		const { fake, press, host } = await connect()
		const sent = fake.commands().length
		await press('osc_device', { device: '', action: 'toggle' })
		assert.equal(host.problems().length, 1)
		assert.equal(fake.commands().length, sent)
		await press('osc_device', { device: 'osc-ableton', action: 'reconnect' })
		assert.match(host.problems().at(-1) ?? '', /The device is off/)
	})

	it('gives each device its buttons, and follows the list', async () => {
		const { fake, host } = await connect()
		await until(() => 'osc_osc-lights_on' in host.presets, 'the presets')
		assert.ok('rosstalk_ross-switcher_reconnect' in host.presets)
		fake.links.osc = [{ id: 'osc-new', name: 'QLab', enabled: true, connection: 'connected' }]
		fake.push('osc')
		await until(() => 'osc_osc-new_on' in host.presets, 'the new device')
		assert.equal('osc_osc-lights_on' in host.presets, false)
	})
})

describe('small additions', () => {
	it('offers the custom layers of MxU Slides wherever a layer is picked', async () => {
		const { host } = await connect()
		type Field = { id: string; choices?: { id: string; label: string }[] }
		const choices = (definition: unknown): NonNullable<Field['choices']> =>
			(definition as { options: Field[] }).options[0].choices ?? []
		const layers = choices(host.actions?.clear_layer)
		assert.ok(layers.some((layer) => layer.id === 'layer-countdown' && layer.label === 'Countdown Layer'))
		assert.equal(layers.filter((layer) => layer.id === 'slide').length, 1)
		const targets = choices(host.feedbacks?.live)
		assert.ok(targets.some((target) => target.id === 'layer:layer-countdown'))
	})

	it('hears about changes the Lock holds without asking', async () => {
		const { fake, host } = await connect()
		const reads = fake.requests.length
		fake.lock = { ...fake.lock, waitingUpdates: 3 }
		fake.push('heldChanges')
		await until(() => host.values.updates_waiting === 3, 'the push')
		assert.equal(fake.requests.length, reads)
	})
})
