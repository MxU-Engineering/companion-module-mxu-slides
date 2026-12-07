/* eslint-disable @typescript-eslint/no-floating-promises -- the node:test runner awaits describe() and it() itself */
// Draw: the pen tools sent through MxU Slides to the iPads in Draw, and the state they report back.
import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import { hexOf } from '../actions/draw.js'
import { rig, until, type Rig } from './harness.js'

let open: Rig | undefined

async function connect(...args: Parameters<typeof rig>): Promise<Rig> {
	open = await rig(...args)
	return open
}

afterEach(async () => {
	await open?.close()
	open = undefined
})

/** What an iPad in Draw reports after a change: preset 2 in hand, a few settings. */
const REPORT = {
	preset: 2,
	brush: 'marker',
	color: '#FFD60A',
	size: 40,
	opacity: 50,
	eraser: false,
	zoomed: true,
	drawing: true,
	presets: [
		{ name: 'Pen', brush: 'pen', color: '#FF453A', size: 20, opacity: 100 },
		{ name: 'Marker', brush: 'marker', color: '#FFD60A', size: 40, opacity: 50 },
	],
	settings: {
		thumbnails: true,
		pencilOnly: false,
		notesOpen: true,
		timerOverride: true,
		nav: 'left',
		slideChange: 'keep',
	},
}

