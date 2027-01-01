# Application themes

When creating a project, the **Application theme** dropdown offers eight built-in presets,
independently of **Blank project** or **Examples & Tutorial**:

- **Aurora**: soft blue and violet gradients, the existing default. In Dark,
  the enabled Default Button uses white captions and icons over a deeper blue
  and violet gradient.
- **Prism**: violet and coral gradients, rounded surfaces and adaptive mint,
  coral and sunshine custom colors.
- **Flat**: solid neutral surfaces, teal accents, compact corners and no
  Default style shadows or hover scaling.
- **WebRAD**: IDE-inspired colors, solid surfaces and square corners. Default
  styles, nested Menu controls, Data Grid buttons and scrollbar corners use
  radius zero. Button surfaces and hover colors match the IDE.
- **YouTube**: a white Light canvas, blue action colors, red highlights,
  and rounded controls. Default buttons use neutral fills with distinct hover
  and pressed states. The tutorial menu uses neutral selection colors. Brand red
  and inverted colors for emphasized actions are available as custom colors.
  **Default Icons** uses the theme's text color. **YouTube Icon Button** adds a
  round surface with hover, pressed and keyboard focus states. **Default Charts**
  uses the canvas color, subtle grid lines and thin plot lines. **YouTube Charts
  Tonal** uses the raised surface color. The Data example shows violet line and
  bar charts with both styles.
- **Flat CRM** uses solid Light and Dark surfaces, violet primary actions, teal
  accents and distinct colors for lead statuses. In Dark mode the filled default
  action uses a deeper violet. Links, the outline button's border and the
  **Icon Soft** glyph use pale violet.
- **Vivid CRM** uses green primary actions, olive accents and distinct lead
  status colors. Its Light theme pairs white surfaces with charcoal and muted
  gray text.
- **Marketplace** uses solid Light and Dark surfaces, blue primary actions,
  warm offer accents and distinct product labels. Enabled **Default Button**
  captions and icons are white. Use **Button Outline** and **Button Offer**
  for secondary actions, **Panel Product** for product cards, and **Label New**,
  **Label Sale**, **Label In Stock** and **Label Low Stock** for product badges.
  **Icon Tile** gives standalone icons a soft filled surface. The tutorial's
  Overview shows the actions, product badges and shopping bag icons on reusable
  cards.

Dark mode uses shared graphite colors for the canvas, panels, raised surfaces
and inputs in every preset. Each preset has its own action, icon, text and status
colors. CRM summary card variants use raised graphite in Dark, with colored
pipeline labels to distinguish stages.

On reopen, eligible earlier projects receive the shared graphite colors where
their Dark values still match the preset. WebRAD preserves authored colors and
Dark style overrides.

Aurora includes editable **Button Outline**, **Button Quiet** and **Button
Accent** for different action priorities. **Panel Raised** and **Panel Accent**
add two card treatments, with graphite surfaces in Dark. **Label Info**,
**Label Success**, **Label Warning** and **Label Danger** style status labels.
**Icon Soft** and **Icon Accent** give icons tinted tiles, and **Charts Tonal**
uses a raised surface and subdued grid lines. The tutorial demonstrates the
variants on Overview, Data and Media. Existing Aurora projects receive
available variants on reopen while retaining their saved styles and bindings.

Both CRM presets use white captions and icons on enabled **Default Button**
controls in Light and Dark. They also include **Button Outline**, **Button
Quiet** and **Button Destructive**. Use **Icon Soft** on an **Icons** component
for a palette-colored glyph on a soft filled surface. **Panel Accent**, **Panel
Success** and **Panel Warning** style summary cards. **Label New**, **Label
Won**, **Label Pending** and **Label Lost** style pipeline stages. Choose a
variant from **Style** in the component Inspector. Edit the shared Light and Dark
palette in **Styles > Themes**. The tutorial's Overview shows the primary,
outline and quiet actions, a highlighted card, stage labels, and **Icon Soft**
in its reusable cards.

Reopening an earlier Flat CRM project updates the Dark default action when the
button still uses its original styling. Reopening an earlier Vivid CRM project
updates palette entries that retain the original Default Button colors. Eligible
projects also receive **Icon Soft** when its name is available. WebRAD keeps
saved color edits.

All presets use Roboto by default and preserve the same text sizes and
weights in Light and Dark. Presets do not replace style typography. The project
surface also uses bundled Roboto for text without an explicit font family.
Explicit font choices and authored per-theme typography overrides remain supported.

