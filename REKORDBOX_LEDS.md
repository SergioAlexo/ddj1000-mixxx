# What rekordbox sends to the LEDs and pads

Source: `captures/rekordbox-clean-20261010-0152xx.pcap`, rekordbox 7.2.18 started fresh, DDJ-1000, no hot cues set,
no sample loaded, a track loaded on deck 1 around t=80 s. Tools: `tools/pad_colors.py`, `tools/decode_capture.py`.
Pad note = `mode*16 + (page-1)*8 + (pad-1)`; deck 1/2 pads = channels 0x97/0x98, deck 1/2 SHIFT pads = 0x99/0x9A,
decks 3/4 = 0x9B-0x9E (rekordbox sends 0 there).

## Static pad colours (what rekordbox sends at init, colour number 1-127)

| Mode | Page | rekordbox pads 1-8 |
|---|---|---|
| PAD FX 1 | 1 | 73 78 78 65 69 69 86 65 |
| PAD FX 1 | 2 | 73 120 78 65 69 69 86 65 |
| PAD FX 2 | 1 | 73 73 73 73 73 73 73 73 |
| PAD FX 2 | 2 | 73 73 73 73 69 69 69 69 |
| BEAT JUMP | 1 | 106 106 101 101 101 101 106 106 |
| BEAT JUMP | 2 | 63 x8 |
| SAMPLER | 1 | 63 x8 (nothing loaded) |
| SAMPLER | 2 | 63 109 109 109 63 109 109 109 |
| BEAT LOOP | 1 | 100 x8 |
| BEAT LOOP | 2 | 102 x8 |
| KEY SHIFT | 1 | 39 39 39 39 (0x74 blinks 64/0) 39 39 39 |
| KEY SHIFT | 2 | 9 x8 |
| KEYBOARD | - | not lit in this capture (mode never entered) |
| HOT CUE | - | 0 (no cues set; colours not captured) |

Observations
* rekordbox's colour numbers are mostly >= 64. The values 106/42, 101/38, 73/9 (differences of 64) suggest bit 6
  is a brightness flag, but Pioneer's list only says "colour number 1-127", so copying rekordbox's numbers is safer
  than relying on that.
* In this capture, pressing a pad does not make rekordbox write that pad's colour (no write on pad channels at
  press time). The second capture below shows that it does for held pads.
* Key-shift centre pad (note 0x74) blinks 64/0 about every 0.4 s.
* On a mode-button press rekordbox lights the button with value 59 (0x1B/0x1E/0x20/0x22 on 0x90/0x91),
  not 127. The unit switches mode itself on press.

## Non-pad LEDs and init writes seen from rekordbox
* 0x90-0x93: 0x0B (CUE) and 0x0C (PLAY) blink 127/0 when no track is loaded, 0x47 blinks with them (0x94 0x47 is FX on).
* Init writes on 0x90-0x93: 0x10, 0x11, 0x14, 0x15, 0x17, 0x1A, 0x35, 0x40, 0x4D, 0x50, 0x54, 0x58, 0x5C, 0x63, 0x65, 0x6A,
  0x6C, 0x6E, 0x74-0x76 (values 0, 16, 32 or 127). 0x21, 0x63, 0x6A, 0x6C, 0x74 get 32; 0x75 on decks 2 and 4 gets 16.
* 0x9F 0x40-0x4E = 127 at init, 0x9F 0x24-0x27 and 0x00-0x07 pulse early. **0x9F 0x40 = 127 takes the jog screens off
  the Pioneer logo into the deck view after the jog unlock** (confirmed on the unit, `JOG_DISPLAY_PROTOCOL.md` §2);
  0x41-0x4E are not needed for that, their meaning is unknown.
