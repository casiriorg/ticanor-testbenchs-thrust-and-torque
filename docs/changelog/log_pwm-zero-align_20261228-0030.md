# Zero button realigned to the slider track, not the whole label block

`PwmChannel`'s row (`app/src/views/LiveView.tsx`) centered the zero button against the full
height of its `label.slider` sibling, text line and track together, which pulled the button
up above the track itself (the label text sits above the track, so the block's vertical
midpoint lands between the two). Added a `.pwm-row` class (`align-items: flex-end`) so the
button lines up with the bottom of that block, i.e. the track, instead of the block's middle.