New Default styles use 14px text with a 20px line height, with 15px text for
Button. Buttons center their icon and caption together, use normal weight (400),
a 22px icon and a 6px gap. The Default Button uses a visibly lighter fill on
hover in Light and Dark, including both color stops of gradient fills. The
Designer canvas shows the same fill change as the running application. Fields
have balanced 6px vertical and 10px horizontal padding. Labels and checkboxes
use regular weight, while progress and chart text inherit the readable 14px
baseline. Label text alignment applies across the full caption width. The IDE
interface and the `ide` font choice also use bundled Roboto. Saved project
typography and custom font choices are retained; the new seeded dimensions and
alignment are not a migration of existing styles.

On reopen, WebRAD updates Default Button fills that still match earlier preset
colors and removes the earlier preset outline when its values match exactly.
WebRAD preserves authored fills and outlines.

The swatches beside the dropdown show the selected preset's Light and Dark palettes.
Both template previews also update when you choose a preset.
The selected preset is materialized as ordinary project theme settings,
editable Default styles and any supplemental styles included with the preset.
Save/reopen, Designer, Styles, Preview/F9 and exported applications use those
saved values. Aurora remains selected initially.
Use `Theme.mode` or `Theme.toggle()` at runtime for every preset.

Projects have Light and Dark themes, independent of the IDE appearance. Open
**Styles > Themes** to edit the colors side by side, select the initial
application theme (**Light**, **Dark** or **System**), and choose whether the
application remembers the user's selection. **Save themes** commits the draft;
**Cancel** discards it. Restore Aurora changes only the built-in draft colors,
preserving custom colors. Themes is the single project color manager.

To switch an existing project, open **Styles > Themes > Change preset**, pick
one of the eight presets, and review its Light and Dark swatches. **Apply
preset** replaces the built-in color roles for both modes. Keep **Replace
Default styles and add preset variants** checked to also apply the preset's
Default style appearances and add its editable variants to the library. Clear
the checkbox to apply only the built-in color roles. Click **File > Save** to
persist the change.

The switch preserves pages, reusable definitions, authored code, component
style assignments, custom styles and colors, and the initial mode and remember
settings. Styles linked to the built-in color roles follow the new palette.
The full option replaces edits made directly to a protected Default style.
The preset name is appended to new variants with a conflicting display name.

In a component property, style, gradient endpoint or scrollbar color, open the
predefined-color picker and choose a **Theme color**. Roles include background,
surface, input, text, muted text, heading, border, primary/accent and their
interaction states, disabled colors, focus, status colors, overlay, scrollbars
and media surfaces. Each role has an independent value in each theme. Role
values may be six- or eight-digit hexadecimal colors or links to custom theme colors.
**Add color** creates a named custom color with stable identity and separate
Light/Dark values. **Same** uses one fixed value for both themes; clear it to
edit Dark independently. The shared picker lists roles and custom colors
together. Entering a fixed color in an individual property removes its link.
The Inspector keeps one color swatch, its text value and the theme button in the
same row. Text edits apply immediately. Opening the swatch opens the native
color picker, which includes an opacity control from 0% to 100%; changing the
opacity of a linked color uses the resolved color as a literal. Partially
transparent values are stored as `#RRGGBBAA`.

Choosing another **Style** clears the component's visual customizations made in
the Inspector, including colors, background images, margins, text wrapping and
image fitting. The chosen style supplies the appearance; compatible Inspector
fields show its base values for the current theme. **None** clears those visual
customizations and removes the style. Undo restores the previous style and its
customizations together, including for multiple selected components.

Old `settings.colorPalette` entries are migrated to `settings.themes.customColors`
with identical Light and Dark values. Existing `var(--wr-palette-<id>)` links
remain aliases of the migrated colors; saving writes only Themes. New links
use `var(--wr-theme-custom-<id>)`. Names and order can change without breaking
links. Removing a fixed custom color preserves its last value in linked fields.
An adaptive color still used by a shared field must be unlinked before removal;
the save is rejected without changing the project, preserving both appearances.
Theme-specific fields can detach to their respective Light/Dark values.

**Preview theme** in Styles and **Responsive > Application theme** in the
Designer share a design-time selection. This selection changes neither the
IDE theme nor the application's saved initial mode. Preview/F9 and generated
applications use the project's initial mode or the remembered user choice.
Native dropdowns, including the ComboBox, Data Grid selectors and Date calendar
month picker, use the active theme's surface and text colors in their options.

