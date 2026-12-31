import type { CompanionActionDefinitions } from '@companion-module/base'
import { audioActions, type AudioActions } from './actions/audio.js'
import { drawActions, type DrawActions } from './actions/draw.js'
import { mediaActions, type MediaActions } from './actions/media.js'
import { showActions, type ShowActions } from './actions/show.js'
import { systemActions, type SystemActions } from './actions/system.js'
import { tracksActions, type TracksActions } from './actions/tracks.js'
import { timerActions, type TimerActions } from './actions/timers.js'
import { Choices, type SlidesContext } from './context.js'

export type ActionsSchema = ShowActions &
	MediaActions &
	TracksActions &
	TimerActions &
	AudioActions &
	SystemActions &
	DrawActions

/** Every action, with its lists built from what the connected MxU Slides has. */
export function GetActions(ctx: SlidesContext): CompanionActionDefinitions<ActionsSchema> {
	const choices = new Choices(ctx.state)
	return {
		...showActions(ctx, choices),
		...mediaActions(ctx, choices),
		...tracksActions(ctx),
		...timerActions(ctx, choices),
		...audioActions(ctx, choices),
		...systemActions(ctx, choices),
		...drawActions(ctx),
	}
}
