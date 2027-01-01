## MxU Slides

Control [MxU Slides](https://getmxu.com), the presentation app for churches and live events, from a Stream Deck or any other surface: slides and sections, clears, timers, media, overlays, alerts, music, tracks, the audio mixer with live meters, screens, transitions, recording and streaming, and drawing on an iPad.

The module keeps one live connection to MxU Slides. Buttons and variables follow the app the moment something changes there, and lists (timers, Action Combos, overlays, mixer strips and so on) refresh when the library does.

## Requirements

- MxU Slides on a Mac on the same network (or the same computer).
- Companion 5.0 or newer.
- Most of the module works with any MxU Slides that has the Local API. The parts marked **1.1** below need an MxU Slides with API 1.1 or newer. Against an older one those actions do nothing and write one line to the log: "needs a newer MxU Slides". The parts marked **new** came to MxU Slides after its first version with API 1.1; update MxU Slides to use them.

## Setup

### 1. Turn on the API in MxU Slides

In MxU Slides, open **Settings › Network & API**.

![Settings, Network and API, in MxU Slides](help-images/slides-network-api.png)

1. Turn on **Serve the API**.
2. **Connect at** shows the address and port to use in Companion. **Default key** is a key that can run the show; the button beside it copies it.
3. To give Companion a key of its own, open **Manage Keys…**

### 2. Pick a key

Every device that connects needs a key. In **Manage Keys…**, name the device, pick **Operate** and press **Create**. The key is shown once, so copy it then.

![Access Keys in MxU Slides](help-images/slides-access-keys.png)

| Key     | What it can do                                                                           |
| ------- | ---------------------------------------------------------------------------------------- |
| Watch   | See what is live. Feedbacks and variables work; buttons that change anything do not.     |
| Operate | Everything Watch sees, plus running the show. **This is the one to use with Companion.** |
| Manage  | Everything Operate does, plus creating and editing content. The module does not need it. |

### 3. Add the connection in Companion

Add a **MxU: Slides** connection and fill it in:

![The connection's settings in Companion](help-images/companion-connection.png)

- **MxU Slides on the network** lists every MxU Slides that has its API turned on. Pick yours, or leave it on **Manual** and type the **Address** and **Port** from _Connect at_ in MxU Slides. When MxU Slides runs on the same computer as Companion, the address is `127.0.0.1`.
- **API key**: paste the key.
- **Live audio meters** and **Slide pictures** can be turned off if you do not use them. **1.1**

The connection shows **OK** once it is connected. If the key is a Watch key it says so, and buttons will not act until you give it an Operate key.

## Presets

Open the **Presets** tab and pick the connection. Every preset is drawn to fit the whole key, with Companion's top bar on or off.

![Presets](help-images/presets.png)

Every button follows one rule: grey means off, or nothing to act on right now; white means you can press it any time; color means it is on, and pressing it turns it off. A clear button is grey while its layer is empty and red while it has something to clear. Play keys are grey when stopped, a green Pause while running and a white Resume while paused; Stop is red while there is something to stop.

| Section           | What is in it                                                                                                                                                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Slides            | Previous, Next, Current and Next with the slide picture (**1.1**), eight section buttons that take the names and colors of the live song (**1.1**), and one-thing buttons: Current and Next picture, Current and Next section, the slide number (4 / 8) and Slides Left                          |
| Service           | Previous item, Next item, Start Service, End Service (hold it for a second), Pause and Complete for the current item, Take Over Timing, and 16 buttons that take the names and colors of the items of the service (**1.1**)                                                                      |
| Songs             | Key Up, Key Down, the key and the arrangement of the current song, and a mute for each row of its timeline (**new**)                                                                                                                                                                             |
| Clear             | Clear All, and Slide, Media, Overlays, Music, Alerts, Inputs                                                                                                                                                                                                                                     |
| Action Combos     | One per combo, in the color and with the icon it has in MxU Slides (**1.1** for color and icon)                                                                                                                                                                                                  |
| Timers            | Per timer: the time on a button, Start / Pause, Reset, and add and subtract buttons for 1s, 5s, 10s, 15s, 30s, 1 min and 5 min (**1.1**)                                                                                                                                                         |
| Media             | Play / Pause with the time left, Restart, skip back and forward                                                                                                                                                                                                                                  |
| Video Inputs      | One per camera, NDI or Blackmagic input (**1.1**)                                                                                                                                                                                                                                                |
| Overlays          | One per overlay                                                                                                                                                                                                                                                                                  |
| Alerts            | One per alert preset, and Hide Alert                                                                                                                                                                                                                                                             |
| Music             | One per playlist, Play / Pause, Next, Stop                                                                                                                                                                                                                                                       |
| Tracks            | Play / Pause with the time left, Rewind, Jump Now, Loop, Fade Out, Fade In, Next Song, Current and Next section, twelve section buttons that take the names and colors of the song, and one per section name in MxU Slides (**new**)                                                             |
| Audio Mixer       | A strip per input, mix and output with name, level, meter and state, and a second set made for dials (**1.1** for mixes, outputs and live meters). The same for the tracks and each of their channels, In-App Music, In-App Videos, each music player and audio devices (**new**)                |
| Transitions       | One per transition, for slides and for media (**new**)                                                                                                                                                                                                                                           |
| OSC and RossTalk  | On / Off and Reconnect for each device (**new**)                                                                                                                                                                                                                                                 |
| Screens           | One per Output Preset, one per Confidence Monitor layout (**1.1**), Identify (**1.1**)                                                                                                                                                                                                           |
| Record and Stream | Record and Stream, each with the time it has been running (**1.1**)                                                                                                                                                                                                                              |
| Scheduler         | The Scheduler switch, and Run Now for each trigger                                                                                                                                                                                                                                               |
| System            | Lock, Pull Updates, Take Over                                                                                                                                                                                                                                                                    |
| Draw              | Drawing on / off, Clear Drawing, Delete Drawing, All Screens, Undo, Reset Zoom, Eraser, Message Notes, Presets 1 to 6. Also Slides Keep Drawings, the tools, the color palettes and their five colors, Streamline, the size and side of the message notes, and the timer in the footer (**new**) |

The timer bar turns amber when the timer is in warning, and the whole button turns red when it is over. The Service Tracking timers are run by MxU Slides itself, so they have a display button only.

### Dials

The mixer presets under **for dials** are made for a Stream Deck + dial or any other encoder: turn to ride the level, press to mute. A slow turn moves the level 1 dB for each click. A fast spin moves up to 4 dB for each click, so a fader can come down in one turn of the hand and still be set exactly. No level goes above 0 dB.

On a Stream Deck +, the screen above a dial and the dial itself are two buttons in Companion, one under the other. Put the same preset on both: the screen shows the level, and the dial moves it.

For steps that stay the same, turn off **Bigger steps on a fast spin** on both turns of the button. **Step (dB)** is the size of one click.

Streamline and the text size of the message notes, under Draw, work on a dial too.

A dial that is spun can move several clicks at once. Companion 5.1 and newer tell the module how many; an older one counts each move as one click.

### Building your own buttons

Two elements are offered for layered buttons, in the element list under this connection: **Mixer channel strip** and **Stereo level meter**. Wire their options to the value feedbacks below (for example _Mix: level meter_ into a local variable, then that variable into the meter).

## Actions

- **Slides and service**: Slide: Next, Slide: Previous, Slide: Go to slide, Slide: Go to section (**1.1**), Service: Next / Previous item, Go to item, Start, End, Take Over timing, and Pause, Resume or Complete the current item (**1.1**), Service: Select service
- **Songs**: Song: Key, Song: Arrangement, Timeline: Mute row (**new**)
- **Clear**: Clear All, Clear, Clear Layer
- **Media**: Media: Play item, Video: Play, Pause, Restart, Seek, Video Input: Go live (**1.1**)
- **Tracks**: Timeline: Play, Pause, Rewind (**1.1**), Seek, Tracks: Play section, Tracks: Jump Now, Next Section, Fade Out, Fade In, Next Song, Tracks: Loop section, Tracks: Play song next (**new**)
- **Overlays and alerts**: Overlay: Show, Hide, Toggle, Alert: Show preset, Alert: Show text, Alert: Hide
- **Timers**: Timer: Start, Pause, Reset, Timer: Set length or end time (**1.1**), Timer: Add or subtract time (**1.1**)
- **Music**: Music: Play playlist, Music: Play item, Music: Play / Pause, Next, Previous, Seek, Stop
- **Audio mixer**: Input: On / Off, Input: Mute, Input: Set level, Input: Nudge level, and Mute, Set level and Nudge level for mixes and outputs (**1.1**), and for tracks, In-App Audio, music players and audio devices (**new**)
- **Screens**: Output Preset: Switch, Confidence Monitor: Set layout (**1.1**), Screens: Identify (**1.1**), Transition: Set (**new**)
- **Record and stream**: Recording: Start, Stop (**1.1**), Stream: Start, Stop (**1.1**)
- **Draw**: Drawing: Enabled / Disabled, Drawing: Clear, Drawing: Delete, Drawing: All Screens, This Slide, Draw: Undo, Reset Zoom, Switch Preset, Eraser, Set Color, Set Size, Set Opacity, Update Preset, Setting, Message Notes, and Drawing: Each Slide Keeps Its Drawing. Draw: Show / Hide Tools, Set Brush, Color Palette, Color from the Palette, Streamline, Message Notes Text Size and Side, Timer in the footer, Timer that takes over the footer (**new**)
- **Automation and system**: Action Combo: Run, Scheduler: On / Off, Scheduler trigger: Pause, Resume, Run now, MIDI device: On / Off, Lock: On, Off, Pull Updates, Follow: Take Over, Hand Back, OSC device and RossTalk device: On, Off, Reconnect (**new**)

Slide and section numbers start at 1, as in the grid in MxU Slides. Amounts of time can be typed as seconds (`90`), a clock (`1:30`) or with units (`5m`, `1h 30m`). Text fields take variables.

A section can be found by its position or by its name. By name, one button works in every song: _Chorus_ and _Chorus 1_ are the same section, and one that comes back is the next one coming up.

A timer can have time added or subtracted whether it is running or not. Before it is started, the change becomes the timer's length. While it runs, the change is for this run only, and Reset goes back to the length it had.

## Feedbacks

- **Show**: Something is live (per clear target, per layer, or anything at all), Live presentation is, Live slide number is, Live section is (**1.1**), Overlay is live, Alert is showing, Service is (**1.1**), Service item is current, Current item is running, paused or stopped, Another computer tracks the service (**1.1**)
- **Songs and tracks**: Timeline is playing (**1.1**), Tracks: section is, Tracks are (a section is picked, looping, fading), Song key is, Song arrangement is, Timeline row is muted (**new**)
- **Media**: Video is playing, Music is playing, Music is paused, Video input is live (**1.1**)
- **Timers**: Timer is running, paused, in warning or over
- **Audio mixer**: Input is on, Input is muted, Mix is muted, Output is muted (**1.1** for outputs), and muted for tracks, In-App Audio, music players and audio devices (**new**)
- **Screens**: Output Preset is active, Confidence Monitor layout is, Transition is (**new**)
- **Record and stream**: Recording, Streaming (**1.1**)
- **Draw**: Drawing is enabled, Drawing: The slide has a drawing, Drawing: All Screens, This Slide is on, Draw: Preset in hand, Eraser in hand, Zoomed in, Color is, Brush is, Setting is on, Message notes are open, Drawing: Each slide keeps its drawing. Tools are shown, Color palette is, Color of the palette is in hand, Message notes side is, Timer in the footer is (**new**)
- **System**: Lock is on, Updates are waiting, Scheduler is on, Scheduler trigger is enabled, MIDI device is on, This computer's role is, OSC device is, RossTalk device is (**new**), MxU Slides is not responding

Value feedbacks, for texts, colors, pictures and gauges on layered buttons: Show: a value, Section: name or color, Slide picture (**1.1**), Video: a value, Timer: a value, Tracks: a value, Tracks: name or color of a section, Song: a value, Service item: name or color, a value and a level meter for each kind of mixer strip (**1.1**), Recording or stream: time running (**1.1**), Draw: a value, Draw: Color of the palette.

## Variables

- **Show**: `deck_name`, `slide_number`, `slide_count`, `slides_left`, `slide_name`, `slide_text`, `slide_notes`, `next_slide_text`, `next_slide_notes`, `build_step`, `build_count`, `section_name`, `section_color`, `next_section_name`, `section_1_name` to `section_8_name`, `service_name`, `service_state`, `service_time`, `service_tracked_by`, `service_item_state`, `service_item_1_name` to `service_item_16_name`, `current_item`, `next_item`, `fired_by`
- **Each timer**, named after the timer (a timer called Sermon gives `timer_sermon`): the time as MxU Slides shows it, then `_hms` (h:mm:ss), `_ms` (m:ss), `_seconds`, `_state`, `_name`, `_length`. For a format of your own, use `_seconds` in an expression.
- **Video**: `video_name`, `video_position`, `video_remaining`, `video_length`, `video_playing`, and the same for `video_foreground_…` and `video_background_…`
- **Music**: `music_playlist`, `music_track`, `music_position`, `music_remaining`, `music_playing`
- **Tracks**: `tracks_song`, `tracks_playing`, `tracks_section`, `tracks_section_remaining`, `tracks_next_section`, `tracks_position`, `tracks_remaining`, `tracks_loop`, `tracks_section_1_name` to `tracks_section_12_name`
- **Song**: `song_key`, `song_key_written`, `song_arrangement`
- **Each strip of the mixer**, named after it: `input_pastor_name`, `_db`, `_muted`, `_on` (inputs), `_meter`, and the same after `mix_`, `output_`, `track_`, `app_`, `player_` and `device_`
- **Screens**: `output_preset`, and `confidence_<screen>_layout` for each Confidence Monitor
- **Transitions**: `transition_slide`, `transition_media`
- **Alert**: `alert_text`, `alert_target`
- **Record and stream**: `recording`, `recording_time`, `streaming`, `streaming_time`
- **Timecode**: `timecode`, `timecode_state`, `timecode_rate`
- **Scheduler**: `scheduler`, `scheduler_next_name`, `scheduler_next_time`
- **Draw**: `draw_enabled`, `draw_preset`, `draw_brush`, `draw_color`, `draw_size`, `draw_opacity`, `draw_eraser`, `draw_zoomed`, `draw_has_drawing`, `draw_all_screens`, `draw_notes_open`, `draw_preset_1_name` to `draw_preset_6_name` (and `_brush`, `_color`, `_size`, `_opacity`), `draw_setting_<setting>` for each Draw setting, `draw_keep`, `draw_tools_shown`, `draw_palette`, `draw_palette_color_1` to `draw_palette_color_5`, `draw_streamline`, `draw_notes_size`, `draw_notes_side`, `draw_timer`, `draw_timer_take_over`
- **System**: `api_version`, `computer_name`, `lock`, `updates_waiting`, `in_charge`, `health`

Timers, video, music and tracks times are counted by the module once a second from what MxU Slides sends when they start, so they keep moving without asking MxU Slides again. Every variable is emptied when the connection drops and filled again when it comes back.

## Good to know

- **A button did nothing.** Open the log for this connection. A command MxU Slides refuses is written there with its reason, against that action only; the connection stays OK.
- **"needs a newer MxU Slides".** That action needs API 1.1 and the MxU Slides you are connected to is older. Update MxU Slides.
- **The connection says it cannot reach MxU Slides.** Check that _Serve the API_ is on, that the address and port match _Connect at_, and that both computers are on the same network. The module keeps trying on its own.
- **A backup computer that follows the booth computer** refuses buttons while it is backing up, so a button wired to both computers runs once. _Follow: Take Over_ puts the backup in charge.
- **Draw.** Draw buttons act on every iPad drawing on the computer you are connected to, which does what a tap on that iPad would. Their lights and variables follow the iPad that last changed its tools, and stay empty until an iPad in Draw has changed one. Size is a place on the iPad's Size slider: 0% is the brush's smallest, 100% its largest. A computer from before Draw's buttons writes one line to the log for each press.
- **The service and its songs.** The items, the key and the arrangement are read again when another service opens, when the library changes and after one of the module's own buttons changes them.
- **End Service** saves the timing of the service and cannot be undone, so its preset needs the key held for a second.
- **The Lock and MIDI devices.** MxU Slides does not announce changes to these. The module reads the Lock again whenever the show or the library changes, and both whenever one of its own buttons changes them. A Lock flipped by hand in MxU Slides can take until the next slide to show on a button; a MIDI device switched by hand shows after the connection restarts. The Lock and MIDI toggle buttons always read the current state first, so they never toggle the wrong way.

## Credits

The icons on the preset buttons are from [Lucide](https://lucide.dev), used under the ISC License. Copyright (c) 2026 Lucide Icons and Contributors. Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies. THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

Some of those icons are derived from [Feather](https://feathericons.com), used under the MIT License. Copyright (c) 2013-present Cole Bemis. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