## Styles and existing projects

New projects receive theme-linked Default styles and scrollbars. Loading an
existing format-v2 project adds deterministic theme settings with Light as the
initial mode, preserving its saved styles, component overrides, IDs and
authored TypeScript. To adopt the themes, enable **Link Default styles and
scrollbars when saving** in Styles > Themes. This explicit conversion replaces
color values in protected Default styles and scrollbar colors; it preserves
custom styles, component color overrides and scrollbar geometry. Themes and
the conversion are committed atomically. Default colors without a supported
role mapping retain their saved value.

New Menu configurations follow application themes. In an existing Menu's
configuration, **Appearance > Follow application theme** links its colors to
the project, retaining its dimensions. Fixed Light and Dark presets are also
available. Theme changes update open drawers, flyouts and Popups through CSS
inheritance, retaining their component instances and state.

Each style keeps its existing identity and the states Base, Hover, Focus,
Active and Disabled. **Edit values > Shared** edits the common values.
**Light overrides** and **Dark overrides** store only theme-specific changes,
such as a different shadow. Clearing an override restores the Shared value.
Choosing an override initially previews that theme. Switch the Preview selector
to compare the other theme while editing. The notice names both themes and
**View Light** or **View Dark** restores the edited theme. Enable **Follow
edits** to keep Preview on the selected override while editing. Shared values
can always be previewed in either theme. Switching layers or preview themes
keeps the current property search within the same style and interaction state.
The compiler merges each theme before generating its state utilities; a
theme-specific solid background replaces an inherited gradient. Duplicating a
style includes its theme overrides and creates an independent identity.

## Runtime API

The compiler configures the browser-only `Theme` service in a generated bootstrap
module evaluated before authored page, reusable, Model and Unit modules.
`Theme` is available by default in page, reusable, Model and Unit code, without
an import. Monaco provides native typed completion, hover and invalid-use
diagnostics. Explicit imports remain supported.

```ts
import { themeColorReference } from '@webrad/runtime';

Theme.mode = 'dark';
Theme.mode = 'light';
Theme.mode = 'system';
Theme.toggle();

const current = Theme.resolvedMode; // 'light' | 'dark'
const surfaceColor = themeColorReference('surface');
```

`mode` accepts only `light`, `dark` and `system`. `resolvedMode` is read-only.
System follows `prefers-color-scheme` and reacts to changes while the
application is open. `toggle()` selects the opposite resolved theme explicitly.
Assigning `mode` does not reload pages, recreate components, change navigation
or clear form values. Components may use `themeColorReference()` with their
typed color properties.
`customThemeColorReference(id)` produces a reference to a custom color defined
in Themes; use its stable saved ID.

`Theme.onChange` is a single typed handler; `Theme.subscribe(handler)` supports
multiple listeners and returns an unsubscribe function. Both receive
`(sender: WebTheme, event: CustomEvent<ThemeChangeDetail>)`; detail contains
`mode`, `resolvedMode`, `previousMode` and `previousResolvedMode`. Unsubscribe
page/reusable listeners when disposing their owner. A DOM
`webrad-theme-change` event with the same detail is dispatched on the document
element. Assigning the same mode without a resolved-theme change does not emit
duplicate notifications.

When remembering is enabled, choices use browser local storage under
`webrad:<project-id>:theme`, isolated per project and origin. Other open tabs of
the application follow storage changes. Blocked storage falls back to an
in-memory choice. `Theme.reset()` forgets the saved choice and returns to the
project's initial mode. The project definitions themselves remain in `.wrproj`.

Preview and exported HTML execute the same self-contained initializer in the
head, before styles and application code, to select the remembered/system
theme before first paint. Both theme palettes and style overrides are compiled
to static CSS. Applications require no designer, Electron or Node.js to switch
themes.

## Verification status

Existing model expectations and development/packaged Electron smoke workflows
have been updated for the contract. The smoke requires the absence of Color
palette, unified semantic/custom picking, fixed/adaptive custom editing and
persistence, actual Light/Dark rendered colors, saving System mode, runtime change events,
retained page/Popup state, remembered initialization and reset. It retains a
dark-theme screenshot when a screenshot destination is supplied. These checks
were not run as part of implementation; validation requires an explicit request.
