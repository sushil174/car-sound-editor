# Step 6: A/B compare

Tuning by ear is hard when you only hear one version at a time. A few seconds after a change, you no longer remember what it sounded like before. So the editor can hold two versions of a preset and flip between them instantly, while the same recording plays.

## How to use it

1. Pick a preset. Start a recording looping, or set the manual sliders.
2. Press **Pin as A**. A is now a frozen copy, and the copy you're editing is B.
3. Change sliders. The panel lists every value where B differs from A (e.g. `chip.tone  3500 → 1800`).
4. Press **B**, or click the button, to flip. The button says which one is playing and turns orange on A. The readout shows `(A)` or `(B)` after the preset name.
5. Keep the one you like, and Save it.

The sliders always edit whichever version is playing, so you can change A too. Picking another preset from the list ends the compare.

## How it works

`compare` in [src/main.js](../src/main.js) holds `{ a, b, on }`, and the playing preset is always `compare[on]`. Flipping rebuilds the sliders for that version and sends it to the audio. That's the same message a slider change sends, so the switch is instant. If the two versions use different styles (chip vs pulse), the engine node is swapped, as when you pick a preset.

The diff walks both presets and lists the values that differ, up to 12, with a count of the rest.
