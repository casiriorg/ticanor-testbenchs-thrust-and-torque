# Bill of materials

Everything needed to build one bench with one motor, as in the reference build. Quantities are per bench. The same
list, with status and notes, is kept in the Spanish manual (`docs/manual/`, chapter 7).

## Frame and measurement head

| Item | Qty | Specification and notes |
|---|---|---|
| 2020 aluminium profile | 5 to 6 | Cross base (2), column (1), brace (1), boom (1); lengths to suit the space |
| Corner brackets, T-nuts and M5 screws | lot | T-nuts for 6 mm slot |
| Printed parts A, B, C, D | 1 each | ASA, from `hardware/cad/print/`; printed cable clips for the electronics |
| 10 kg bar load cell | 2 | Thrust and torque; check length (75 or 80 mm) and thread (M4 or M5) |
| Bearings 1/8 × 1/4 × 7/64 in (R144) | 2 | Shielded |
| Steel shaft 1/8 in (3.175 mm) | 1 | 25 mm long, with a flat for the set screw |
| Brass heat-set inserts | 1 + 4 + 2 | M2 × 4, M3 × 6, M4 × 10 (all in C) |
| M4 screws and nut | about 8 | Load cells to A and B; one M4 × 40 as the torque rod, with lock nut |
| M3 screws and M2 set screw | 4 + 1 | D to C; C to the shaft |

## Electronics

| Item | Qty | Specification and notes |
|---|---|---|
| Arduino Nano (ATmega328P, CH340) | 1 | On female headers on the interface board |
| HX711 module | 2 | One per cell, channel A, gain 128, RATE high (80 SPS) |
| MPU6050 (GY-521) | 1 (+1) | Motor unit on J5; optional frame unit on J6 with AD0 high |
| Infrared RPM module (TCRT5000 or similar) | 1 | Digital and analog outputs; reflective tape for the motor bell |
| Holybro PM03D power module | 1 | I2C voltage and current, up to 6S, ESC on its pads; 6-pin CLIK-Mate cable |
| ESC MAD AMPX 40A (2 to 6S) | 1 | Standard PWM, no BEC, no telemetry |
| Short USB cable with ferrites | 1 | Nano to PC |
| USB isolator, full speed (ADuM3160 class) | 1 | Recommended, optional |

## Interface board

| Ref | Item | Qty | Specification |
|---|---|---|---|
|  | Stripboard (or the future PCB) | 1 | About 30 × 90 mm usable area; four M2.5 mounting holes |
|  | Female header 1 × 15, 2.54 mm | 2 | Socket for the Nano |
| J1, J4, J5, J6, J7, J9 | JST XH 4-pin vertical header (B4B-XH-A) | 6 | Plus housings and crimp contacts for the cables |
| J8, J10 | Pin header 1 × 3, 2.54 mm | 2 | Servo-style ESC connectors (J10 optional) |
| JP1, JP2 | Molex KK254 2-pin header | 2 | Plus housings and crimps for the stop button cable |
| R1, R3 | Resistor 220 Ω, 1/4 W | 2 | Series on the ESC signal |
| R2, R4 | Resistor 10 kΩ, 1/4 W | 2 | Pull-down on the ESC side |
| C1, C3 | Ceramic capacitor 100 nF, 50 V | 2 | Next to J1 and J4 |
| C2, C4 | Electrolytic capacitor 10 µF, 10 V or more | 2 | Next to J1 and J4, mind the polarity |
|  | Hook-up wire, solder, heat shrink | lot | |

## Safety

| Item | Qty | Specification and notes |
|---|---|---|
| Emergency stop, 22 mm, twist release, **2 NC** | 1 | One contact per ESC. Examples: Omron A22E-S-02, Schneider Harmony XB5AS84462, IDEC XW1E-BV402M-RH; generic LA38 with two NC contacts (test the contacts before trusting it). A 1 NO + 1 NC button is not enough for two ESCs |
| Enclosure for the button | 1 | Yellow, one 22 mm hole, cable gland; 2-core cable per contact to JP1/JP2 |
| Battery disconnect | 1 | XT90-S anti-spark loop key on a lanyard, or an inline switch of 60 A or more |
| Battery fuse | 1 | Rated 58 V DC or more; current sized to the ESC and wiring (common automotive fuses are 32 V DC) |
| Propeller cage | 1 | PVC frame and steel hexagonal mesh, see `docs/pending/cage.md` |
| Buzzer (next board revision) | 1 | Active 5 V buzzer with NPN transistor and base resistor, on D12 |

## Power and test items

| Item | Qty | Specification and notes |
|---|---|---|
| LiPo battery up to 6S | 1 | XT60 or XT90 in good condition |
| Motor and propeller | 1 | Those under test |
| Power wire | lot | 12 AWG silicone for 40 A |
| Calibration kit | 1 | Torque lever fixed with the D-C M3 screws (holes 38.2 mm from the axis), lug on D, low-stretch string, low-friction pulley |
| Reference scale | 1 | 10 kg or more, 1 g resolution |
| Calibration masses | set | Weighed on the reference scale |

## Tools

Hex keys (0.9, 2, 2.5, 3, 4 mm), calliper, square; soldering iron with insert tips (220 to 250 °C in ASA); multimeter;
3.2 mm drill or reamer and a fine file; heat shrink, cable ties, isopropyl alcohol, medium thread locker (metal on
metal only, it can crack ASA).
