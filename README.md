# Vortex Couch 0.2.2

An unofficial Windows x64 client for the live Pokémon Vortex website. It opens full screen and supports keyboard and controller navigation on a living-room TV. The local interface uses charcoal panels, off-white text and red focus outlines. Explore keeps the website’s native map.

## Run on Windows

If the app is already installed, open **Vortex Couch** from the Start menu or run `VortexCouch.exe` from the portable folder. The packaged app includes Electron. It runs independently of the source tree and does not need Node.js, npm or VS Code.

For a fresh build, install **Node.js 24 x64** with npm on Windows. From the repository root, run these commands in PowerShell.

```powershell
npm.cmd ci
npm.cmd run pack:win
```

Close any running copy before updating. Copy the **entire** `release\VortexCouch` folder to a stable location such as `%LOCALAPPDATA%\Programs\VortexCouch`. Keep the runtime files beside the EXE. To make a Start menu shortcut, use `VortexCouch.exe` as the target and `VortexCouch.ico` as its icon. Reuse the same installation path for future builds. Back up personal artwork before replacing a folder.

The build recreates `release\VortexCouch`. The `dist` directory contains only the UI and preload bundle. Both directories are excluded from Git. For an optional self-extracting launcher, install NSIS 3.11 and run `npm.cmd run pack:exe`. Set `MAKENSIS` to the path of `makensis.exe` if needed. The launcher is unsigned. Keep Windows protection enabled.

## Apple TV and Moonlight

On the host PC, open [Sunshine](https://localhost:47990) and choose **Applications → Add New**. Use the actual absolute paths on that PC. The examples assume the installation location above. Replace `<user>` with the Windows profile folder name.

| Sunshine field | Value |
| --- | --- |
| Application Name | Vortex Couch |
| Command | `C:\Users\<user>\AppData\Local\Programs\VortexCouch\VortexCouch.exe` |
| Working Directory | `C:\Users\<user>\AppData\Local\Programs\VortexCouch` |
| Image Path | `C:\Users\<user>\AppData\Local\Programs\VortexCouch\Cover.png` |

Save the entry. On the paired Apple TV, open Moonlight, select the PC and choose **Vortex Couch**. A second launch restores the existing window to full screen. Use one controller input path to avoid duplicate inputs. Leave GPU acceleration and Windows scaling at their defaults. Forcing software rendering caused uneven frame intervals in the local 4K map test.

## Controls and sign-in

| Action | Keyboard | Controller |
| --- | --- | --- |
| Move focus or select | Arrows, Enter | D-pad, Cross |
| Change tabs or scroll | Q / E | L1 / R1 |
| Return to menu | F1 | Options |
| Resume or refresh controls | R | Square |
| Open keyboard on a sign-in field | F2 | Cross |
| Toggle full screen | F11 or Alt+Enter | System → Fullscreen |

See [START-HERE.txt](START-HERE.txt) and [GAMEPAD.md](GAMEPAD.md) for the remaining controls. The red outline marks focus. A checkmark shows a selected choice.

- **Sign-in** uses the site's original fields in an isolated browser profile. Complete verification yourself. Auto sign-in defaults to on when Windows encryption is available. After a successful manual sign-in, the client can store one encrypted record and try it once if the session expires. System → Auto sign-in removes the record when switched off. System → Sign out clears it and the local site session. Sign out before leaving a shared PC.
- **Pokémart** pairs each quantity control with the item and unit price from its row. The list shows the bag count. Both panes reuse the same loaded site image when available. Choose the item, set a quantity, apply it and check the cart before confirming a purchase.
- **Battle** requires separate confirmations. Check the selected team member and press Continue once. If nothing changes, check the site state before using the keyboard fallback. Refreshing controls does not submit another action.
- **Artwork** comes from the active site document on demand. Missing images can use generic icons, initials or [optional local artwork](Artwork/README.txt). Personal files in `Artwork/Items` and `Artwork/Pokemon` stay out of Git.

## Development and verification

Run `npm.cmd start` to build and launch the full client or `npm.cmd run preview` for the local menu only. Read [LIVE-TEST.md](LIVE-TEST.md) before debugging on Windows. The diagnostic build uses `npm.cmd run diagnose`. F8 compares the current shop or battle screen with the same website document. Local diagnostics are excluded from release builds and source control.

Close the live app and run the following checks sequentially. The Electron fixtures use isolated profiles and local pages.

| Command | Coverage |
| --- | --- |
| `npm.cmd test` | Build, navigation policy, credential lifecycle, artwork and window behavior |
| `npm.cmd run test:diagnose` | Shop images, independent scrolling, selection, F8 comparison and sanitized events |
| `npm.cmd run test:battle` | Team selection, controller input, blocked actions and explicit retry |
| `npm.cmd run smoke` | Sign-in, native map, battle, controller, image slots, logout and offline recovery |
| `npm.cmd run test:map` | Frame intervals and synthetic key timing on a scrolling canvas |

To test a fresh package, run `npm.cmd run pack:win` first and set `$env:VC_TEST_PACKAGE = "1"` before running smoke. Clear it with `Remove-Item Env:VC_TEST_PACKAGE` afterwards. The map probe measures animation callbacks. Server, stream and display latency are outside its scope.

**Verification status.** The packaged EXE opened on Windows. Local rendering was checked at 1080p and 4K. The fullscreen 4K input test used slower simulated input with pointer movement isolated. Live checks covered Explore and matching images for eight Pokémart items. A real purchase, the live battle Continue transition, physical DualSense input and Apple TV streaming remain unverified.

See [known limitations](KNOWN-ISSUES.md) and [architecture](ARCHITECTURE.md). The website can change independently. Review the [service rules](https://www.pokemon-vortex.com/signup/) before use. This project is unaffiliated with Vortex, Nintendo and The Pokémon Company.
