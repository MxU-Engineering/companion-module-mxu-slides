import type { CompanionActionDefinitions } from '@companion-module/base'
import { audioActions, type AudioActions } from './actions/audio.js'
import { drawActions, type DrawActions } from './actions/draw.js'
import { mediaActions, type MediaActions } from './actions/media.js'
import { roomActions, type RoomActions } from './actions/room.js'
import { serviceActions, type ServiceActions } from './actions/service.js'
import { showActions, type ShowActions } from './actions/show.js'
import { songsActions, type SongsActions } from './actions/songs.js'
import { systemActions, type SystemActions } from './actions/system.js'
import { tracksActions, type TracksActions } from './actions/tracks.js'
import { timerActions, type TimerActions } from './actions/timers.js'
import { Choices, type SlidesContext } from './context.js'

export type ActionsSchema = ShowActions &
	ServiceActions &
	SongsActions &
	MediaActions &
	TracksActions &
	TimerActions &
	AudioActions &
	SystemActions &
	RoomActions &
	DrawActions

/** Every action, with its lists built from what the connected MxU Slides has. */
export function GetActions(ctx: SlidesContext): CompanionActionDefinitions<ActionsSchema> {
	const choices = new Choices(ctx.state)
	return {
		...showActions(ctx, choices),
		...serviceActions(ctx, choices),
		...songsActions(ctx),
		...mediaActions(ctx, choices),
		...tracksActions(ctx),
		...timerActions(ctx, choices),
		...audioActions(ctx, choices),
		...systemActions(ctx, choices),
		...roomActions(ctx, choices),
		...drawActions(ctx, choices),
	}
}
