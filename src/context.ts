import type {
	CompanionInputFieldDropdown,
	CompanionInputFieldNumber,
	CompanionInputFieldTextInput,
	DropdownChoice,
	LogLevel,
} from '@companion-module/base'
import type { Requests } from './api/client.js'
import type { LibraryKind, LinkKind, MixerKind } from './api/types.js'
import type { Aspect, SlidesState } from './state.js'

/** State MxU Slides does not push, which the module reads again after it changes it. */
export type Refreshable = 'mixer' | 'midi' | 'lock' | 'follow' | 'runOfShow'

/**
 * What the action, feedback, variable and preset definitions need from the module. The module
 * instance provides it inside Companion; the tests provide their own against the fake Slides.
 */
export interface SlidesContext {
	readonly state: SlidesState
	log(level: LogLevel, message: string): void
	/**
	 * Runs one action against MxU Slides. A Slides too old for it gets one clear log line, and a
	 * command Slides refuses is logged against this action only; neither one throws. Once
	 * `signal` aborts, its requests stop waiting and the action ends without a word.
	 */
	run(
		name: string,
		needs: string | undefined,
		signal: AbortSignal,
		command: (client: Requests) => Promise<void>,
	): Promise<void>
	/** Reads state again that Slides does not push. */
	refresh(what: Refreshable): void
	/** An action changed this part of the state itself, ahead of the push that will confirm it. */
	changed(aspects: Aspect[]): void
}

/** An option as text, whatever type an expression left it in. */
export function text(value: unknown): string {
	if (typeof value === 'string') return value
	return typeof value === 'number' || typeof value === 'boolean' ? String(value) : ''
}

/** An option as a number; `fallback` when it is not one. */
export function number(value: unknown, fallback = 0): number {
	const parsed = typeof value === 'number' ? value : Number.parseFloat(text(value))
	return Number.isFinite(parsed) ? parsed : fallback
}

/**
 * The id an option names. Empty when the button was made before MxU Slides listed anything to
 * pick: that logs a warning and gives undefined, so nothing is sent.
 */
export function picked(ctx: SlidesContext, name: string, what: string, value: unknown): string | undefined {
	const id = text(value)
	if (!id) ctx.log('warn', `${name}: Pick ${what} first.`)
	return id || undefined
}

/** The options that name one section: by its position in `where`, or by its name. */
export function sectionOptions(
	where: string,
): [CompanionInputFieldDropdown<'by'>, CompanionInputFieldNumber<'position'>, CompanionInputFieldTextInput<'name'>] {
	return [
		{
			id: 'by',
			type: 'dropdown',
			label: 'Find the section by',
			disableAutoExpression: true,
			choices: [
				{ id: 'position', label: `Position in ${where}` },
				{ id: 'name', label: 'Name' },
			],
			default: 'position',
		},
		{
			id: 'position',
			type: 'number',
			label: 'Section number',
			description: 'The first section is 1.',
			default: 1,
			min: 1,
			max: 99,
			asInteger: true,
			clampValues: true,
			isVisibleExpression: "$(options:by) == 'position'",
		},
		{
			id: 'name',
			type: 'textinput',
			label: 'Section name',
			default: 'Chorus',
			useVariables: true,
			isVisibleExpression: "$(options:by) == 'name'",
		},
	]
}

export const NONE_CHOICE: DropdownChoice<string> = { id: '', label: '(none in MxU Slides yet)' }

function named(items: { id: string; name: string; folder?: string; folderName?: string }[]): DropdownChoice<string>[] {
	return items.map((item) => {
		const folder = item.folder ?? item.folderName
		return { id: item.id, label: folder ? `${folder} / ${item.name}` : item.name }
	})
}

/** Dropdown choices built from what the connected MxU Slides has. */
export class Choices {
	readonly #state: SlidesState

	constructor(state: SlidesState) {
		this.#state = state
	}

