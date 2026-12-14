---
version: 1
name: Badalak (بدالك)
description: Arabic-first web app that speaks and signs for Deaf users and people of determination. Calm warm-paper canvas, deep ink-teal text and headers, one warm orange for actions and alerts. Big friendly controls, picture cards beside text, nothing that depends on sound.
colors:
  ink: "#13262F"
  ink-2: "#1E3A47"
  canvas: "#F6F3EE"
  card: "#FFFFFF"
  line: "#E3DCCF"
  accent: "#D97A2B"
  accent-2: "#E8964F"
  accent-soft: "#FBE6D4"
  accent-deep: "#8F4612"
  muted: "#5B6870"
  soft: "#BFD3D8"
  ok: "#5FC59A"
typography:
  family: "'Cairo', Tahoma, sans-serif"
  body: 17-18px, line-height 1.6
radius: { sm: 12px, md: 14px, lg: 16px, pill: 999px }
touch: { min: 44px, default: 48px, main: 56-64px }
---

# Badalak design system

Source of truth for tokens: the `:root` block in `index.html` (variables `--ink`, `--bg`, `--or`, ...). This file explains how to use them.

## Overview
Badalak helps Deaf and hard-of-hearing users in Egypt and the Arab world talk with hearing people. Users may read little, so every action pairs a word with a picture card or sign, and every sound has a visual and vibration twin.

## Colors
- **Ink (`--ink` #13262F)** for text, headers and dark panels. **Ink-2 (`--ink2`)** for secondary dark surfaces.
- **Canvas (`--bg` #F6F3EE)** warm paper background; **card (`--card`)** white cards on it; **line (`--line`)** hairlines.
- **Accent (`--or` #D97A2B)** is the single action color: main buttons, the active tab, the SOS and attention states. Use **accent-deep (`--ord` #8F4612)** for orange text on light backgrounds (contrast), and **accent-soft (`--orl`)** for selected chips.
- **Muted (`--mute`)** for secondary text only, never for anything the user must read to act.
- **OK (`--ok`)** marks success, always with a word or tick.

## Typography
- Cairo for everything, Tahoma fallback. Body 17-18px; card labels 18-20px bold; screen titles 22-26px bold.

## Components
- **Main button:** full width on phones, accent background, white bold text 18px+, radius 14px, min height 56px.
- **Picture card:** white card, radius 16px, picture on top, one or two words under it; selected state = accent-soft fill + accent border.
- **Chips:** radius 999px, 44-48px tall, for quick replies and choices.
- **SOS / emergency:** visible on every main screen, accent or red with the word, never icon-only.

## Arabic and RTL rules (all NRG products)
- Arabic is the first language. Pages set `dir="rtl"` and `lang="ar"`; English pages set `dir="ltr"`.
- Use logical layout only: start/end, `margin-inline`, `padding-inline`, `inset-inline`. Never left/right for layout, so the same code mirrors in English.
- Icons that show direction (back, next, arrows, progress) mirror in RTL. Logos, play buttons, clocks and charts do not.
- Numbers, phone numbers, prices, codes and dates stay left-to-right inside Arabic text (`dir="ltr"` or `<bdi>` on the value). Phone and code fields use `dir="ltr"` and `inputmode="numeric"` or `tel`.
- Arabic text never uses letter-spacing and never all-caps styling. Line height 1.5 or more for Arabic body text.
- Short Egyptian Arabic sentences, one instruction per screen. Buttons say the action ("ابعت", "احفظ"), not "OK".
- Fonts must have Arabic and good digits, with a system fallback (Tahoma or system-ui) so text shows on slow networks.

## Accessibility and phones (from NRG's UI checklist)
- Contrast 4.5:1 for body text, 3:1 only for large bold text, in light and dark.
- Never an icon alone: every icon button has a visible word. Never color alone for good/bad: add a word or symbol.
- Tap targets 44x44 px minimum, main actions 56 px, 8 px apart. Every tap shows feedback within 100 ms.
- Mobile first: test at 375x667 and 390x844, no horizontal scroll, zoom never disabled. Main action reachable at the bottom on a small phone.
- Motion only to show a change of state; respect `prefers-reduced-motion`.
- Forms: label above the field, error next to the field in plain Arabic saying how to fix it.

## Video and motion assets
- Promo and demo videos (Remotion or ffmpeg) use the same colors and fonts as this file.
- Arabic captions: right-aligned, the product's Arabic font, at least 6% of frame height, with a dark or light plate behind them for contrast. Vertical reels are 1080x1920 with captions kept out of the bottom 20% (platform buttons).

## How agents should use this file
- Read this file before any screen, page, component, image or video work in this repo.
- Use the tokens above by name (CSS variables, Tailwind names or theme fields as the code already does). Do not invent new colors, fonts or radii; if one is really needed, add it here in the same change.
- When this file and the code disagree, the code's tokens win; fix this file in the same pull request.