* 0xBF 0x41-0x4A: CCs at init (10, 0, 0, 64, -, 48, 16, 64, 32, 32), meaning not yet known (not needed to leave the logo).
* 0xB0/0xB1 CC 0x02: level meters, values roughly 65-94 while playing.
* SysEx: heartbeat `50 01`, plus the `0A`, `0B`, `0C` families (not in Pioneer's list).

## Second capture (`rekordbox-cues-*.pcap`, decoded4)
* Pressed-pad feedback DOES exist: while a pad is held rekordbox writes a different colour, then restores the idle one.
  Idle -> pressed: PAD FX1 73->9, 78->14, 65->1; Beat Jump 106->42, 101->38; PAD FX2 73->9; Beat Loop 100->37.
  The pressed value is the idle one minus 64 (63 for the Beat Loop and 101 cases), i.e. the same hue from the low
  half of the palette. Which of the two halves looks brighter on the unit still has to be checked by eye.
* Sampler: 63 = empty slot, 120 = loaded slot.
* Key Shift pads flicker 39 <-> 0 while pads are pressed (pressed pad goes dark).
* Hot cues: set one by one (about 0.65 s apart) as value 22 on pads 1-8 of both decks (0x97 and 0x98 identical), cleared to 0,
  then set again as 37. Only two palette colours were used, so the full hot cue palette is still unknown. A third capture
  that steps pad 1 through all 16 rekordbox palette colours in order would give the exact table.
* Deck 1 and deck 2 pad channels always receive identical writes in this capture (0x97 = 0x98), the SHIFT channels
  (0x99-0x9E) are only touched at init and for the key-shift pads.

## Hot cue palette (captures `palette` and `pads-playing`, 2026-12-20, rekordbox 7.2.19)
rekordbox has 16 hot cue colours. Each is sent as the pad LED colour number (note-on on the deck's pad channels, pads
1-16 = notes 0x00-0x0F) and as the colour byte of the jog-screen hot-cue list (`0x30`, `0x21` byte 59). The numbers
are equal for 14 colours and differ for two:

| Pad LED | 1 | 5 | 9 | 14 | 18 | 22 | 26 | 30 | 34 | 39 | 42 | 45 | 49 | 56 | 60 | 62 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Jog list / `0x21` | 1 | 5 | 9 | 14 | 18 | 22 | 26 | 30 | **32** | **38** | 42 | 45 | 49 | 56 | 60 | 62 |

* 22 is the default (green). Which swatch is which hue still has to be read off the rekordbox picker.
* Pad **37** (jog **36**) is not one of the 16: it appeared once, on two cues in the first capture (probably a saved
  loop, the orange of the mapping). An earlier version of this note listed it as the 16th colour; the 16th is **62**.
* Decks 3 and 4 do light hot cues, on channels 0x9B/0x9C (deck 3) and presumably 0x9D/0x9E (deck 4); the first capture
  only had no cues on them.
* Other new values: Beat Loop pressed 100->37 (page 1), 102->39 (page 2); Sampler loaded 109, empty 63,
  pressed/playing 109->45; PAD FX 1 pressed = idle minus 64; KEYBOARD (SHIFT channel) 1, 37, 42, 63, 64, 127.

## Memory cues (`pads-playing`, 2026-12-20)
Memory cues are not on the pads. rekordbox sends them in the jog screens' `0x2D` packet (see `PROTOCOL_REFERENCE.md`
§3.5): up to 10 entries `[min][sec][ms u16][flag]`, sorted, re-sent on every add/remove. No colour. The entry flag is
`80` at the moments LED note `0x50` (SHIFT + 4 BEAT LOOP) lights on that deck, so it may mean "a loop is running from this cue"; not verified.

