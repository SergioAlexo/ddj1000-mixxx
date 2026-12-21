# Capture plan: pad colours and pad effects (gaps list)

Fills the "Not yet captured" list in [`REKORDBOX_LEDS.md`](REKORDBOX_LEDS.md) and the open work in
[`CAPTURING.md`](CAPTURING.md) §6. One session, rekordbox 7 + DDJ-1000, USBPcap (see CAPTURING.md §1).
Write the wall-clock time (or stopwatch time from capture start) next to each step; the decoder logs are in seconds.

Two sessions keep the files small: **A** (colours, no audio needed) and **B** (playing, effects, running states).
Load a normal track with 2+ hot cues possible on decks 1 and 2 (decks 3/4 in step A9).

## Session A: `pads-colours`

| # | Do (one thing at a time, ~2 s apart) | Fills the gap |
|---|---|---|
| A1 | Deck 1: set hot cue A, then change its colour through **all 16 palette colours in order** (rekordbox colour picker), then clear | hot cue palette -> colour number table |
| A2 | Set hot cues A-H with the default colour, then clear all | per-pad idle state |
| A3 | Hold each hot cue pad A-H for 1 s (cue set) | hot cue pressed colour |
| A4 | Set a **memory cue**, then a **saved loop** (hot cue page, orange) | memory cue / loop colours |
| A5 | PAD FX 1 page 1, then page 2: hold every pad 1-8, 1 s each | PAD FX 1 pressed states |
| A6 | PAD FX 2 page 1, then page 2: hold every pad 1-8 | PAD FX 2 pressed states |
| A7 | KEYBOARD mode: enter it, press every pad, change the key range if rekordbox allows | KEYBOARD colours |
| A8 | SAMPLER: load a sample into slots 1, 2, 3 (page 1), then 5 (page 2); trigger each; stop each | loaded / playing / empty |
| A9 | Repeat A2 with **deck 2**, then load a track on **deck 3** and **deck 4** and set one cue on each | does rekordbox light pads 0x9B-0x9E |
| A10 | Hold **SHIFT** and go through every pad mode button, press pads 1-8 in each | SHIFT pad channels 0x99/0x9A |

## Session B: `pads-playing`

| # | Do | Fills the gap |
|---|---|---|
| B1 | Play from a hot cue, release, pause. Repeat on deck 2 | CUE / PLAY LED states while playing |
| B2 | BEAT LOOP page 1 and 2: hold each pad, let the loop run 4 s, exit | active loop pad blink/colour |
| B3 | BEAT JUMP: press each pad 1-8 on both pages while playing | jump pad feedback |
| B4 | Manual loop in / out, reloop, loop halve / double | LOOP button LEDs |
| B5 | PAD FX 1: hold a pad **and keep it held for 5 s** (effect running), release | running-effect animation (blink / pulse) |
| B6 | SYNC on, SYNC off, MASTER on a deck, tempo range button cycle | SYNC / MASTER LEDs |
| B7 | KEY SHIFT: press pads, return to centre | key-shift centre blink |
| B8 | Load a track with different hot cue colours already saved (re-load the A1 track) | what rekordbox sends on load |

## Decode and compare

```
python tools\decode_capture.py captures\<file>.pcap captures\<outdir>
python tools\pad_colors.py captures\<outdir> 97        # deck 1 pads
python tools\pad_colors.py captures\<outdir> 99        # deck 1 SHIFT pads
python tools\midi_summary.py captures\<outdir>
```

Then update the tables in `REKORDBOX_LEDS.md`, `tools/pad_colour_flyer.py`, and the mapping (`PAD_COLOURS.md`).
