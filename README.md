# three breaths

**Live at [threebreaths.app](https://threebreaths.app)**

A single-purpose breathing app. Press one button and get guided through three slow, calming breaths. No accounts, no tracking, no monetization, no settings screens. The smallest thing that actually helps someone.

## Philosophy

Accessibility is the architecture, not a feature. Every structural decision was shaped by WCAG 2.2 AA. Guidance reaches the user through four channels so everyone gets the same core experience regardless of ability:

1. **Visual.** An expanding and contracting circle. Under `prefers-reduced-motion` the animation is replaced with static, legible phase text rather than slowed down.
2. **Audio.** Web Audio API synthesis, no audio files. A soft tonal pip marks each second; the first beat of every phase is the same pip a perfect fifth higher. A descending bell marks completion.
3. **Haptic.** Vibration API, feature-detected. The control appears only where the API exists and is hidden everywhere it does not (all iOS browsers).
4. **Screen reader.** ARIA live regions announce every phase transition. Always on, no toggle.

## The numbers

- Zero dependencies. No npm, no framework, no build step, no CDN, no web fonts, no third-party scripts.
- Around 14KB gzipped over the wire.
- WCAG 2.2 Level AA, with select AAA criteria met where feasible. Every color pair across light, dark, and forced-colors modes verified.
- Full offline after first visit (network-first service worker).
- The source you read in DevTools is the source that runs. There is no other source.

## Breathing patterns

| Pattern   | Timing  | Origin |
|-----------|---------|--------|
| Box       | 4:4:4:4 | Used by Navy SEALs and athletes for stress and focus |
| Pranayama | 4:7:8   | Yogic breathing with a long hold and extended exhale |
| Coherent  | 5:5:5:5 | Heart rate variability and resonance |

Every beat is one second. Three slow breaths, then done.

## Files

```
index.html      the app shell, metadata, and modals
style.css       the design system: light, dark, forced-colors, reduced motion
app.js          session engine, audio synthesis, haptics, live regions
sw.js           service worker, network-first with cache fallback
manifest.json   PWA manifest with maskable icons
humans.txt      who and what
COLOPHON.md     development notes and the reasoning behind decisions
icons/          app icons and the social preview image
```

No build step. Clone it, open `index.html`, and it runs. Deployments bump `CACHE_NAME` in `sw.js` so returning users are never served stale files.

## Accessibility notes worth stealing

- Phase announcements use `aria-live="assertive"`, not `role="alert"`, which double-announces on VoiceOver iOS.
- The breath counter uses `role="status"` with `aria-live="polite"`.
- `role="timer"` is avoided because it defaults to `aria-live="off"`.
- Live region text is injected with a double `requestAnimationFrame` so the clear is processed before the new text. This is the only reliable way to make repeated announcements work across VoiceOver, NVDA, and TalkBack.
- The per-second countdown is never announced. Only phase transitions are.

## License

MIT. Free to use, free to learn from, free to adapt. See [LICENSE](LICENSE).

## Publisher

Built by [Lifebase](https://lifebase.io). Questions, ideas, or kind words: breathe@dignityfiduciary.com
