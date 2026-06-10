# Three Breaths - Colophon & Development Notes

**Version:** 2.0.10
**Live:** https://threebreaths.app
**Contact:** breathe@dignityfiduciary.com
**License:** MIT. Free to use, free to learn from, free to adapt.
**Source:** https://github.com/lifebase-io/threebreaths

---

## What This Is

A single-purpose breathing app. Press one button, get guided through three slow,
calming breaths. That's it. No accounts, no tracking, no monetization, no settings
screens. The smallest thing that actually helps someone.

---

## Why It Was Built This Way

### Zero Dependencies

No npm packages reaching the browser, no build step, no framework, no bundler, no
CDN imports, no web fonts, no third-party scripts of any kind. The source you read
in DevTools is the source that runs. This was a constraint from day one, not a
limitation but a decision. Every dependency is a liability, every build step a point
of failure, every third-party script a trust decision made for your user.

**Total page weight:** around 14KB gzipped over the wire (roughly 51KB raw across
HTML, CSS, JS, the service worker, and the manifest).

### Accessibility Is the Architecture

This app was not built and then made accessible. Accessibility shaped every
structural decision from the first line.

Guidance reaches the user through four channels:

1. **Visual.** An expanding and contracting circle. Under `prefers-reduced-motion`
   the animation is replaced with static, legible phase text rather than slowed down.
   Visual is always on, so there is no toggle for it.
2. **Audio.** Web Audio API synthesis, no audio files. A soft tonal pip marks each
   second; the first beat of every phase is the same pip a perfect fifth higher, so
   phase changes are audible. A descending bell marks completion. Audio is an icon
   toggle and can be switched mid session.
3. **Haptic.** Vibration API. A short pulse per second and a pattern at completion.
   The haptic control appears only where the Vibration API exists and is hidden
   everywhere it does not (all iOS browsers). It can also be toggled mid session.
4. **Screen reader.** ARIA live regions announce every phase. Always on, no toggle.
   The live region exists in the DOM on load and text is injected on phase change
   using a double `requestAnimationFrame` so the clear is processed before the new
   text, the only reliable way to make the change announce across VoiceOver, NVDA,
   and TalkBack.

**WCAG 2.2 AA** is the target, with select AAA criteria met where feasible (44x44px
touch targets, visible focus indicators). Every color pair across light, dark, and
forced-colors modes was verified for contrast.

Key ARIA decisions:
- Phase announcements use `aria-live="assertive"`, not `role="alert"`, which double
  announces on VoiceOver iOS.
- The breath counter uses `role="status"` with `aria-live="polite"`.
- `role="timer"` is avoided because it defaults to `aria-live="off"`.
- The per-second countdown is not announced. Only phase transitions are.

### Breathing Patterns

Three patterns, each running at one second per beat:

| Pattern    | Timing   | Origin |
|------------|----------|--------|
| Box        | 4:4:4:4  | Used by Navy SEALs and athletes for stress and focus |
| Pranayama  | 4:7:8    | Yogic breathing with a long hold and extended exhale |
| Coherent   | 5:5:5:5  | Heart rate variability and resonance |

The earlier custom pattern and the seconds-per-beat control were retired in 2.0 to
keep the surface to a single uncluttered line. Pattern selection persists in
localStorage. There is no server, no database, no sync for preferences. They live on
your device.

### Audio

Everything is synthesized at runtime with the Web Audio API. There are no audio
files. The per-second pip is a sine voice through a lowpass for a warm, soft tone.
The downbeat (first beat of a phase) is the identical voice pitched a perfect fifth
higher. The completion chime is a gentle descending bell built from low sine partials.
An earlier set of sweeping phase tones was removed; the pip and the bell are what
remain.

### Progressive Web App

- Service worker, network-first with cache fallback. Fresh when online, fully offline
  after the first visit. The API and cross-origin requests bypass the cache.
- Cache versioning (`three-breaths-2.0.0`). Bump the version and the old cache is
  evicted on activation.
- `manifest.json` with maskable icons for the Android adaptive icon system.
- Apple-specific meta for iOS Add to Home Screen.
- Standalone display, no browser chrome when installed.

Native apps for the App Store and Google Play are in progress; the web app installs
to the home screen and works offline today.

### Color & Design System

A warm earth-tone palette built around parchment and ink.

**Light:** background `#F0E6D3`, text `#1A1A1A`, surface `#F5EDE0`, muted `#5C5347`.
**Dark (via `prefers-color-scheme`):** background `#1A1714`, text `#E8E0D4`,
accent `#D4C4A8`, muted `#A0947E`.

Reduced motion and Windows High Contrast (`forced-colors`) are both handled in CSS.
