# Roamly Design System

## 1. Visual Direction
Simple, light, task-focused travel workspace. Clean 1px borders, generous whitespace, minimal shadows, no gradients, no emoji.

## 2. Colour Tokens
- **Canvas / Surface**: `#FFFFFF`
- **Page Tint / Subtle Surface**: `#F7F7F8`
- **Primary Ink**: `#111114`
- **Secondary Text**: `#5B5B66`
- **Muted / Placeholder**: `#8E8E99`
- **Border**: `#E6E6EA`
- **Primary Accent (Blue)**: `#1F4EF5` (hover `#163ED1`, soft tint `#EEF2FF`)

### Data Trust Status Colours (only used for data trust & conflicts)
- **Live**: text `#15803D`, background `#DCFCE7`, border `#BBF7D0`
- **Estimated**: text `#B45309`, background `#FEF3C7`, border `#FDE68A`
- **Unavailable**: text `#5B5B66`, background `#F1F1F4`, border `#E6E6EA`
- **Conflict**: text `#B91C1C`, background `#FEE2E2`, border `#FECACA`

### Category / Day Palette (charts, map markers, category dots)
`#1F4EF5`, `#0D9488`, `#D97706`, `#6366F1`, `#DB2777`, `#059669`, `#475569`

## 3. Typography
- **Font Family**: `Inter` via `next/font/google` (single sans-serif family everywhere).
- **Headings**: weight `500`–`600`, sentence case, tight tracking (`-0.02em`). No serif headings.
- **Body**: `14px`–`15px` (`text-sm`), weight `400`–`500`.

## 4. Shapes & Elevation
- **Cards**: `12px` radius (`rounded-xl`), `1px` solid `#E6E6EA` border, flat white background.
- **Pills & Buttons**: fully rounded (`rounded-full`).
- **Inputs & Selects**: `10px` radius (`rounded-[10px]`), `1px` solid `#E6E6EA`, `44px` minimum height on touch targets, visible `#1F4EF5` focus ring.
- **Shadows**: none on cards; subtle `0 4px 16px rgba(17, 17, 20, 0.06)` only for floating bars, popovers, and modals.
- **Motion**: minimal `150ms` colour/border transitions only.
