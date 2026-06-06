---
name: Atlas
colors:
  surface: '#f9f9ff'
  surface-dim: '#cfdaf2'
  surface-bright: '#f9f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f0f3ff'
  surface-container: '#e7eeff'
  surface-container-high: '#dee8ff'
  surface-container-highest: '#d8e3fb'
  on-surface: '#111c2d'
  on-surface-variant: '#3d4a3d'
  inverse-surface: '#263143'
  inverse-on-surface: '#ecf1ff'
  outline: '#6d7b6c'
  outline-variant: '#bccbb9'
  surface-tint: '#006e2f'
  primary: '#006e2f'
  on-primary: '#ffffff'
  primary-container: '#22c55e'
  on-primary-container: '#004b1e'
  inverse-primary: '#4ae176'
  secondary: '#5c5f61'
  on-secondary: '#ffffff'
  secondary-container: '#e0e3e5'
  on-secondary-container: '#626567'
  tertiary: '#006d3e'
  on-tertiary: '#ffffff'
  tertiary-container: '#57c081'
  on-tertiary-container: '#004b29'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#6bff8f'
  primary-fixed-dim: '#4ae176'
  on-primary-fixed: '#002109'
  on-primary-fixed-variant: '#005321'
  secondary-fixed: '#e0e3e5'
  secondary-fixed-dim: '#c4c7c9'
  on-secondary-fixed: '#191c1e'
  on-secondary-fixed-variant: '#444749'
  tertiary-fixed: '#8ff8b4'
  tertiary-fixed-dim: '#73db9a'
  on-tertiary-fixed: '#00210f'
  on-tertiary-fixed-variant: '#00522d'
  background: '#f9f9ff'
  on-background: '#111c2d'
  surface-variant: '#d8e3fb'
typography:
  headline-xl:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: 0.02em
  financial-display:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  unit: 4px
  gutter-desktop: 24px
  margin-desktop: 40px
  gutter-mobile: 16px
  margin-mobile: 20px
  container-max-width: 1280px
---

## Brand & Style
The design system is built upon the pillars of **Precision, Clarity, and High-Performance**. It targets a demographic that values institutional-grade security but demands the fluid, intuitive experience of modern consumer apps. 

The visual style is a refined **Corporate Modernism**—stripping away the clutter of traditional banking software to reveal a minimalist interface. It prioritizes data readability and functional elegance, using generous whitespace to reduce cognitive load during complex financial tasks. The aesthetic is "Light and Airy," utilizing a high-key color palette and sophisticated green accents to signal growth and vitality without being overbearing.

## Colors
The color strategy focuses on a "Growth Green" primary palette. The primary green (#22C55E) acts as the call-to-action and success indicator, while a lighter tint (#86EFAC) is used for soft backgrounds and data visualization.

- **Surface Strategy:** The UI primarily uses an off-white background (#F8FAFC) to distinguish between the canvas and pure white (#FFFFFF) component cards.
- **Content Hierarchy:** Slate and Graphite are used for typography. Headlines utilize the deepest slate (#1E293B), while secondary information uses a medium slate (#475569) to maintain contrast without the harshness of pure black.
- **Accents:** Avoid red unless indicating critical errors or negative financial trends.

## Typography
This design system utilizes **Inter** for its exceptional legibility in data-heavy environments. The typeface is optimized for screen performance, ensuring that even the smallest financial figures remain crisp.

- **Headlines:** Use Semi-Bold (600) or Bold (700) with slight negative letter-spacing to create a confident, "locked-in" feel.
- **Financial Figures:** For balances and transaction amounts, always enable `tabular-nums` (tnum) CSS properties to ensure columns of numbers align vertically for easy comparison.
- **Hierarchy:** Use size and weight rather than color to distinguish importance, keeping the slate palette consistent.

## Layout & Spacing
The layout follows a **Fluid Grid System** based on a 4px baseline shift. 

- **Desktop:** 12-column grid with 24px gutters. The content is centered within a maximum container width of 1280px to prevent excessive line lengths on ultra-wide monitors.
- **Mobile:** 4-column grid with 16px gutters and 20px side margins.
- **Spacing Rhythm:** Use 24px (6 units) as the standard padding for cards and containers to create the "generous whitespace" requested. Vertical sections should be separated by 48px or 64px to maintain an airy, premium feel.

## Elevation & Depth
Depth in this design system is achieved through **Ambient Shadows** and tonal layering, rather than heavy outlines.

- **Base Layer:** The secondary off-white background (#F8FAFC).
- **Surface Layer:** White (#FFFFFF) cards which use a very soft, diffused shadow: `0px 4px 20px rgba(30, 41, 59, 0.04)`.
- **Raised Layer:** Modals and dropdowns use a slightly more pronounced shadow with increased spread to indicate a higher Z-index: `0px 12px 32px rgba(30, 41, 59, 0.08)`.
- **Sidebars:** The sidebar uses a flat, low-contrast treatment (Slate-900) to act as a grounded anchor for the lighter content area.

## Shapes
The shape language is defined by **Large Radii**, creating a friendly and modern fintech feel.

- **Cards:** Use `rounded-xl` (1.5rem / 24px) to create the primary visual structure. This large radius softens the interface and differentiates it from rigid, "old-school" banking software.
- **Buttons & Inputs:** Use `rounded-md` (0.5rem / 8px) to maintain a sense of precision for interactive elements.
- **Chips & Tags:** Use `rounded-full` (Pill) for status indicators like "Completed" or "Pending."

## Components
- **Buttons:** Primary buttons use a solid Green (#22C55E) with white text. Secondary buttons are ghost-style with a Slate border and text. Interaction states should be subtle—a 10% darkening on hover.
- **Cards:** Always white background, 24px padding, and 24px corner radius. No borders; use the ambient shadow for definition.
- **Input Fields:** Use a light gray background (#F1F5F9) with a 1px transparent border that turns Green (#22C55E) on focus.
- **Financial Figures:** Often paired with "Trend Micro-Charts" (Sparklines). Use the primary green for positive trends and a muted slate (not red, unless critical) for neutral/negative.
- **Sidebar:** Dark Slate (#1E293B) with high-contrast white or light gray icons. Active states should be indicated by a green vertical bar on the left edge.
- **Chips:** Soft-filled backgrounds (e.g., Green at 10% opacity) with high-contrast text for high readability status tracking.