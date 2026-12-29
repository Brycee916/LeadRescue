# LeadRescue Design System — "Workshop Craft"

> **Canonical Visual & UX Reference:** Every screen, component, email, and marketing section in LeadRescue MUST follow this document. LeadRescue is built for **independent plumbing businesses (1–10 staff)** — from a 24-year-old apprentice checking texts in a service van to a 70-year-old master plumber reviewing missed calls at the shop desk.
>
> **Core Principle:** *Trade-grade clarity, zero generic SaaS fluff.* The product should feel like a well-printed shop dispatch ledger paired with precision brass and cast-iron tools — calm, legible in bright sunlight, trustworthy, and unmistakably built for real tradespeople.

---

## 1. Design Philosophy & Why Every Choice Exists

Plumbing business owners do not sit in dark rooms admiring glowing gradients. They use LeadRescue:
- **In bright outdoor sunlight** on a phone between jobs, often with one thumb or wet/tired hands.
- **At an office desk** switching quickly between ringing phones, invoices, and customer texts.
- **Across every generation**, including older business owners who prefer crisp high-contrast text, plain English labels, and obvious buttons over tiny icons or hidden menus.

Every design decision obeys **five non-negotiable pillars**:
1. **Immediate Actionability:** The most urgent job (missed call needing attention, customer waiting for reply, one-tap `Call Back`) is always visible first without hunting through submenus.
2. **Color Means Something:** Color is never decorative wallpaper. Teal means primary action; Burnished Copper means needs attention / waiting / practice mode; Sage means verified consent or booked revenue; Crimson means opt-out (`STOP`) or blocked error.
3. **Calm Contrast Over Visual Noise:** Warm paper-stone backgrounds reduce harsh glare while pure white cards and `1px` warm sandstone borders separate information cleanly without heavy drop shadows or cluttered bento grids.
4. **Plain English Across All Ages:** Never display raw database enums (`granted_service_followup`, `not_requested`), developer jargon, or ambiguous icons without text labels.
5. **Tactile & Accessible Everywhere:** Minimum `44px` (`min-h-[44px]`) touch targets for primary mobile actions, a built-in **Larger Text (`Aa`)** toggle scaling the entire UI to `18px`, `tabular-nums` for all phone numbers/money/timestamps, and zero horizontal scrolling at `390px` mobile width.

---

## 2. Color System & Semantic Tokens

All tokens live in `src/app/globals.css` and are mapped in `tailwind.config.ts`. Never invent random hex colors or Tailwind indigo/violet/cyan classes when a semantic token exists.

### Primary Brand & Surface Palette

| Role | Token | HSL (`globals.css`) | Approx. Hex | Usage & Why It Exists |
| --- | --- | --- | --- | --- |
| **Canvas (Paper-Stone)** | `--background` | `40 18% 97%` | `#F8F7F4` | Warm off-white workspace canvas. Eliminates clinical pure-white eye strain and pairs naturally with warm borders. |
| **Job-Ticket Surface** | `--card` | `0 0% 100%` | `#FFFFFF` | Elevated cards, lead rows, conversation panels, and forms. Creates crisp separation against Paper-Stone. |
| **Subtle Ledger Shelf** | `--surface-subtle` | `38 18% 95%` | `#F5F2EC` | Hover surfaces, table headers, secondary callouts, and subtle section fills. |
| **Graphite Ink** | `--foreground` | `216 28% 12%` | `#161D26` | Primary headlines, customer names, phone numbers, and KPI values (~15.5:1 contrast on white — WCAG AAA). |
| **Muted Slate Ink** | `--muted-foreground` | `215 14% 38%` | `#535E6E` | Supporting captions, timestamps, and helper copy (~6.4:1 contrast on white — exceeds WCAG AA). |
| **Graphite Dispatch Rail** | `--sidebar-bg` | `215 24% 11%` | `#151B23` | Desktop navigation rail and split-panel auth brand column. Anchors the app visually like an industrial dispatch board. |
| **Warm Sandstone Border** | `--border` / `--input` | `36 12% 87%` / `36 11% 80%` | `#E1DDD5` / `#D1CCC2` | Hairline `1px` structure for cards, dividers, and form fields. Warm gray feels physical rather than sterile. |

### Functional Accent & Status Palette

| Role | Token / Utility | HSL (`globals.css`) | Approx. Hex | Strict Semantic Meaning |
| --- | --- | --- | --- | --- |
| **Deep Workshop Teal** | `--primary` (`bg-primary`) | `168 70% 21%` | `#0F5C4D` | Primary CTAs (`Call`, `Send`, `Save`, `Enter Demo`), active nav states, outbound SMS bubbles, focus rings. High contrast with white text (7.8:1 — WCAG AAA). |
| **Burnished Copper** | `--copper` (`bg-copper`, `text-copper`) | `28 84% 37%` | `#AD4F0F` | Plumbing-inspired urgency accent: **Needs Attention** indicator dots, unread customer replies (`waiting_on_business`), Practice Mode banner accent (`--copper-soft` `#FDF6EC` / `--copper-border`). |
| **Verified Sage** | `--success` (`text-success`) | `148 64% 28%` | `#1A7546` | Verified SMS consent, confirmed booked jobs, recovered job revenue, and active compliance checks. |
| **Crimson Opt-Out** | `--destructive` (`bg-destructive`) | `0 68% 45%` | `#C22727` | `STOP` / Do-Not-Text suppression locks, validation errors, and destructive confirmations (e.g., workspace deletion). |

