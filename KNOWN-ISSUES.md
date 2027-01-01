# Verification limits

- The Windows x64 package has been launched locally. Offline tests use synthetic inputs and a mock storage provider. A physical DualSense, Apple TV streaming and saved sign-in across a Windows restart still need end-to-end verification.
- Pointer movement can change the focused card during keyboard or controller navigation. The 4K fullscreen fixture passed with pointer movement isolated and slower input. Confirm the highlighted card before pressing Enter or Cross.
- The game, session duration, controller mapping, account challenges and DOM structure are controlled by Vortex. The custom client can miss controls and may be against service rules. Do not use an account you are unwilling to risk.
- The only native game canvas allowed is Explore. Other canvases, cross-origin popups, some verification widgets, some dialogs and uncommon site widgets can block progress. There is no full-site fallback. Use R to re-read controls or F1 for the menu. Sign-in requires the existing first-party form.
- Detection is designed for English. The reader limits each snapshot to 400 actions, 250 text lines and 4,096 option labels. Generic layouts may omit information in images, tooltips or complex tables. Verify choices and avoid sensitive actions when details are unclear.
- The controller keyboard edits sign-in fields. Other free-text controls use a physical keyboard. The map can independently read a controller in mapped mode.
- A member selection can be inferred from the site’s selected class, checked radio or red card highlight. Verify the displayed selection before submitting. Opening a new destination can abandon an active flow.

- Only loaded, visible image elements that can be associated with a control or entry are supported. CSS sprite sheets, canvas content, inaccessible lazy images and unusual layouts may show initials, text or a generic icon. The app does not request missing art.
