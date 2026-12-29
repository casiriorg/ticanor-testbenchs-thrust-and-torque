# Releases and installers

- `npm run app:build` produces the executable and, on Windows, MSI and NSIS installers. Built and smoke-tested on
  Windows for v0.1.0 (`Ticanor Testbench_0.1.0_x64-setup.exe`, `..._x64_en-US.msi`).
- `.github/workflows/release.yml` builds and attaches those two installers to a draft GitHub release whenever a
  `v*` tag is pushed; `ci.yml` runs the core/UI builds and tests on every push and PR. Exercised for the first time
  by the v0.1.0 tag, and again by v1.3.1, v1.3.2, v1.3.3, v1.3.4 and v1.3.5.
- Version 1.3: application, firmware and manual share the version number 1.3 from this release on.
- The application icon, once listed below as to do, shipped (generated from `testbench_logo.png`, applied to the
  window, the taskbar and the installers).
- To do: test install/uninstall; code signing (unsigned installers trigger SmartScreen); automatic update
  (Tauri updater) if wanted; CH340 driver note in the installer.
- Linux: builds with `libwebkit2gtk-4.1-dev`; for USB ids enable the `udev` feature of `tb-core` (needs `libudev-dev`).