### Color Usage Rules
- **60 / 30 / 10 Balance:** ~60% warm paper-stone & white surfaces, ~30% graphite ink & dispatch rail, ~10% deep workshop teal + restrained copper/sage/crimson semantic indicators.
- **Never** use purple, violet, neon blue, or multi-color rainbow gradients.
- **Never** color an entire card background bright green/red/orange — use crisp `1px` borders with soft semantic tints (`bg-copper-soft`, `bg-rose-50`, `bg-emerald-50`) and small `6px–8px` colored status dots.

---

## 3. Typography & Numeric Discipline

LeadRescue uses two self-hosted variable typefaces bundled via `@fontsource-variable` (zero external Google Fonts dependency, 100% CSP-compliant, instant rendering):

| Role | Font Family | Weights | Usage |
| --- | --- | --- | --- |
| **Display / Headings** | `Plus Jakarta Sans Variable` (`font-display`) | `600`, `700`, `800` | Page `<h1>`, section headings, brand wordmark, KPI numbers, card titles. Tight tracking (`tracking-tight`). |
| **Body / Controls** | `Inter Variable` (`font-sans`) | `400`, `500`, `600` | Body copy, form labels, SMS threads, tables, helper text. Features `cv02`, `cv03`, `cv04`, `cv11` for clean disambiguated digits and letters (`1` vs `l`, `0` vs `O`). |

### Mandatory Typographic Rules
1. **Tabular Numerals Everywhere (`tabular-nums`):** Always apply `tabular-nums` to phone numbers `(503) 555-0141`, dollar values `$485`, counts, percentages, and timestamps so rows align vertically like a financial ledger.
2. **Base & Accessible Text Scaling:**
   - Default root `html` size is `16px` (`line-height: 1.5`).
   - Toggling **Larger Text (`Aa`)** sets `html[data-text-size="large"] { font-size: 18px; }` (persisted in `localStorage` under `leadrescue_text_size`). Because Tailwind `rem` utilities scale proportionally, every page enlarges gracefully without breaking layouts.
   - Avoid tiny text below `12px` (`text-xs`) for anything the user must read or tap; use `11px` only for secondary metadata timestamps.
3. **Single `<h1>` Per Page:** Maintain strict semantic heading hierarchy (`h1` → `h2` → `h3`) on every public and authenticated route.

---

## 4. Layout, Navigation & Responsive Architecture

### Authenticated Workspace (`AppShell`)
- **Desktop (`lg+`):**
  - Left fixed **Graphite Dispatch Rail** (`240px` / `w-60`, `bg-sidebar`) with high-contrast brand mark, 5 focused links (`Overview`, `Leads` with live copper/teal count badge, `Messages`, `Calls`, `Settings`), and signed-in user identity footer.
  - Top sticky utility header (`h-14`) with **Practice Mode** / Live status pill, quick **Simulate Call** action (in demo), **Larger Text (`Aa`)**, **Help (`?`)**, and **Notifications Bell**.
  - Centered workspace container (`max-w-6xl`) on Warm Paper-Stone canvas.
- **Mobile (`< 1024px`, verified down to `390×844`):**
  - Zero horizontal overflow (`scrollWidth <= innerWidth`) on every route.
  - Sticky bottom 5-tab navigation bar (`Overview`, `Leads` with badge, `Messages`, `Calls`, `Settings`) with generous thumb targets and `pb-20` page clearance.
  - Slide-out drawer holds secondary utilities (**Larger Text**, **Quick Help Guide**, **Role Info**, **Sign Out**) so the top mobile bar never crowds or wraps awkwardly.
  - Primary call-to-action buttons (such as **Call (503) 555-xxxx** on Lead Detail) expand to `w-full` on mobile so thumbs never miss.

### Public & Auth Pages
- **Landing Page (`/`):** Editorial asymmetric hero (left value proposition + direct CTA; right realistic interactive-style SMS conversation preview card) — no generic centered SaaS gradient hero.
- **Auth Pages (`/login`, `/signup`):** Split-panel desktop layout pairing the Graphite Dispatch brand column (left, with concrete plumbing dispatch proof and safe-start milestones) against the clean Warm Paper-Stone form column (right), collapsing seamlessly to a single crisp card on mobile.
- **Demo Role Switcher (`/demo`):** Clear 2-column role selection (`Shop Owner` vs `Office Coordinator`) + 4 concrete scenarios to test once inside.

---

## 5. Component & Interaction Patterns