describe('Draw', () => {
	it('sends each pen tool command as the computer takes it', async () => {
		const { fake, press, host } = await connect()
		const sent = async (
			action: Parameters<Rig['press']>[0],
			options: Parameters<Rig['press']>[1],
		): Promise<unknown> => {
			await press(action, options)
			return fake.lastBody('/v1/ink/tools')
		}
		assert.deepEqual(await sent('draw_undo', {}), { action: 'undo' })
		assert.deepEqual(await sent('draw_reset_zoom', {}), { action: 'resetZoom' })
		assert.deepEqual(await sent('draw_preset', { preset: 3 }), { action: 'preset', preset: 3 })
		assert.deepEqual(await sent('draw_eraser', { mode: 'toggle' }), { action: 'eraser' })
		assert.deepEqual(await sent('draw_eraser', { mode: 'on' }), { action: 'eraser', on: true })
		assert.deepEqual(await sent('draw_eraser', { mode: 'off' }), { action: 'eraser', on: false })
		assert.deepEqual(await sent('draw_color', { color: 0x00ff00 }), { action: 'color', color: '#00FF00' })
		assert.deepEqual(await sent('draw_size', { size: 140 }), { action: 'size', size: 100 })
		assert.deepEqual(await sent('draw_opacity', { opacity: 5 }), { action: 'opacity', opacity: 10 })
		assert.deepEqual(
			await sent('draw_update_preset', {
				preset: 2,
				brush: 'fountainPen',
				setColor: true,
				color: '#123abc',
				size: '',
				opacity: '0',
			}),
			{ action: 'updatePreset', preset: 2, brush: 'fountainPen', color: '#123ABC', opacity: 10 },
		)
		assert.deepEqual(
			await sent('draw_update_preset', { preset: 1, brush: '', setColor: false, color: 0, size: '25', opacity: '' }),
			{ action: 'updatePreset', preset: 1, size: 25 },
		)
		assert.deepEqual(
			await sent('draw_setting', { setting: 'pencilOnly', mode: 'on', nav: 'toggle', slideChange: 'toggle' }),
			{ action: 'setting', setting: 'pencilOnly', on: true },
		)
		assert.deepEqual(
			await sent('draw_setting', { setting: 'thumbnails', mode: 'toggle', nav: 'toggle', slideChange: 'toggle' }),
			{ action: 'setting', setting: 'thumbnails' },
		)
		assert.deepEqual(
			await sent('draw_setting', { setting: 'nav', mode: 'toggle', nav: 'left', slideChange: 'toggle' }),
			{ action: 'setting', setting: 'nav', value: 'left' },
		)
		assert.deepEqual(
			await sent('draw_setting', { setting: 'slideChange', mode: 'on', nav: 'toggle', slideChange: 'toggle' }),
			{ action: 'setting', setting: 'slideChange' },
		)
		assert.deepEqual(await sent('draw_notes', { mode: 'on' }), { action: 'setting', setting: 'notesOpen', on: true })
		assert.deepEqual(await sent('draw_notes', { mode: 'off' }), { action: 'setting', setting: 'notesOpen', on: false })
		assert.deepEqual(await sent('draw_notes', { mode: 'toggle' }), { action: 'setting', setting: 'notesOpen' })
		assert.deepEqual(host.problems(), [])
	})

	it('clears, deletes, and switches drawing and All Screens from the state it is told', async () => {
		const { fake, press, feedback, host } = await connect()
		assert.equal(await feedback('draw_enabled'), true)
		await press('draw_enabled', { mode: 'toggle' })
		assert.equal(fake.commands().at(-1), 'POST /v1/ink/disable')
		await until(() => host.values.draw_enabled === false, 'disabled, pushed')
		assert.equal(await feedback('draw_enabled'), false)
		await press('draw_enabled', { mode: 'toggle' })
		assert.equal(fake.commands().at(-1), 'POST /v1/ink/enable')

		await press('draw_all_screens', { mode: 'toggle' })
		assert.deepEqual(fake.lastBody('/v1/ink/all-screens'), { on: true })
		await until(() => host.values.draw_all_screens === true, 'All Screens on, pushed')
		assert.equal(await feedback('draw_all_screens'), true)
		await press('draw_all_screens', { mode: 'toggle' })
		assert.deepEqual(fake.lastBody('/v1/ink/all-screens'), { on: false })

		await press('draw_clear', {})
		assert.deepEqual(fake.lastBody('/v1/show/clear'), { function: 'drawing' })
		await press('draw_delete', {})
		assert.equal(fake.commands().at(-1), 'DELETE /v1/ink/drawing')
		assert.deepEqual(host.problems(), [])
	})

	it('follows the tools the last iPad reported, pushed, and asks for nothing', async () => {
		const { fake, feedback, host, settle } = await connect()
		assert.equal(await feedback('draw_preset_active', { preset: 1 }), false, 'nothing reported yet')
		assert.equal(host.values.draw_brush, '')
		const requests = fake.requests.length
		fake.reportTools(REPORT)
		await until(() => host.values.draw_brush === 'marker', 'the report')
		await settle()
		assert.equal(fake.requests.length, requests, 'a push, not a read')

		assert.equal(await feedback('draw_preset_active', { preset: 2 }), true)
		assert.equal(await feedback('draw_preset_active', { preset: 1 }), false)
		assert.equal(await feedback('draw_zoomed'), true)
		assert.equal(await feedback('draw_has_drawing'), true)
		assert.equal(await feedback('draw_eraser_on'), false)
		assert.equal(await feedback('draw_color_is', { color: 0xffd60a }), true)
		assert.equal(await feedback('draw_brush_is', { brush: 'marker' }), true)
		assert.equal(await feedback('draw_setting_on', { setting: 'thumbnails', nav: 'toggle', slideChange: 'keep' }), true)
		assert.equal(
			await feedback('draw_setting_on', { setting: 'pencilOnly', nav: 'toggle', slideChange: 'keep' }),
			false,
		)
		assert.equal(await feedback('draw_setting_on', { setting: 'nav', nav: 'toggle', slideChange: 'keep' }), true)
		assert.equal(await feedback('draw_setting_on', { setting: 'nav', nav: 'right', slideChange: 'keep' }), false)
		assert.equal(
			await feedback('draw_setting_on', { setting: 'slideChange', nav: 'toggle', slideChange: 'clear' }),
			false,
		)

		assert.equal(host.values.draw_preset, 2)
		assert.equal(host.values.draw_color, '#FFD60A')
		assert.equal(host.values.draw_size, 40)
		assert.equal(host.values.draw_opacity, 50)
		assert.equal(host.values.draw_has_drawing, true)
		assert.equal(host.values.draw_preset_1_name, 'Pen')
		assert.equal(host.values.draw_preset_2_color, '#FFD60A')
		assert.equal(host.values.draw_preset_3_brush, '')
		assert.equal(host.values.draw_setting_timer_override, true)
		assert.equal(host.values.draw_setting_nav, 'left')
		assert.equal(host.values.draw_notes_open, true)
		assert.equal(await feedback('draw_notes_open'), true)

		// The eraser in hand: no preset, color or brush is lit.
		fake.reportTools({ ...REPORT, eraser: true })
		await until(() => host.values.draw_eraser === true, 'the eraser')
		assert.equal(host.values.draw_preset, 0)
		assert.equal(await feedback('draw_eraser_on'), true)
		assert.equal(await feedback('draw_preset_active', { preset: 2 }), false)
		assert.equal(await feedback('draw_color_is', { color: 0xffd60a }), false)
		assert.equal(await feedback('draw_brush_is', { brush: 'marker' }), false)
	})

	it('logs what a computer from before the pen tools refuses, and stays connected', async () => {
		const { press, host, controller } = await connect({ draw: false })
		await press('draw_undo', {})
		assert.equal(host.problems().length, 1)
		assert.match(host.problems()[0], /^Draw: Undo: /)
		assert.ok(controller.state.info, 'still connected')
	})

	it('reads a color as the computer stores it', () => {
		assert.equal(hexOf(0xff453a), '#FF453A')
		assert.equal(hexOf(0x0000ff), '#0000FF')
		assert.equal(hexOf('#abcdef'), '#ABCDEF')
		assert.equal(hexOf('abcdef'), '#ABCDEF')
		assert.equal(hexOf('red'), undefined)
	})
})
