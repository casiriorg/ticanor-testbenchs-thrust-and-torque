# A zero button for PWM2 too, and "Acelerador 2" fixed in the channel cards

- The reset/zero button (previously only on PWM1's slider) now has an identical twin on
  PWM2's slider when a second ESC is available: it makes the same sense there as on PWM1,
  since the two channels can be driven independently (`profile.esc2Mode === "independent"`),
  so an operator may need to zero one without the other. Both call `abortProfile()` then
  their own `setThrottle(2)(0)`, exactly like PWM1 already did.
- Pulled the per-channel setpoint/applied/pulse block out of `ThrottlePanel`
  (`app/src/views/LiveView.tsx`) into a new `PwmChannel` component, reused for both
  channels with a small "PWM1"/"PWM2" tag (new `.pwm-tag` style) in front of the line. The
  two channels now read identical labels ("Consigna"/"Aplicado", not "Consigna Acelerador
  2"/"Aplicado Acelerador 2"), so `throttle.setpoint2`/`throttle.applied2` were no longer
  needed and were removed from `en.json`/`es.json`.
- Separately, the Monitor screen's readout cards still showed the second throttle channel
  as "Throttle 2" even in Spanish, while the first showed correctly as "Acelerador":
  `utils/units.ts`'s `prettyChannelName()` translates the firmware's `throttle` channel
  name through `lib.throttle`, but `thrott2` was hardcoded to the literal English "Throttle
  2" in `CHANNEL_NAME_OVERRIDES`, on the reasoning (per its comment) that it had no natural
  translation in every language. That reasoning did not actually hold for this one (unlike
  `rpm`/`ir_level`/the accelerometer axes, which are genuinely just acronyms): added
  `lib.throttle2` ("Throttle 2" / "Acelerador 2") and moved `thrott2` into
  `CHANNEL_NAME_KEYS` alongside `throttle`, so it now localizes the same way.

UI-only, no Rust/firmware changes.