## Transport, loop and sync LEDs (`pads-playing`, deck channels 0x90-0x93, values 0 or 127 only)
Every one of these is plain on/off; none takes a colour. Notes (names from the Mixxx mapping's `deckNote` table; an earlier version of this table and of the older notes had 0x0B/0x0C the wrong way round):

| Note | Button (names from the mapping's `deckNote` table) | Seen |
|---|---|---|
| 0x0B | CUE | toggles with cue/playback; 0x47 repeats it exactly (same count and times) |
| 0x0C | PLAY / PAUSE | toggles with playback; blinks with CUE when no track is loaded |
| 0x10 / 0x11 / 0x14 | LOOP IN / LOOP OUT / 4 BEAT LOOP | change in the loop sections of the session (about 104-108 s on deck 1, 182-233 s on deck 3) |
| 0x4D / 0x50 | LOOP OUT / 4 BEAT LOOP with SHIFT | change with the shifted loop functions; 0x50 also coincides with the memory cue flag above |
| 0x58 | BEAT SYNC | toggles on and off during the sync steps |
| 0x5C | SYNC leader (MASTER) | on at 52 s, off at 143 s, on at 236 s, off at 276 s on deck 1 (the deck that is master) |
| 0x1E 0x20 0x22 (deck 1), 0x1B (deck 3) | pad mode buttons | 59 on a mode change (not 127, see above) |

What each toggle means (for example "lit while the loop runs") was inferred from the times, not tested one control at a
time; confirm with a capture that notes each press.

Not compared yet with what the Mixxx mapping sends for these; check `PioneerDDJ1000.unitNote` and the deck LED code.

## PAD FX 1 right-hand pads: `9F 2A` / `9F 2B` (no visible effect on the unit)
Each press of PAD FX 1 **pad 4 or pad 8** (both pages, both decks; 16 of 16 presses in `pads-playing`) makes rekordbox
send `9F 2A 7F` (pad channels 0x97/0x98) or `9F 2B 7F` (SHIFT pads, 0x99/0x9A), once, with no off message, on top of
the pad's own LED write. **Sending it to the unit does nothing visible** (tried cold, with a matching `00`, and by
replaying the recorded start-up and the pad 4/8 presses). The jog-screen status packets and the pad LED sequence around
those presses are the same as for the other FX pads. So it is probably a notice for rekordbox's own screen effect, not an
effect of the unit. The Mixxx mapping still sends it; harmless.

## Not yet captured
* Loops saved to a pad (`type 4`) and their orange/colour. (Hot cue palette and memory cues: done, see above; still missing the hue name of each swatch.)
* Keyboard mode, loaded-sampler states, pad FX pressed state.

## Mixxx mapping vs these LED writes (checked against `Pioneer-DDJ-1000-scripts.js`, branch `ddj-1000-jog-displays`)
| LED | rekordbox (capture) | Mixxx mapping | Result |
|---|---|---|---|
| PLAY 0x0B and SHIFT 0x47 | same pattern on both | `updatePlayLed` lights both: on while playing, blinks (500 ms indicator) while paused with a track | matches |
| CUE 0x0C and 0x48 | 0x0C follows the cue; 0x48 never written | `cue_indicator` drives 0x0C and 0x48 | extra 0x48 is harmless |
| LOOP IN 0x10 / OUT 0x11 and SHIFT 0x4C / 0x4D | 0x10, 0x11, 0x4D written; 0x4C never seen | all four lit, blink while a loop runs | 0x4C extra; blink behaviour consistent with the 104-108 s section |
| 4 BEAT LOOP 0x14 / 0x50 | both change with loops | lit while a loop runs, else off | consistent |
| BEAT SYNC 0x58 | toggles with SYNC | `sync_enabled` | matches |
| SYNC leader 0x5C | on for the master deck only | `deck === master` | matches |
| Mode buttons (0x1B 0x1E 0x20 0x22 ...) | **59** | **127** (`deckLed` sends 0x7F) | differs: the unit switches mode either way, the brightness of 59 vs 127 is not compared |
| 0x63 (32 at init), 0x6B (30) | written at init | not found in the mapping | unexplained, probably not needed |
| 0x13, 0x24, 0x25, 0x29, 0x2C, 0x2D, 0x31 on deck channels | written during the session (pad-press echoes?) | not sent | unexplained |

Not checked: the actual brightness/blink timing on the unit, only the code paths.
