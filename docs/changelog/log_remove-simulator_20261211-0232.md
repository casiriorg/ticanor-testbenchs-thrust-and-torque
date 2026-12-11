# Remove the end-user "Use simulator" feature

The in-app "Use simulator" button added little value for an end user and was removed from
the interface and the documentation, per feedback that it is not worth the UI surface.

- Removed the "Use simulator" button and the "Simulator" status chip from
  `app/src/components/SafetyBar.tsx` and `app/src/views/LiveView.tsx`.
- Removed the Tauri `connect_simulator` command (`app/src-tauri/src/controllers/connection.rs`,
  registration in `main.rs`) and the frontend `connectSimulator` method
  (`app/src/services/backend.ts`, `tauriBackend.ts`, `mockBackend.ts`).
- Removed the now-unused `conn.useSimulator`/`conn.simulated` i18n keys and the `.chip.sim`
  CSS rule; reworded `conn.waiting` to no longer mention the simulator.
- Updated `README.md` and `app/CLAUDE.md` to stop pointing at "Use simulator" for a
  no-hardware trial; `README.md` now points at `npm run dev` (browser UI with demo
  recordings) instead.
- Updated the manual (`docs/manual/src/c2_3.js`, `c2_4.js`) to drop the "Usar simulador"
  mentions in the software-install and connection-procedure steps.
- The in-process Rust simulator itself (`transport::sim::SimDevice`,
  `Bench::connect_simulator()`) is unchanged: it is exercised directly by the
  `bench_sim.rs` integration test suite and is not part of the end-user feature being
  removed here.
