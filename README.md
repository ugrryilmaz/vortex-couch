# Vortex Couch 0.2.3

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

On the host PC, open [Sunshine Applications](https://localhost:47990/apps) and choose **Add New**. Use the actual absolute paths on that PC. The examples assume the installation location above. Replace `<user>` with the Windows profile folder name.

| Sunshine field | Value |
| --- | --- |
| Application Name | Vortex Couch |
| Command | `C:\Users\<user>\AppData\Local\Programs\VortexCouch\VortexCouch.exe` |
| Working Directory | `C:\Users\<user>\AppData\Local\Programs\VortexCouch` |
| Image | `C:\Users\<user>\AppData\Local\Programs\VortexCouch\Cover.png` |

Save the entry. On the paired Apple TV, open Moonlight, select the PC and choose **Vortex Couch**. A second launch restores the existing window to full screen. Use one controller input path to avoid duplicate inputs. Leave GPU acceleration and Windows scaling at their defaults. Forcing software rendering caused uneven frame intervals in the local 4K map test.

## Controls and sign-in

| Action | Keyboard | Controller |
| --- | --- | --- |
| Move focus or select | Arrows, Enter | D-pad, Cross |
| Change tabs or scroll | Q / E | L1 / R1 |
| Return to menu | F1 | Options |
| Open Explore panels from Home | E | R1 |
| Show or hide area Pokémon in Explore | M | R3 (press right stick) |
| Scroll area Pokémon | Page Up / Page Down | L1 / R1 |
| Resume or refresh controls | R | Square |
| Open keyboard on a sign-in field | F2 | Cross |
| Toggle full screen | F11 or Alt+Enter | System → Fullscreen |

See [START-HERE.txt](START-HERE.txt) and [GAMEPAD.md](GAMEPAD.md) for the remaining controls. The red outline marks focus. A checkmark shows a selected choice.

Returning from a game page keeps the menu tab and card you opened. Press Esc or Circle on a secondary tab to return to Home. Use Q and E or the bumpers to scroll through long lists.

- **Sign-in** uses the site's original fields in an isolated browser profile. Complete verification yourself. Auto sign-in defaults to on when Windows encryption is available. After a successful manual sign-in, the client can store one encrypted record and try it once if the session expires. System → Auto sign-in removes the record when switched off. System → Sign out clears it and the local site session. Sign out before leaving a shared PC.
- **Pokémart** pairs each quantity control with the item and unit price from its row. The list shows the bag count. Both panes reuse the same loaded site image when available. Choose the item, set a quantity, apply it and check the cart before confirming a purchase.
- **Explore** keeps the live map at its original scale. Press M or R3 to open the folded map icon below the gear. The left panel shows the location, larger Pokémon images and their names. Press the same shortcut to close it. If the site changes its layout, use the folded map icon directly.
- **Explore tab** opens World map, Area Pokémon, Your Pokédex (regions and collections), Members (rankings and player lists), Graphics options and Account options. It reuses the current map. On a fresh map, wait for the clock and confirm the prompt for the gear or folded map. Use the D-pad and Cross to select highlighted controls, Circle to dismiss a panel and Options to return to the menu. Graphics changes require Save. Search fields and sensitive account forms use the site's original keyboard and mouse controls.
- **Inventory** uses table headings and row names to identify buying, selling and quantity controls. The editor repeats the item name. If the site has two identical controls without a visible distinction, the client numbers them in display order.
- **All Pokémon** groups recognizable cards by individual Pokémon. Select a member to see its level and available actions. Release, sale and trade listing each ask for confirmation. Cancel is selected initially. If the client cannot identify the target Pokémon, those three actions stay disabled.
- **Trainer battle** separates the search and random opponent forms from the training account list. Opening this page or Special battles does not start a battle.
- **My team** shows each member once. Select a name to read its level, experience and attacks. Press Right to reach that member's controls. Changing the highlighted member is local. The slot picker names the member and closes if the team data changes. If an action produces no visible change, refresh the controls before deciding whether to try again.
- **Evolution** compares both forms side by side and highlights changed attacks. The **Replace attacks** switch follows the site's checkbox. Off keeps your current moves. On uses the evolved form's moves. Press Right and select **Evolve** to review the result. The confirmation starts on **Cancel**. Only **Continue** submits the form.
- **Move types** appear as color-coded icons in My team, Change attacks and battle choices. Explicit type labels and variants such as Hidden Power (Ice) take priority. The fallback name-to-type mapping comes from [PokéAPI move data](https://github.com/PokeAPI/pokeapi/blob/master/data/v2/csv/moves.csv). It requires no network calls. Unrecognized moves without a type label stay unmarked.
- **Battle** requires separate confirmations. Check the selected team member and press Continue once. A checkmark marks the selected move or item. Press Cross on Attack or Use Item to confirm. The right stick optionally positions the press within the highlighted button. The client stays on the battle screen if Vortex cancels a click. Check HP and the turn log before deciding whether to act again. Refreshing controls does not submit an action.
- **Artwork** comes from the active site document on demand. Missing images can use generic icons, initials or [optional local artwork](Artwork/README.txt). Personal files in `Artwork/Items` and `Artwork/Pokemon` stay out of Git.

## Development and verification

Run `npm.cmd start` to build and launch the full client or `npm.cmd run preview` for the local menu only. Read [LIVE-TEST.md](LIVE-TEST.md) before debugging on Windows. The diagnostic build uses `npm.cmd run diagnose`. F8 compares the current shop or battle screen with the same website document. Local diagnostics are excluded from release builds and source control.

Close the live app and run the following checks sequentially. The Electron fixtures use isolated profiles and local pages.

| Command | Coverage |
| --- | --- |
| `npm.cmd test` | Build, navigation policy, credential lifecycle, artwork and window behavior |
| `npm.cmd run test:diagnose` | Shop images, independent scrolling, selection, F8 comparison and sanitized events |
| `npm.cmd run test:roster` | Team details, per-member actions, slot editor, same-site links and unchanged screens |
| `npm.cmd run test:evolution` | Side-by-side attacks, replacement switch and separate confirmation at 1080p and 4K |
| `npm.cmd run test:pages` | Inventory rows, Pokédex entries, battle menus, saved teams, social restrictions and collection confirmations |
| `npm.cmd run test:battle` | Team selection, controller input, blocked actions and explicit retry |
| `npm.cmd run test:attack` | Move and item confirmation, cancelled clicks, stable artwork and 1080p/4K battle layouts |
| `npm.cmd run smoke` | Sign-in, native map, battle, controller, image slots, logout and offline recovery |
| `npm.cmd run test:map` | Frame intervals and synthetic key timing on a scrolling canvas |
| `npm.cmd run test:explore` | Explore cards, location panel, image sizes, keyboard and controller navigation, account form isolation and graphics cancellation |

To test a fresh package, run `npm.cmd run pack:win` first and set `$env:VC_TEST_PACKAGE = "1"` before running smoke. Clear it with `Remove-Item Env:VC_TEST_PACKAGE` afterwards. The map probe measures animation callbacks. Server, stream and display latency are outside its scope.

**Verification status.** All 22 game destinations were opened during the Windows review. Live checks covered Inventory, All Pokémon, trainer search, menu tab retention, Explore, Pokémart images, team selection, cancelling a slot change and Change attacks. Continue reached move selection. Some live Attack clicks were cancelled by the site before submission. The offline tests cover this case, single controller confirmations for Attack and Use Item, and stable artwork at move selection. A real purchase and Apple TV streaming remain unverified.

See [known limitations](KNOWN-ISSUES.md) and [architecture](ARCHITECTURE.md). The website can change independently. Review the [service rules](https://www.pokemon-vortex.com/signup/) before use. This project is unaffiliated with Vortex, Nintendo and The Pokémon Company.
