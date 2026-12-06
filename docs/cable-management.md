# Cable management

Everything bolted to the free end of the thrust cell (pivot B, coupler C, adapter D and the motor) is weighed by the
cells. Any cable that crosses from that assembly to the fixed frame adds a force: if it is stiff, tight or moves, it
shows up as thrust or torque that the propeller did not produce. Electrical noise is the second concern: phase
wires carry fast switching currents next to millivolt load-cell signals.

<p align="center"><img src="images/dg_cables.png" width="900" alt="Cable routing, top view"></p>

## Cables that cross to the moving assembly

| Cable | From | Notes |
|---|---|---|
| Three motor phases | Motor to ESC | The heaviest and stiffest; the main source of parasitic force |
| MPU6050 (4 wires) | Adapter D to J5 | Light, but it moves with the motor |
| Torque cell (4 wires) | Torque cell on B to its HX711 | Rides on B, so it crosses too |

The thrust cell's cable leaves from its fixed end on A and does not cross.

## Rules

1. **Flexible wire.** Silicone-insulated, fine-stranded wire for the phases (12 AWG for 40 A) and thin, flexible
   cable for the MPU6050 and the torque cell.
2. **Tie close to the rotation axis.** Fix the phases and the MPU6050 cable to C with a cable tie or a printed clip as
   close as possible to the shaft axis. Near the axis, a given cable force produces the smallest torque.
3. **One exit point.** Let all crossing cables leave the moving assembly together, at one point next to the axis,
   below it.
4. **Service loop.** Between the exit and the frame, leave a hanging U loop of about 80 to 120 mm, slack in every
   direction. The loop must not touch the frame, the table or the cage, and must not swing into the propeller.
5. **Strain relief on the frame.** Anchor the bundle to the boom right after the loop (clip or tie on a T-nut), so that
   tugging the cable further down never reaches the head.
6. **Separate power and signal.** Run power (phases, battery leads) along one side of the boom and the load-cell, I2C
   and USB cables along the other. Cross them at right angles if they must cross.
7. **Twist signal pairs.** Twist each load-cell cable, the I2C cables (SDA with GND, SCL with GND) and the stop-button
   leads. Keep the HX711 modules close to the cells.
8. **USB.** Short cable with ferrites, away from the phases; an isolator if the PC is on mains power.
9. **Power on the base.** Battery, disconnect, fuse and PM03D on the base of the frame, away from the signal side; the
   ESC on the frame (never on the moving assembly), ventilated.
10. **Label** every connector end with its function and pin 1.

## Cable test

Do it with the bench tared, disarmed and the battery connected (cables in their running position):

1. Watch thrust and torque in Monitor with a narrow scale.
2. Lift, push and twist each crossing cable gently, one at a time, near the frame anchor.
3. The readings must not change by more than the idle noise. If they do, lengthen the loop, move the tie closer to
   the axis or move the anchor, and repeat.
4. Record "cable test passed" in the test set-up notes.

Repeat it whenever the motor, the ESC or any crossing cable changes. A failed cable test shows up in the data as a Q
against T line that does not pass through the origin.
