# UI/UX Design System & Benchmarking Guide — Rinto

## 1. Core Philosophy: World-Class UI via Competitive Benchmarking

To ensure **Rinto** feels trustworthy, modern, and effortless to use in Al Mukalla, the design team and AI assistants **must study and synthesize best practices from top global platforms** before designing or coding any component:

### Mandatory Reference Benchmarks
| Feature Area | Benchmark Platforms to Study | Specific Patterns to Adopt |
|---|---|---|
| **Marketplace & Bike Cards** | **Turo**, **Airbnb** | High-contrast photography, scannable spec pills (CC, transmission, hourly rate), clear availability badges, instant price breakdown. |
| **Map & Active Trip UX** | **Uber**, **Lime**, **Careem** | Full-bleed interactive map, draggable bottom sheets, floating status pills, pulsing GPS indicator, one-tap emergency/support button. |
| **6-Photo Inspection Flow** | **Turo**, **Sixt** | Guided camera overlay with ghost silhouettes for each of the 6 angles, progress stepper (`3/6`), instant side-by-side comparison (Before vs. After). |
| **Admin Command Center** | **Linear**, **Stripe**, **Vercel** | Clean data density, dark/light mode support, keyboard-friendly tables, color-coded status badges, real-time alert banners (15%/20% misuse cap). |
| **Design Inspiration** | **Mobbin.com**, **Dribbble**, **Awwwards** | Review current mobile fintech/mobility flows for micro-interactions, skeleton loaders, and smooth page transitions. |

---

## 2. Arabic-First & RTL Design Standards

- **Primary Language:** Arabic (`ar-YE` / Modern Standard Arabic for UI clarity), with full English (`en`) toggle support.
- **Typography:**
  - **Arabic:** `IBM Plex Sans Arabic` or `Cairo` (clean, geometric, highly legible for numbers and dense tables).
  - **English / Numbers:** `Inter` or `Plus Jakarta Sans` with `tabular-nums` enabled for all prices, odometer readings, and timers.
- **Strict RTL Mirroring:**
  - Use logical CSS/Tailwind properties (`ms-`, `me-`, `ps-`, `pe-`, `text-start`, `text-end`).
  - Mirror directional icons (back arrows, chevrons, progress bars), but **never** mirror clocks, media controls, or checkmarks.

---

## 3. Visual Identity & Design Tokens

### Color Palette (Modern Mobility & Trust)
- **Primary Brand (Electric Teal / Deep Emerald):** `#0F766E` (Trust, mobility, coastal Mukalla vibe) — Hover: `#115E59`
- **Accent Action (Vibrant Amber / Sunset):** `#F59E0B` (Primary CTAs, active trip highlights, attention)
- **Surface & Backgrounds:**
  - Light Mode Canvas: `#F8FAFC` (Slate 50)
  - Card Surface: `#FFFFFF` with subtle border `#E2E8F0`
  - Dark Mode Canvas (Admin/Rider Night Mode): `#0F172A` (Slate 900)
- **Semantic Status Colors:**
  - `Verified / Active / Safe`: `#10B981` (Emerald 500)
  - `Pending / 15% Warning`: `#F59E0B` (Amber 500)
  - `Geofence Breach / 20% Critical / Misuse`: `#EF4444` (Red 500)

### Spacing, Radius & Elevation
- **Grid:** 4px/8px base spacing scale.
- **Border Radius:** `12px` (`rounded-xl`) for cards and inputs; `9999px` (`rounded-full`) for status pills and primary floating buttons.
- **Shadows:** Soft, diffused elevation (`0 4px 20px -2px rgba(15, 23, 42, 0.08)`)—avoid harsh black drop shadows.

---

## 4. UX Quality Checklist (Required Before Merging Any UI PR)

- [ ] **Zero Blank States:** Every list/table has a designed Empty State with a clear icon and primary action.
- [ ] **Perceived Performance:** Use shimmer skeleton loaders instead of blocking full-screen spinners.
- [ ] **Field Usability (Rider App):** Large touch targets (min `48x48dp`), high contrast for outdoor sunlight readability in Al Mukalla, and clear offline sync badges (`Saved Locally • Syncing...`).
- [ ] **Thumb-Zone Ergonomics:** Primary mobile actions (Confirm Booking, Capture Photo, Start Trip) anchored at the bottom of the screen.