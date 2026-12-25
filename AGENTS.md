# Agent Instructions

## Scope Discipline

- Implement only what the user explicitly requests. Do not add controls, features, content, animations, layout sections, or visual elements that were not requested.
- A request to make a specific element "look cool" applies only to that element. Improve its styling within the existing intent without inventing adjacent UI or functionality.
- Preserve all existing elements unless the user explicitly asks to remove or change them.
- If the requested scope is ambiguous, ask one concise question before making a potentially destructive change.

## Package Manager and Build

- Use pnpm exclusively. Do not run npm or npx, including inside package scripts.
- `pnpm run build` must leave the complete published site in `docs/`; `dist/` is only an intermediate build directory.
- Preserve `docs/data.json`, which belongs to the backend. Do not point Astro's cleaning build directly at `docs/`.

## Consent and AdSense

- Keep the AdSense integration: the site is applying to AdSense.
- The consent banner is turned off by the owner's choice (`askConsent` in `src/consent-config.js`): Google Analytics and AdSense load for every visitor.
- Keep the banner code. When `askConsent` is true, load both only after the visitor accepts and preserve the ability to change that choice.
- Do not reuse consent previously granted only for Analytics as consent for advertising.
- For personalized ads in the EEA, UK, or Switzerland, Google requires a certified CMP integrated with the IAB TCF. The site's own banner is not a substitute.