	#orNone(choices: DropdownChoice<string>[]): DropdownChoice<string>[] {
		return choices.length ? choices : [NONE_CHOICE]
	}

	library(kind: LibraryKind): DropdownChoice<string>[] {
		return this.#orNone(named(this.#state.library[kind]))
	}

	combos(): DropdownChoice<string>[] {
		const combos = this.#state.combos.length ? this.#state.combos : this.#state.library['action-combos']
		return this.#orNone(named(combos))
	}

	/** A list that follows fixed choices, so it may be empty. */
	known(items: { id: string; name: string }[]): DropdownChoice<string>[] {
		return named(items)
	}

	timers(): DropdownChoice<string>[] {
		return this.#orNone(named(this.#state.timers))
	}

	strips(kind: MixerKind): DropdownChoice<string>[] {
		return this.#orNone(named(this.#state.slots(kind)))
	}

	/** The items of the service, numbered as their buttons are. */
	serviceItems(): DropdownChoice<string>[] {
		const items = this.#state.serviceItems()
		return this.#orNone(items.map((item, index) => ({ id: item.id, label: `${index + 1}. ${item.name}` })))
	}

	transitions(): DropdownChoice<string>[] {
		const styles = this.#state.transitions?.styles ?? []
		return [{ id: 'cut', label: 'Cut' }, ...named(styles.filter((style) => style.id !== 'cut'))]
	}

	links(kind: LinkKind): DropdownChoice<string>[] {
		return this.#orNone(named(this.#state.links[kind]))
	}

	/** The layers of the room, with the custom ones MxU Slides has. */
	layers(): DropdownChoice<string>[] {
		const known = new Set(LAYERS.map((layer) => layer.id))
		const custom = (this.#state.show?.clear?.layers ?? []).filter((layer) => !known.has(layer.id))
		return [...LAYERS, ...named(custom)]
	}

	videoInputs(): DropdownChoice<string>[] {
		return this.#orNone(named(this.#state.videoInputs))
	}

	midi(): DropdownChoice<string>[] {
		return this.#orNone(named(this.#state.midi))
	}

	outputPresets(): DropdownChoice<string>[] {
		return this.#orNone(named(this.#state.outputs?.presets ?? []))
	}

	confidenceScreens(): DropdownChoice<string>[] {
		return this.#orNone(named(this.#state.show?.confidence?.screens ?? []))
	}

	triggers(): DropdownChoice<string>[] {
		const triggers = (this.#state.scheduler?.triggers ?? []).filter((trigger) => !trigger.archived)
		return this.#orNone(named(triggers))
	}

	/** The first real choice, for a dropdown's default. */
	static first(choices: DropdownChoice<string>[]): string {
		return choices[0]?.id ?? ''
	}
}

/** The options that name one item of the service: by its position, its name, or the item itself. */
export function itemOptions(
	choices: Choices,
): [
	CompanionInputFieldDropdown<'by'>,
	CompanionInputFieldNumber<'position'>,
	CompanionInputFieldTextInput<'name'>,
	CompanionInputFieldDropdown<'item'>,
] {
	const items = choices.serviceItems()
	return [
		{
			id: 'by',
			type: 'dropdown',
			label: 'Find the item by',
			disableAutoExpression: true,
			choices: [
				{ id: 'position', label: 'Position in the service' },
				{ id: 'name', label: 'Name' },
				{ id: 'item', label: 'Choosing it from this service' },
			],
			default: 'position',
		},
		{
			id: 'position',
			type: 'number',
			label: 'Item number',
			description: 'The first item is 1. Headers and notes are not counted.',
			default: 1,
			min: 1,
			max: 999,
			asInteger: true,
			clampValues: true,
			isVisibleExpression: "$(options:by) == 'position'",
		},
		{
			id: 'name',
			type: 'textinput',
			label: 'Item name',
			default: '',
			useVariables: true,
			isVisibleExpression: "$(options:by) == 'name'",
		},
		{
			id: 'item',
			type: 'dropdown',
			label: 'Item',
			choices: items,
			default: Choices.first(items),
			allowCustom: true,
			isVisibleExpression: "$(options:by) == 'item'",
		},
	]
}

/** The built-in layers of the room, bottom to top, by the ids MxU Slides stores. */
export const LAYERS: DropdownChoice<string>[] = [
	{ id: 'videoInput', label: 'Video Input' },
	{ id: 'loopingVideos', label: 'Background Media' },
	{ id: 'stillGraphics', label: 'Still Graphics' },
	{ id: 'videos', label: 'Foreground Videos' },
	{ id: 'slide', label: 'Slide' },
	{ id: 'overlays', label: 'Overlays' },
	{ id: 'alerts', label: 'Alerts' },
]

/** What Clear can take down, by the names the API uses. */
export const CLEAR_TARGETS: DropdownChoice<string>[] = [
	{ id: 'slides', label: 'Slides' },
	{ id: 'media', label: 'Media' },
	{ id: 'overlays', label: 'Overlays' },
	{ id: 'audio', label: 'Music' },
	{ id: 'alerts', label: 'Alerts' },
	{ id: 'inputs', label: 'Inputs' },
]

export const ON_OFF_TOGGLE: DropdownChoice<string>[] = [
	{ id: 'toggle', label: 'Toggle' },
	{ id: 'on', label: 'On' },
	{ id: 'off', label: 'Off' },
]

/** Resolves On / Off / Toggle against the current value. */
export function resolveToggle(mode: unknown, current: boolean): boolean {
	const chosen = text(mode)
	return chosen === 'toggle' ? !current : chosen === 'on'
}