| Pattern | Standard in LeadRescue |
| --- | --- |
| **Cards & Surfaces** | Generous `rounded-2xl` (`16px`) cards with `border-border/80`, white `bg-card`, and layered ambient depth (`.surface-elevated` / `.surface-showcase`). Never nest 3+ cards inside one another. |
| **Inputs & Buttons** | `rounded-xl` (`12px`) controls with `min-h-[42px]` (`h-11` for inputs, `min-h-[46px]` for primary CTAs), soft `ring-4 ring-primary/12` focus halos, subtle top specular highlight on primary buttons, and crisp `active:scale-[0.985]` press feedback. |
| **KPI Metrics** | 5 elevated `rounded-2xl` metric tiles (`src/app/app/page.tsx`) with restrained semantic icon medallions (`PhoneCall`, `PhoneMissed`, `MessageSquare`, `MessagesSquare`) and a high-contrast dark Obsidian **Booked Jobs & Revenue** highlight card (`bg-sidebar dark-panel-sheen`). |
| **Caller Monogram Avatars** | Circular initials avatars (`RS`, `DK`, `ER`, `MV`) color-coded cleanly by consent/attention state (`teal` = verified opt-in, `copper` = needs attention/callback, `rose` = opted out) across Overview, Leads, and Conversations so lists feel human and instantly scannable. |
| **Status Badges** | Crisp `rounded-full` tinted pills (`1px` border) with a `6px` semantic dot indicator (`src/components/domain/status-badges.tsx`) — never loud neon badges or decorative sparkle icons. |
| **Frosted Navigation Chrome** | Sticky desktop/mobile headers and the native-style mobile bottom dock use `backdrop-blur-xl` translucent glass (`bg-card/85` / `bg-card/90`), with a soft teal pill highlight (`bg-primary/10 text-primary`) on the active mobile tab. |
| **Dark Contrast Bands** | High-contrast Obsidian (`bg-sidebar dark-panel-sheen`) sections anchor the desktop sidebar, split-panel `/login` + `/signup` columns, landing safeguards showcase, and the Booked Jobs KPI tile to create rhythmic depth without dark-mode neon gimmicks. |
| **SMS Thread Bubbles** | Outbound shop texts: `bg-primary text-primary-foreground rounded-2xl rounded-br-sm`. Inbound customer texts: `bg-card border border-border rounded-2xl rounded-bl-sm`. Include 1-tap plumbing quick-reply chips and live SMS character/segment counter (`160 chars / 1 segment`). |
| **Locked / No-Consent States** | Never leave the user guessing why a button is disabled. Display a clear copper banner (`No Text Consent — Call Back Manually`) or crimson opt-out banner (`Recipient Opted Out — Outbound Messaging Disabled`) alongside a direct one-tap **Call Back (`tel:`)** button. |
| **Required UI States** | Every data view and mutation MUST handle all 5 states cleanly: **Loading**, **Empty** (with plain-English next step), **Error** (`role="alert"`), **Success** (visible confirmation), and **Disabled** (with explanation). |

---

## 6. Forbidden Anti-Patterns ("Never Do This")

To prevent LeadRescue from ever drifting into a generic or "AI-generated" look, **reject any PR or design containing**:
1. **No Purple/Indigo/Violet Accents** or dark-mode neon glowing borders.
2. **No Gradient Headline Text** (`bg-clip-text text-transparent`) or mesh/grid/particle hero backgrounds.
3. **No Sparkles (`✨` / `<Sparkles />`)** or fake AI assistant badges (LeadRescue is deterministic, transparent software — not a chatbot gimmick).
4. **No Headline Biscuit Pills** (pulsing pill badges floating above the main `<h1>`).
5. **No Raw Technical Enums in User Copy** (never show `granted_service_followup`, `not_requested`, `waiting_on_business`, or `no_answer` directly to shop owners).
6. **No Silent Button Failures** (every async click must either navigate cleanly, confirm success, or show a plain-English error).
7. **No Decorative Bento Boxes** packed with unrelated icons or filler metrics that do not help a plumber recover a missed call.
8. **No Over-Nested Cards** (maximum 1 level of bordered container inside a card, e.g., an inline callout or message bubble).

---

## 7. Pre-Merge Design Quality Checklist

Before merging any UI change, verify every item:
- [ ] Uses only semantic design tokens from `src/app/globals.css` (`primary`, `copper`, `success`, `destructive`, `background`, `card`, `sidebar`, `border`).
- [ ] All phone numbers, dollar totals, counts, and timestamps use `tabular-nums`.
- [ ] Tested on desktop (`1280px`) and mobile (`390×844`) with **zero horizontal scroll**.
- [ ] Tested with **Larger Text (`Aa` / `18px`)** enabled — no overlapping labels or clipped buttons.
- [ ] Every interactive control has a visible `:focus-visible` ring, accessible name, and `44px` minimum target height for primary mobile actions.
- [ ] Copy is plain English that both a 25-year-old and a 72-year-old plumbing shop owner immediately understand on the first read.
- [ ] Zero console errors or hydration warnings in a real browser.
