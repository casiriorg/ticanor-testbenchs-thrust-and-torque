# Installation and build

This page covers the firmware flash, the application prerequisites and build commands, the test commands, and
how continuous integration and releases work. For the hardware itself, see `assembly.md`, `hardware.md` and
`cable-management.md`. For the project overview, see the root `README.md`.

## Firmware

Open `firmware/ThrustBench/ThrustBench.ino` in the Arduino IDE. Select board "Arduino Nano", processor
"ATmega328P" (use "Old Bootloader" if the first upload fails), and the correct serial port. Click Upload.
No extra libraries are needed, the firmware only uses what ships with the IDE.

Wiring for the interface board is in `hardware.md`.

## Application prerequisites

The application needs three things installed: Rust, Node.js, and the platform tools Tauri needs to build a
native window. Install them in this order.

### Rust

Install it with [rustup](https://rustup.rs). This gives you `cargo`, which both the core library and the
Tauri shell use.

### Node.js

Use a version manager instead of installing Node.js directly, so you can switch versions without conflicts.

- Windows: [nvm-windows](https://github.com/coreybutler/nvm-windows).
- macOS and Linux: [nvm](https://github.com/nvm-sh/nvm).

Install Node.js 20 or later. The CI pipeline builds with Node.js 22, so that version is a safe default.

### Tauri platform prerequisites

Tauri wraps a native window around the UI, and that native window needs a platform toolchain. Follow the
official [Tauri prerequisites guide](https://v2.tauri.app/start/prerequisites/) for your operating system.
The short version:

- **Windows.** The MSVC linker, which only ships with Visual Studio. Install the "Desktop development with
  C++" workload, either through the Visual Studio Installer or with this command:

  ```
  winget install --id Microsoft.VisualStudio.2022.BuildTools --override "--wait --quiet --add Microsoft.VisualStudio.Workload.VCTools --add Microsoft.VisualStudio.Component.Windows11SDK.22621"
  ```

  WebView2 ships with Windows 10 and 11 already, nothing extra to install there.

- **macOS.** The Xcode Command Line Tools: `xcode-select --install`.

- **Linux.** `libwebkit2gtk-4.1-dev` and a C compiler (`build-essential` on Debian and Ubuntu). To let the
  application find the board over USB, also enable the `udev` Cargo feature of `tb-core`, which needs
  `libudev-dev`.

#### Windows linker conflict

If `cargo` or `npm run app:dev` fails with `link.exe failed: exit code 1`, and the error shows
`link: extra operand ...` or `Try 'link --help'`, the wrong `link.exe` is being used. Git for Windows ships
its own `link.exe` (a hard-link utility, not a linker) in `Program Files\Git\usr\bin`, and that folder can
come before the Visual Studio tools on `PATH`.

Two ways to fix it. Either run `npm run app:dev` from a plain PowerShell or `cmd` prompt, not Git Bash. Or
open a "Developer Command Prompt for VS 2022" (or the x64 Native Tools variant), which sets up `PATH` so the
real linker is found first.

## Build and run

From the `app` folder:

```
npm install
npm run app:dev        # run the desktop application
npm run app:build      # build the executable and installers, output in app/target/release/bundle
npm run dev            # UI only, in a browser, with a mock backend, no Rust toolchain needed
```

No hardware on hand. `npm run dev` runs the UI by itself in a browser, with demo recordings to explore.

Changed only the bytes of a file under `app/src-tauri/icons/`, keeping its name the same, and the window,
taskbar or installer still shows the old icon after a rebuild. Cargo only reruns `src-tauri/build.rs` (which
embeds the icon into the Windows executable) when one of its declared inputs changes, and an icon file is not
one of them, only `tauri.conf.json` is. Run `cargo clean -p thrustbench` from `app`, then rebuild.

## Tests

From the `app` folder:

```
cargo test -p tb-core
```

This runs the core library tests against an in-process simulator, no hardware or Arduino toolchain needed.

A second, optional test compiles the real firmware source for the PC and runs the core tests against that
build instead of the simulator. It needs a C++ compiler on your machine:

```
firmware/host_sim/build.sh /tmp/tb_host_sim
TB_HOST_SIM=/tmp/tb_host_sim cargo test -p tb-core --test firmware_sim
```

## Continuous integration

Two GitHub Actions workflows live in `.github/workflows/`.

`ci.yml` runs on every push and every pull request. It has two independent jobs: `core` builds the firmware
for the PC and runs the Rust tests against it, and `ui` installs the Node.js dependencies and runs the
frontend build. Both must pass before a change is considered safe to merge.

`release.yml` runs only when a tag matching `v*` is pushed, for example `v1.3.3`. It builds the Windows
installers (an NSIS `.exe` and an MSI) and attaches them to a draft GitHub release named after the tag. To
cut a release, push a tag in that format and check the draft release it creates.

See `docs/pending/release-and-installers.md` for what is still open around releases, such as code signing.
