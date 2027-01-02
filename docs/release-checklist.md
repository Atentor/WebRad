# Release checklist for agents and maintainers

## Developer workflow evidence

Both runners require `renderer workbench ready` after React mounts the IDE shell
and before the first interaction. In development, the existing startup budget
covers HTML loads until that marker. After it, the integration smoke opens its
fixture through the Welcome action and checks that the Designer loads.

The packaged runner opens separate HelloWebRad copies for the component
inspector and Menu workflows. Check the Data Grid through Login interactions
in the packaged `components` log and Menu interactions in the `menu` log.
Each packaged workflow retains the four-minute process deadline.
In the components workflow, open Code and wait for the original
`BTNMostrarClick` handler before inserting the Data Grid. Verify that native
Undo removes the generated `OnCalcCell` handler and restores the original source.

Both standard IDE runs require these interactions.

- `renderer release notes passed: startup, version acknowledgement, Help and workspace tab`
  opens Release Notes for the first launch of an isolated profile, waits for the
  saved version acknowledgement, and closes the tab. It reopens the same notes
  from the actual Help command and verifies the Workspace tab returns to Welcome.

- `renderer empty Explorer passed:` opens Project Explorer before a project
  exists, verifies that deletion is disabled and returns to Builder.
- `renderer Welcome guidance passed:` opens Add Page without a project and
  checks the example shortcut preselects the tutorial.
- `renderer Explorer toggle passed:` switches out of Builder and back, with
  the activity indicator following the visible panel.
- `renderer Report Builder barcode passed:` inserts Code 128, switches to QR Code,
  checks the transparent image, absence of a background picker and error correction
  control, then undoes both edits.
- `renderer Report Builder Repeater passed:` verifies responsive sizing is
  enabled, sets a fixed count of three, applies Striped and inserts the record
  number as a Memo. Check all three formatted numbers and alternating fills in
  Preview, then return to Design and delete the Repeater.
- `renderer Report Builder vertical fit passed:` stretches a bottom-aligned Memo
  to the full band height, checks its width and undoes the resize.
- `renderer Report Builder vertical line passed:` rotates a horizontal Line,
  checks its visible vertical stroke and undoes both edits.
- `renderer Report Builder layout passed:` formats a Label as BRL, aligns an
  auto-growing Memo to the bottom of Detail and checks its first and last
  lines across preview pages before returning to Design.
- `renderer Report Builder editing passed:` inserts Label with Enter, keeps
  an edited draft after Escape, undoes the insertion, double-clicks to insert
  again and explicitly discards.
- `renderer Report Builder controls passed: title bar clearance, template actions, zoom, band labels and native Close`
  checks that the editor starts below the window title bar with one horizontal
  header. Hit-test the template name, Preview, Import URL, Cancel, Save template,
  Close and zoom controls in that row. Check that the band labels sit
  to the left of the paper with space between them. Click Close with native
  mouse input and require the discard prompt before discarding the draft.
- `renderer Page preview navigation passed:` inserts Video Upload with the
  default optional limits on 404, opens that page directly, passes a number
  to the entry page and restarts the running application.

The Preview error recovery flow also checks the diagnostic's message and
location rows, copy action, filename visibility, one dirty view indicator
and the alternate Save Project shortcut.
The API Client integration uses Escape and Keep editing before discovering
Data Grid fields to confirm that the draft request path survives.

## Project Explorer toolbar

Both runners require `renderer project Explorer compact toolbar, folder collapse and search passed`.
Check Search, Add page, Duplicate and Delete in order. Collapse open folders
using their toggles and use F2 on the duplicated page for inline rename.
Both runners also require `renderer empty Packages folder and install context menu passed`.
Check that the expanded empty folder has no inline controls, open its context
menu, locate **Install package...** and dismiss it with Escape.

## Extensions

Both standard runners require `renderer Extensions navigation passed: activity bar, store, Tools and both templates`.
Open the store beneath RestGo with no project, check the focused search and the
disabled local installation action, select the nonvisual template and reopen
the visual template from **Tools > Create Extension**.

Both runners also require `renderer GitHub publisher navigation passed: My Extensions, account and publish controls`.
Use the isolated signed-out profile. Open **My Extensions** from the store,
inspect the public Client ID and sign-in controls, check the Tools entries and
switch from **Create** to **GitHub** and **Publish**. In the package lifecycle
return to the editor from **Link & Publish** after export. These interactions
must work without credentials, a browser login, repository writes or publication.

## Monaco Find and Replace

Both Electron runners require `renderer Monaco Find tooltip passed: visible above the editor, aligned replacement controls`.
Hover the Replace toggle, expand the second row and check the field edges
and alignment of both action columns before dismissing Find.

## Find in Project

Both Electron runners require `renderer project search passed: regex, Designer selection, event and Monaco range, single menu and user content, centered dialog`.
Open the single native Search command. Match the HelloWebRad button with a
regular expression that also includes a registry type, an event key and a
property key. Only the component name should appear. Press Enter and check the selection in the tree, canvas
and Inspector. Reopen with Ctrl+Shift+F (Command+Shift+F on macOS), confirm
the query is restored, find its click handler in Handlers and Code, then open
the TypeScript result and check the focused Monaco selection.

## IDE font preferences

Both Electron runners require `renderer font preferences passed: bundled Roboto Variable, preview, separate IDE and Monaco sizes, title bar menu fonts where supported, profile and reset`.
After checking the original bundled typeface and TypeScript highlighting,
open Preferences > Fonts. Keep the workbench unchanged while editing the
samples. Save Inter at 14 px and Monaco at 16 px, check both rendered sizes
and read the isolated profile. Restore defaults before continuing with
the existing editor interactions.

## Keyboard shortcuts

Both Electron runners require `renderer keyboard shortcuts passed: conflict, rebind, reopen and reset`.
The title bar ends with Tools, Preferences and Help. Keep the Help submenu click
and dismissal checks. Open Preferences > Keyboard Shortcuts through the
title bar dropdown (native menu on macOS), record F9 to reveal the Preview conflict, then use F7 to
reopen the saved dialog. Reset the assignment and save before continuing.
Use the isolated smoke profile for this workflow.

## Compact Styles workspace

Both standard Electron runners require `renderer Styles compact layout passed:`.
The smoke checks the grouped state and editing scope, the single searchable
property list, and the preview theme selector in the preview header. It checks
horizontal containment at 1000, 1275 and 1600 px, with a stacked preview at
1000 px and side-by-side editing and preview at 1275 and 1600 px.

Both runners require `renderer Styles theme scope passed:`. Compare Dark
overrides against Light, check the visible scope, restore the edited theme,
then enable Follow edits. Shared must allow independent preview again.

Both runners also require `renderer Styles property search passed:`. The smoke
switches the Background combobox between color and gradient and verifies that each
selection applies immediately in the preview. It also verifies that
border width, style and radius have individual rows, and checks that editing
two corners preserves the other two computed radii in the preview.

## Style components search

Both standard Electron runners require `renderer Styles component search passed:`.
The Styles smoke verifies the compact, transparent search field and alphabetical
order by display name. It filters the sidebar with a mixed-case search, checks
the empty state, and clears the field to restore the full list. The smoke checks
that Group is absent from both the sidebar and the new-style picker.

## CRUD Toolbar

Both standard Electron runners require `renderer CRUD Toolbar Inspector passed:`.
The smoke checks the record navigator icon in the palette, inserts the toolbar,
confirms the nine action controls and the registered interactions, and checks vertical button geometry
in both regular and floating placements. It verifies the saved orientation
and placement before removing the temporary component. The browser template test uses the compiled
Aurora Data page to move through records inside a group and return to the first.
The IDE icon audit also checks the custom record navigator SVG's metadata,
shape, and stroke. Other component glyphs use the existing Lucide checks.

Both runners require `renderer Inspector contextual editing passed:`. The
smoke opens an event from the toolbar guidance, switches HTTP requests,
checks the GraphQL controls, edits separate mappings and returns to the saved HTTP method.
Commit each mapping with Ctrl+Enter and check the formatted JSON before switching sources. It follows
the event search shortcut into Interaction, then checks all three ProgressBar
captions and samples. The Toast smoke verifies that Success icon still
addresses `sucessIcon`. The GraphQL editor uses the same Combo Box label as
the component configuration dialog.

## Project asset picker

Both standard runners require `renderer Menu draft protection passed:`.
Edit a Menu item, press Escape, and keep the draft. In Floating Menu add an
item, close and explicitly discard, then reopen to confirm the item is absent.

Both Electron runners require `renderer project asset picker passed:`. Click Logo
image in the Menu editor, search for an absent image and close the picker.
The Menu editor must remain open. Reopen the picker and confirm that editing
the source leaves the logo unchanged until Apply.

## Menu reserved page space

Both standard Electron runners require `renderer Menu reserved page space passed:`.
The Menu smoke enables the option in the configurator and checks that the page stays
in place at full width in the Designer and compiled F9. The content inset follows
the expanded, collapsed and restored Menu.

## Floating Menu

Both standard Electron runners require `renderer Floating Menu configurator passed:`
and `renderer Floating Menu compiled anchors passed:`. Development checks the
configurator in the IDE session and the compiled anchors in the integrations
session. The IDE smoke adds the component from the palette, checks that it opens
Nonvisual Components, switches to Properties, types part of the anchor name,
confirms it with Enter and verifies the saved ID after opening the configurator.
It also saves both signed offset values through Size & position.
Creating `OnItemClick` through the Inspector displays the two commented row
constants in Monaco.
The compiled fixture clicks a button in the second Data Grid row at desktop
width and activates a Label in the first Repeating Group row with Enter at
mobile width.
It checks column scoping, viewport placement, the clicked cell's bound value
of zero behind a fixed button caption, a second field read through `getValue`,
dismissal, and focus restoration.
The Data Grid anchor also verifies the horizontal and vertical Inspector
offsets against the measured menu bounds.
With this menu open, its typed page handler hides the Details item and restores
it. The panel must shrink and regain its original height before the Action
item is clicked.
Both runners require `renderer Floating Menu reopen passed: no stale highlight on same or different rows`.
After choosing Action on the second grid row, open the menu on the first row,
choose Details and reopen on that same row. Each opening must focus Action,
start at the top and show no previous selection in either `aria-current` or
the rendered inset indicator. Both actions must report the correct row.
The fixture also anchors directly to a Repeating Group, activates its second
row, and replaces the list while the menu is open. The previous action must
be dismissed, and opening the replacement row must return its new data.
Both standard runners also require `renderer Aurora Floating Menu example passed:`
for the Data page's anchor and project-page link. The browser template test
opens the example, switches the local Page Tabs from Forms to Media, then
follows the Quick links Forms item as a full-page route in Preview and
exported output.

## Message Dialog

Both standard Electron runners require `renderer Message Dialog Inspector passed:`,
`renderer Message Dialog Styles preview passed:`, and
`renderer Aurora Message Dialog example passed:`. The smoke uses the tray
component, saves a message and selects a variant icon in the Inspector, checks
the dedicated Styles preview, and checks the Aurora example's launcher and Default style.
The Styles smoke changes the Success background and uses the preview selector
to confirm that the color applies only to the matching variant.

The compiled integration fixture requires
`renderer Message Dialog compiled runtime passed:`. It opens a native modal at
desktop and mobile widths, checks the saved message and per-call text, clicks
the visible actions to confirm typed results, and checks the icon, keyboard
dismissal, focus restoration, and Success background, text, and border colors.

## Desktop project association

Both standard Electron runners require `renderer startup project passed:` and
`renderer system project open passed:`. The smoke opens a real `.wrproj` in a
path with spaces in a fresh Electron process and checks that it takes priority
over a different project recorded in the isolated profile. A subsequent
WebRAD process forwards the same path to the existing IDE. The smoke closes
that document before proceeding with the existing Welcome workflow. Both open
checks activate Project Explorer and compare the tree's accessible name to
the expected project.

When verifying native packages, check the WebRAD document icon and double-click
an existing `.wrproj` with the IDE closed and with an edited project open.
Confirm that cancel preserves the edit and that saving opens the requested
project. Check install, update, and uninstall of the Squirrel association on
Windows, the document type in the installed macOS app, and MIME, icon, and
desktop integration after installing each Linux package format.

## Menu item privileges

The Menu smoke saves two privilege tags on a hidden item and one tag on a
disabled item through the configuration dialog. It checks the saved model
and both anonymous F9 viewports, including rejection of click and keyboard
activation. Both runners require `renderer Menu RestGO privileges passed:`.
The RestGO browser fixture reads the session's tag and the catalog through the
compiled SDK with a user JWT. It changes the tag twice while a compiled Menu
is hidden by its reusable placement. Showing the placement restores or revokes
the hidden and disabled items within four seconds per transition with the same JWT.
The first revocation holds a session response with the old tag until the Menu
has been shown again. Keep this ordering and both UI assertions. The Menu must
read the server's tag after the earlier session check settles. The four packaged
smoke failures on `ca29c49` stopped at the first revocation.
[Release run](https://github.com/Atentor/WebRad/actions/runs/46184160695)
[Validation run](https://github.com/Atentor/WebRad/actions/runs/46184160719)

The same compiled fixture checks that the account settings button retains its
DOM identity through privilege refreshes and a resize. Clicking that button
with `crypto.randomUUID` unavailable opens the native modal and loads the
signed-in user's email. Closing the modal removes it. The existing
`renderer RestGO browser passed:` evidence includes `menuAccountSettings`.

## Designer component recovery outside the page

The Designer smoke places the example Label beyond the right and bottom page
edges through the Inspector. It scrolls to the hit target, selects it with
native mouse input, verifies its position in the Inspector, and drags it back
onto the page. It restores the original placement and reports
`renderer Designer overflow recovery passed:` for both runners. Keep the
separate Tablet horizontal scrolling and Designer tree selection evidence.
Use Electron's `leftbuttondown` modifier for the drag movement. The mixed-case
spelling caused TS2820 on all six targets after `v0.0.43`.
[First failed release verification](https://github.com/Atentor/WebRad/actions/runs/45915873527)

## Preview toolbar

F9 and F5 use a native project browser partition. This replaces the earlier
outer iframe and child-target focus procedure for compiled applications.
Both runners require `renderer Preview isolation passed: native project partition,`
and `renderer Packages Debug passed: shared F9 storage,`. Keep the F9 localStorage
handoff to F5, separate IDE session, native application keyboard and pointer
events, focus emulation and view disposal on Stop. Nested HTML component frames
and the standalone RestGO iframe CORS fixture retain their own coverage.

Both runners require `renderer modal Preview and Stop passed:`. Verify one
centered dialog, a visible inert workbench behind it, the 42 px toolbar,
blocked editing commands, native Stop and restoration of Code. Desktop fills
the available space between the resize handles. The development debugger workflow requires
`renderer debugger menu and controls passed: shared Preview modal and breakpoint handoff`.
It exercises the embedded debugger target, the modal Stop button while running
and the Debug panel after a breakpoint. Keep source navigation, restart,
publication revocation and package debugger coverage.

Both runners require `renderer Preview viewports passed: live dimensions, corner drag and rotation,`.
Switch from Tablet to Mobile, enter 520 × 420, drag the lower right corner
to 620 × 380, swap dimensions to 380 × 620 and return to Desktop.
Check the dimensions against the frame, the active preset, the route copy control,
media queries and preservation of application state. Commit each dimension with
Enter before editing the next field. Build failures expose
selectable diagnostics. Keep the Stop recovery and source restoration checks.

## Builder and Responsive navigation

Both runners require `renderer Builder sidebar passed:`. Use the horizontal
divider's Down and Enter keys to resize the tree and restore an even split.
The canvas must stay in place. Collapse the tree, search for `weblabel LBLNome`
and require one match plus the parent path. Clear the search and check that
the tree is still folded. Repeat with collapsed palette categories and
`containers webpanel`. Enter focuses the Panel result without inserting it.
After selecting LBLNome, collapse the tree and locate the selection again.
The reparent interaction below uses **Insert Group** to create the empty Group.

Both runners require `renderer palette placement passed:`. Use Enter three
times on Button and check the visible destination and distinct measured boxes.
Undo the three inserts. Insert Page Tabs into the empty Group and require the
oversize warning and the expected canvas parent before undoing that insertion.

The existing `renderer responsive viewport passed:` evidence covers keyboard
navigation between Builder and Responsive, the marked preset and widths,
fixed page sizing after a window resize and **Edit page layout** moving from
Interaction to the root's **Container layout** field in Visual.

Both runners require `renderer Designer zoom and overflow passed:`. Open
Responsive from the width indicator while the Label extends beyond the page.
Check the overflow report and focused **Responsive width** editor. Keep the
Mobile width visible in Builder. Narrow the host until the fixed page overflows.
**Fit to width** must shrink the page, show its percentage and disable repeated
fitting. Select **100%** to restore the original width. Set the root's
**Responsive width** to **stretch** and check that **Page fits** disables
redundant fitting. Select 50%, 75%, 125%, 150% and 100% in **Canvas zoom**.
The rendered width must follow each percentage while the logical width stays
constant. A single Undo must restore the original fixed sizing.

## Element Tree reordering

The Designer workspace smoke checks that Element Tree rows, names, icons and
expand controls use the default arrow cursor. It drags the example Button above
the Label and checks that the fixed canvas coordinates stay the same. It
switches the page to column layout in the Inspector and drags the Label below
the Button, requiring the tree order and the measured canvas positions to agree.
Undo restores the original order in both modes. The smoke restores the page layout
and selection before continuing. Both runners require
`renderer element tree fixed reorder passed:` and
`renderer element tree column reorder passed:`. The smoke also creates an
empty Group, drops the Label onto the center of its tree row, and checks the
new tree level and the Label's canvas parent. Undo restores the original
parent and removes the temporary Group. Both runners require
`renderer element tree reparent passed:`.
Before Undo, set the Group to a fit-content column with a 280 px minimum
and stretch the Label with start alignment. Both runners require
`renderer Designer nested responsive layout passed:` with the minimum Group
width and equal content host and Label widths.

Both runners require `renderer Designer collapsed Button passed:`. The smoke
moves the example Button below the Label inside the same Group, selects the
Button and clears **Visible** in the Inspector with **Collapse when hidden**
enabled. The Button must collapse and lose its canvas hit target while the
Element Tree and Inspector retain the selection. The smoke compares the page
origin and the preceding Label's screen position before and after hiding the
Button. Undo restores its visibility, hit target and original parent.

## Page Tabs configuration

Both Electron runners require `renderer Page Tabs configuration passed:`.
Check the tabbed-window icon in the component palette before inserting Page Tabs.
Clear **Open host menu pages in tabs** in the Inspector and verify the saved
property.
Open Configure Tabs from the Inspector and add two tabs. Check the list and
selected tab editor side by side at desktop width and stacked at 390 px, with
visible Save and Cancel actions and no horizontal overflow. Select tabs with
the keyboard, edit a caption and key, change the options, and reorder them. Verify
the saved order and initial tab in the project, then remove a tab and cancel.
Reopening must show both saved tabs. Remove the temporary component and save
the isolated fixture before continuing.

Save a right-side strip with End alignment and Compact density. Verify the
rail geometry and density in Designer and the three values after reopening.

Both integration runners require `renderer Page Tabs responsive runtime passed:`.
Use the compiled Preview at desktop and mobile widths. Check intrinsic page
and control bounds, panel scrolling, fill sizing, and the original mounted
page after switching tabs. Check that a nested strip keeps its own density
and that closing the last visible tab collapses the strip.
With host menu capture disabled, the compiled fixture checks normal navigation
from the host menu, tab opening from an embedded menu and `Navigate()` action,
and explicit tab opening through `open()`.

The Text Area scenario opens an initially inactive tab whose control, page and
multiline field all have fit-content height. Typing more lines and resizing
from 960 to 320 px must grow all three without clipping the text. Switching
away and back must preserve the page instance, edited value and measured
heights. Widening the viewport must reduce the height again. Replacing the
text with one short line must return the field to its 64 px minimum and
shrink the page and tabs.

Both runners also require `renderer Page Tabs style preview passed:`. Open
Default PageTabs in Styles and check the rounded, borderless frame, transparent
backgrounds on the frame, strip, and selected tab, the active indicator, close
control size, and both captions fitting in the preview.

## Data Grid configuration tabs

Both runners require `renderer Data Grid request consent passed:`. In the API
Client fixture, create a client inside Data Grid, cancel a POST discovery,
import sample JSON, reuse the fields offline and check that switching to PATCH
clears the Auto load approval. The local fixture must receive no discovery
requests. Discard the staged client and grid together before the GraphQL flow.
The configuration smoke checks Keep editing and Discard changes on a dirty grid.

On macOS, use Chromium desktop metrics for the 970×820 and 640×410
configuration captures. Clear the override before saving the dialog.
Keep both theme and size checks within the same ten-second deadline.

The Data Grid configuration smoke opens on Data source, edits Appearance
and Columns through their tabs, and switches columns to confirm that only the
selected column's editor is shown. It verifies both panes at desktop and
compact widths, scrolling with visible save actions, and the existing
appearance, icon, save, reopen, and cancel behavior. The GraphQL binding smoke
uses Data source to change the client and Columns to check field bindings.
The configuration smoke selects **Date/Time** and **Currency**, checks that each
format input is next to the footer at desktop widths, and checks the saved masks
after reopening. The compiled GraphQL fixture checks the formatted date and
currency cells, including rounding and negative values.
Keep the existing configuration and binding pass markers in both runners.
The same smoke sets the page to column layout and stretches the Data Grid
while its item alignment is set to start.
At Tablet and Mobile sizes, the grid fills the column and the dynamic tracks
fill the scrollport. Both runners require `renderer Data Grid responsive columns passed:`
with the measured widths.
The compiled Popup fixture also reveals a grid nested in a stretch column
inside a row with a Toast. At desktop and mobile widths, check that the idle
Toast generates no layout box and that the revealed grid fills the available
width. A visible notification must appear in a fixed viewport region without
changing page or grid geometry or the document's scroll dimensions. Both runners
require `renderer Data Grid with viewport Toast passed:` with the measurements.
The compiled fixture also nests a stretch field with start alignment and
horizontal margins inside a column, row, and fit-content panel. Hiding the
fixed-width sibling must shrink the panel while the field continues to fill its
column. Showing the sibling restores the original geometry. Both runners
require `renderer nested responsive layout passed:`.
The configuration smoke checks that **Auto load** starts enabled in
the Inspector and is persisted when turned off. The compiled fixture checks
that the manual grid makes zero requests through login and variable staging,
then renders the result after explicit query execution.

The configuration smoke switches label languages and checks the navigation and
Add captions. It reopens the dialog after Save and Cancel to verify the
selection and custom captions, and verifies that the Save-button option starts
checked for a new grid. After verifying the saved configuration on Columns,
open Labels explicitly before selecting another language. The compiled GraphQL
fixture checks custom pagination, editor, and draft action labels. It checks the editor's primary
action, first-field focus, focus restoration on Cancel, and feedback for draft
and saving states. It exercises both explicit save paths and verifies that each
writes only the intended record.
The endpoint editor smoke configures a fixed ComboBox on an Insert input and
reopens the endpoint to verify the persisted label and value. It then switches
the input to a query-backed ComboBox, chooses the same endpoint's saved Query,
and maps `name` as the label and `id` as the key. Reopen again to verify the
selected query and both mappings. Keep this evidence in
`renderer RestGO GraphQL operation editor passed:`.
The editor opens with a text field, a date field, and a switch for each Boolean.
It also offers a fixed ComboBox and an independent query-backed ComboBox from
another endpoint. The query supplies distinct label and key fields and loads
its next cursor page through **Load more options**. The page query and its
ComboBox retain their results. The first save sends
the edited date, Boolean, string key, and numeric key. Reopen the editor with
those saved values. Later name-only edits omit the untouched inputs.
The same compiled fixture enables Auto save, stages an edit, verifies that the
manual Save, Discard, and row Undo actions stay hidden, and confirms the
mutation is committed without a manual button click. This edit stays on the
second page after saving. Then select both ComboBox values in the Insert editor
and verify the inserted record's name and typed keys. Enter `29,9.0` into the
`BigFloat` field, verify that validation keeps focus on the field, then enter
`29,90` and verify the request sends the string `29.90`. Check exactly three
updates in order and one insert, including each target and sent variable.
Before starting the Auto save edit, wait for the previous dialog to be removed
after its native close event and for the saved row's Edit action to be enabled.
Restore the one-record page size after publishing the external two-record cursor.
The fixture button and the renderer lookup share `data-graphql-auto-save`.
The previous spelling mismatch stopped both development smokes and all six
packaged smokes on `69bb163`, after both explicit saves.
[Ubuntu development artifact](https://github.com/Atentor/WebRad/actions/runs/45927285849/artifacts/15167446354)
While GraphQL rows refresh, verify that the existing rows stay visible and the
loading indicator is displayed over the grid for at least 500 ms. Measure the
grid and its scrollport before, during, and after the one-row page transition
and include the measured loading duration in the compiled runtime evidence.
Read `aria-busy` from the current scroll element because a render replaces
that element. Wait for the primary action's
computed hover background to reach the theme color after the transition.

The GraphQL binding smoke attaches a second endpoint while the first one is
bound to a Data Grid. It saves both keys and binds a ComboBox to the second
endpoint. Each binding protects its own endpoint. Removing the ComboBox allows
its endpoint to be detached while the Data Grid endpoint remains selected and
protected. The compiled fixture checks published cursors with and without
matching grid history, including the page summary and the Previous action. It
also checks that direct checkbox and toggle activation stages the same GraphQL
draft as the edit dialog, emits the
change event, and can be undone to restore the source values. It verifies that
row actions render above the grid while pagination remains at the bottom. The
Actions header and body align in a compact column where Edit and Undo fit side
by side when both are present.

The compiled RestGO fixture checks the option background, text, and native
color scheme after switching to Light and Dark. It uses the ComboBox with its
default gradient and the Data Grid page-size selector. It also checks the
Data Grid toolbar, pager, edit dialog, and date field against the project theme
colors. Retain the measured geometry and colors in
`renderer GraphQL Data Grid compiled runtime passed:`.

## Ubuntu packaged workbench resize on v0.0.40 (2026-11-20)

The Ubuntu quality job passed `npm run validate` and the development smoke.
Its packaged smoke reached the existing deadline for the left divider's live
geometry after keyboard resizing passed. The failure artifact returned a single
boolean from several geometry checks. The `main` run on `f8dd496` and the tag's
Linux release build passed the same drag. Original evidence is retained under
`artifacts/ci-v0.0.40/`.
[Ubuntu quality job](https://github.com/Atentor/WebRad/actions/runs/44816961474/job/136567659986)

Let the Designer canvas catch up after keyboard resizing before recording the
starting geometry. Drive the native Electron mouse press, moves and release. A
failed check records divider value, panel size, canvas width, responsive
measurement and overlay visibility. Retain the original pointer assertions,
pass markers and deadlines on every platform.

## macOS shared Menu Preview after 03c26f1 (2026-11-20)

The packaged ARM64 and Intel smokes both reached the ten-second wait for the
shared Menu Preview. The navigation change rebuilt the semantic program and
the logs show repeated checks of embedded runtime implementation files. The
semantic phase took about 10.6 seconds on ARM64 and 13.6 seconds on Intel.
The original diagnostics are under `artifacts/ci-03c26f1/`.
[ARM64 job](https://github.com/Atentor/WebRad/actions/runs/44797125273/job/136499590267),
[Intel job](https://github.com/Atentor/WebRad/actions/runs/44797125273/job/136499590280)

Strictly check the embedded implementation files as part of source
synchronization and generate their declaration snapshot in that operation.
Preview, Debug and Build type-check the current project against that snapshot
and bundle the matching implementation. Keep generated-source drift detection,
the Menu's real F9 and its timing, interaction and persistence assertions.
Check the new timings and all six native builds on the corrected SHA.

## macOS Intel shared Menu Preview after 1bfa518 (2026-11-20)

The macOS Intel package launched and reached the shared Menu F9 smoke. Its
10-second readiness wait expired while Preview was still building. TypeScript
semantic diagnostics took 9,935 ms and Preview was published at 11,002 ms. The
native artifact reports active compiler CPU and contains no usable call graph.
[macOS Intel build job](https://github.com/Atentor/WebRad/actions/runs/44791005250/job/136478463827)

The fixture adds `MenuInteractionSmoke`, changing the generated navigation
augmentation of `@webrad/runtime`. Use a fresh semantic builder on changes to
that augmentation to avoid cross-graph declaration signature propagation.
Reuse exact-content parsed sources and keep current import resolution, strict
diagnostics, Menu's ten-second wait and all native release gates. Confirm the
speedup and smoke outcome on the corrected SHA. Evidence is in
`artifacts/ci-1bfa518/`.

## Development smoke isolation after 49fe571 (2026-11-20)

Windows quality passed `npm run validate` and reached the 120-second functional
deadline in the development smoke. Login and Menu completed before the final
RestGO administrative layout marker. Both real Native Build `rustc.exe --version`
commands reached the existing process cap. The remaining API Client and Popup
markers were still pending. [Windows quality job](https://github.com/Atentor/WebRad/actions/runs/44785823962/job/136460296290)

All six builds, portable suites and assembly passed. Original logs and diagnostic
artifacts are in `artifacts/ci-49fe571/`.
[Release run](https://github.com/Atentor/WebRad/actions/runs/44785823910)

The default `npm run smoke:development` runs two sequential Electron sessions
with fresh copies of the same project and separate browser profiles. The first
checks the IDE, Designer and Preview workflows. The second checks Native Build,
API Client and Popup, including real native inspections, explicit Check again,
and browser HTTP fixtures. Each session must supply its evidence and end with
`renderer workflow completed` after the renderer health check. Keep the
120-second functional deadline per session and inspect the failing session under
`artifacts/smoke/development/standard/` or
`artifacts/smoke/development/integrations/`. The default command now incurs
an extra Forge and Electron startup. Require fresh hosted Windows and Ubuntu
verification on the corrected SHA before using it for a release.

## Windows path casing and Login input routing (2026-11-20)

On `a04b774`, three Windows portable runs failed 31 cases each with TS1261.
Two Windows packaged smokes received the same error during Native Build CI
export. TypeScript passes a case-folded path to the invalidation hook. Use it
for lookup and resolve imports with the original source filename so fresh
resolution caches preserve Windows casing. Keep strict casing diagnostics.

Ubuntu development reached the Login modal, but the offscreen Preview kept
BODY focus after Tab was sent with `sendInputEvent`. Use the root Chromium
debugger session's `Input.dispatchKeyEvent`, as the earlier Icons smoke does
for that iframe. Keep one press/release, the existing deadline and the required
modal-focus marker in both runners. The two macOS and two Linux release builds
passed on this commit. Logs and artifacts are in `artifacts/ci-a04b774/`.
The corrections await hosted verification on the next commit.

## Common Login regression and incremental checking: 6f68c1f (2026-11-20)

Release `44772098435` and validate `44772097935` fail seven jobs at the same Login
assertion: open/modal/focused document, but active element BODY after the smoke's
deliberate IDE/iframe focus handoff. After that handoff, send one native Tab and
confirm the modal contains actual keyboard focus within the existing deadline.
Require `renderer Login Popup keyboard focus passed: native Tab enters the active modal;`
in both runners, retaining the complete earlier Login marker and every assertion.
Do not focus a chosen input directly, send repeated keys, weaken modality or raise
deadlines. Existing debugger-session ownership and finally cleanup remain intact.

Intel additionally fails Page-title F9 during roughly 27 seconds of semantic work.
The compiler now compares fresh request-local import resolutions instead of
unconditionally invalidating every file, and delegates structural/ambient changes
to TypeScript's retained builder. Missing/new/removed/updated packages and current
source bytes must still be observed; triple-slash references remain conservative.
This replaces earlier blanket semantic-reset rules. Current strict diagnostics,
real event-loop turns, two workers, smoke budgets and native gates remain required.

All six portable suites and security passed for the original commit. Original
evidence from all eight failed jobs and all nine artifacts: `artifacts/ci-6f68c1f/`.
No local validation was requested or run. Fresh native hosted confirmation of the
corrected SHA and measured performance evidence remain pending.

## v0.0.39 Windows development focus (2026-11-20)

Release `44767311104` passed and published v0.0.39 on `e61092a`; the tag's
validate `44767310890` failed only Windows development smoke. The actual Login
exception was `Popup is not modal or lacks focus`, before Menu and API workflows.
This is separate from release generation, which completed on all six platforms.

Prepare the real Preview frame's focus lifecycle before the first Popup assertion,
including focus emulation for a separate Chromium target in the hidden window.
Previously this preparation occurred only after that assertion. Keep the same
session-owned finally cleanup around Popup and Edit checks. Retain modal state,
contained focus, recovery transitions, exact styles/geometry, native Edit focus,
mobile dimensions and the existing Login evidence marker in both runners.
Failure evidence records modality, document focus and active tag/name without
field values. Do not increase deadlines or manually focus an input to satisfy
the Popup assertion. No local validation was requested or run; require fresh
hosted Windows development confirmation of the corrected SHA. Original evidence:
`artifacts/ci-v0.0.39/`. The published tag remains unchanged.

## Remaining Intel Icons timeout: 25eda27 (2026-11-20)

Validate `44755230393` passed both Windows and Linux; security also passed.
Release `44755230374` passed all six portable suites and five build jobs. The only
failure is Intel packaged Icons F9. Its semantic phase spans about 9.3 seconds,
including repeated runtime-category checks, reaching bundling at 9,537 ms before
the existing ten-second Preview wait expires. Both diagnostic artifacts are
retained under `artifacts/ci-25eda27/`, with the original log and analysis.

The earlier reset rule included every `.generated.ts` module edit and forced
full runtime checking when inserting a component. Keep root-list and virtual
`.d.ts` declaration changes on the full-check path, but let TypeScript invalidate
ordinary generated modules and their dependents incrementally. This supersedes
the broader wrapper-reset rule below. Preserve full diagnostic collection,
strictness, current dependency resolution, ten-second Icons readiness, all icon
and F9 assertions, renderer health and native release gates. No local validation
was requested or run; fresh hosted Intel confirmation remains pending.

## Hosted follow-up: ef60767 (2026-11-20)

Release `44751739125` and validate `44751738790` still have two failing jobs,
but the failures moved. Windows exits on an actual Login geometry assertion,
not the runner deadline: its field font is sampled at `14.1316px` during a CSS
transition. Wait for finite panel animations within the existing frame deadline
before retaining the exact `14px`, dimensions, styles and modal/focus assertions.
Keep the existing Login evidence marker in both runners.

Intel fails the first Page-title F9 wait after adding typed page parameters.
Semantic diagnostics take 18,236 ms; compilation reaches 21,329 ms before Preview
publication. Native compiler/main sampling times out and yields no usable stacks.
Generated contract/root changes now start a fresh semantic builder with unchanged
syntax-tree reuse, avoiding incremental declaration-signature propagation while
checking the full current graph. Stable contracts still use affected-file checking.
Do not increase the 20-second Page-title wait or the 120-second runner deadline.
The earlier compositor/fixture changes did not establish a hosted resolution.
Original logs, all three diagnostic artifacts and analysis: `artifacts/ci-ef60767/`.
No local validation was requested or run; native hosted confirmation of the final
corrected SHA and a measured performance gain remain pending.

## Remaining hosted smoke timeouts: ccfeeca (2026-11-20)

Release `44747459185` passed all six portable suites and five native builds;
macOS Intel packaged smoke stopped in the reusable Menu F9 wait. Its compiler
reported 17,914 ms in semantic diagnostics and 21,472 ms through publication;
native samples contain process utilization but no usable call graphs. Validate
`44747459264` passed Linux; Windows passed validate then reached the unchanged
120-second development deadline just after API Client Designer. Its two real
Native Build inspections consumed about 20 seconds, reporting unresponsive Rust
tools. The log does not establish a Popup failure: that flow had not started.

Reuse one isolated fixture compiler for RestGO/API Client/Popup without touching
the live Preview graph, and cap only smoke-window offscreen delivery at 30 fps.
Keep real animation frames, screenshot paint fences, native probes, all assertions,
10-second Menu waits and the 120-second runner budget. API Client browser compile
start/finish logs distinguish cold compilation from later browser work. These
are performance corrections, not measured proof of the exclusive Intel cause or
a hosted pass. No local validation was requested or run. Evidence is retained in
`artifacts/ci-ccfeeca/`; fresh Windows and native macOS Intel verification of the
corrected final SHA remains required, along with the other existing release gates.

## Hosted CI repairs: d1cd89f (2026-11-20)

Release run `44743343376` and validate run `44743343463` stopped at the same
proposal diagnostic typing error in all six builds and both quality jobs.
Proposal diagnostics already contain blocking errors; retain the bounded message
handoff without reading a nonexistent category. All six portable-test artifacts
report the same 15 failed IPC cases due to the missing Electron `app` mock.
The fixture must supply `app.getPath` with isolated temporary user data while
preserving real handler registration, authorization assertions and cleanup.
The Codex source additions also received repository formatting. These repairs
have not been locally validated; no validation was requested. Retained original
evidence and analysis: `artifacts/ci-d1cd89f/`. Packaging and Electron smokes were
skipped, so require a fresh hosted pass of the corrected final SHA through every
existing native gate before claiming release readiness.

## Codex history persistence and context reuse (2026-11-20)

The existing panel smoke continues to exercise history, suggestions, draft
recovery and geometry through the real bridge. History now uses isolated
smoke user-data files and the panel waits for history loading before composing.
Retain all existing evidence and the disabled provider-discovery fixture.
The history disclosure describes local persistence instead of session-only
memory. Saved messages must not restore executable proposals from old revisions.
No validation was requested for this change; the earlier passing Windows battery
below does not cover persistence, context deltas or reused provider threads.

## Local Windows validation completed (2026-11-20)

`npm run validate` passed with Chrome enabled: 242 files / 1,815 tests,
strict typechecking, lint, formatting, icon and generated-source checks, and
Windows x64 packaging. All 15 Electron flows passed: standard, resources,
packages, deploy, updates and Native Build UI/export in development and packaged
modes, plus development debugger, Report Builder and native viewport. The
production dependency audit reported zero vulnerabilities. Evidence is retained
in `artifacts/validation-2026-11-19/` and `artifacts/smoke/`.

This local result covers the current update icon geometry, title menu, document
dirty indicators and Codex panel interactions described below. It does not
certify Linux/macOS, hosted exact-commit gates, real update installation or live
Codex account/model behavior. Node was 26.13.0; npm 12.2.0 was below the declared
12.2.1 minimum. Retain the prescribed CI toolchain and all native release gates.

## Preview recovery saved baseline (2026-11-20)

F9 saves the current project before compilation, including when typechecking
fails. Restoring the earlier valid source therefore dirties only that document
until the next Save. The recovery smoke requires that isolated dirty state,
then no document indicators after Save and exact restoration of every authored
source. This supersedes the earlier expectation of no dots before the final
Save. Preserve the recovery marker, diagnostics, native Monaco edit and Stop.

The IDE icon audit validates the bundled OpenAI brand marker, optical viewport
and current-color fill separately from Lucide's registered name and 2px stroke.
Unknown brand markers, malformed SVGs and unmapped Monaco icons still fail.

## Full Windows battery repairs (2026-11-19)

The style-parity browser fixture must give the Default Designer canvas the same
logical width as its compiled Preview. Default follows the available scroll
host width, with zero external padding and no additional bottom margin.
Account for zoom when sizing the fixture, without adding horizontal padding.
Preserve every style, alignment and geometry comparison across both layouts,
themes, widths and zoom levels.

The page-title polling regression fixture must expose the real shell's
`data-project-save-state="Saved"` contract. The removed toolbar label does not
satisfy readiness and leaves the fixture's mocked clock waiting indefinitely.
Keep both the post-compilation resampling and failed-build deadline assertions.
Both focused regression files and the full local battery passed.

IDE integration fixtures dispatch native menu commands through the typed bridge;
jsdom does not run Electron accelerators. Use Project Explorer to leave Styles
or RestGo and identify the editor document through its view navigation. Keep
dirty resource names, stable IDs, modal command guards and source checks.

Cancel Alt on release, preserving its press so Chromium delivers the release
that focuses the custom title menu. Keep the smoke's native input, menu opening,
dismissal, keyboard navigation and hidden second native row assertions.

Run Codex panel geometry after opening the project so Design/Code exists for
header alignment. Automated IPC setup disables Codex executable resolution;
this UI smoke must not launch an installed account's app-server or use network
services. It still exercises real renderer/preload/IPC status, unavailable quota
tracks, suggestions, history, draft recovery and connection settings. Live
authentication, model acceptance, reported quotas and inference remain separate.

## Activity bar update indicator (2026-11-19)

The update action appears directly above Codex, after the
activity bar spacer. The existing update smoke requires the 32 x 34px rendered
control, registered download SVG, visually hidden label, version tooltip and
accent notification dot for a confirmed newer version. Preserve the availability,
unsaved changes guard and install/restart feedback evidence markers in both
runners. No validation was requested or run; native appearance and real update
installation have not been verified.

## OpenAI assistant icon (2026-11-19)

The icon viewport is now `1.5 1.5 13 13` to enlarge the visible symbol by about 23%
while preserving control dimensions. The existing interaction requires this
viewport; rendered proportions have not been verified.

The assistant now uses bundled OpenAI Blossom artwork instead of the robot.
This supersedes earlier robot icon requirements. The existing panel interaction
requires `data-brand-icon="openai"` in the activity bar and chat header; preserve
the existing evidence marker and screenshot. Validation was not run.

## Project context disclosure removal (2026-11-19)

The Project context disclosure is intentionally removed from the chat. This
supersedes earlier disclosure interaction requirements. The existing Codex panel
interaction now requires its absence; keep the existing evidence marker and
other interactions. Project context remains part of AI requests. Validation
was not requested or run.

## Usage reset hints (2026-11-19)

Quota reset dates now appear as native usage-window tooltips. The existing
Codex panel interaction requires the old reset row to be absent while retaining
both usage tracks and the existing evidence marker. Validation was not run.

## Minimal Codex chat (2026-11-19)

The existing Codex panel interaction also requires the 8px composer corners,
borderless suggestion buttons and robot header icon. Retain history, context,
model/effort selectors, draft recovery, usage tracks, header alignment and the
existing panel evidence marker and screenshot. These styling changes have not
been run or visually verified.

## Codex activity icon placement (2027-01-01)

The Codex panel interaction checks that Extensions follows RestGo above the
flexible spacer. The OpenAI button sits below the spacer, immediately above
Project Settings. The update interaction checks that an available update
appears directly above Codex. Retain the existing evidence markers and panel
screenshot in both runners.

## Button palette icon (2026-11-19)

The existing Panel palette interaction also requires Button's
`square-mouse-pointer` SVG before inserting the Panel. Preserve the existing
Panel floating evidence marker. The updated interaction has not been run.

## Panel and Group palette icons (2026-11-19)

The existing Panel floating smoke palette interaction now requires Panel's
`panel-top` SVG and Group's `group` SVG before inserting the Panel. These
registry icons replace the shared generic layout glyph. Retain the existing
Panel floating evidence marker. This interaction has not been run.

## Activity rail background (2026-11-19)

The existing light/dark theme interaction also requires the activity rail's
computed background to match the adjacent sidebar. It uses the shared panel
color. The interaction has not been run; retain existing theme evidence markers.

## Sidebar tab appearance (2026-11-19)

The existing document-view geometry interaction now also checks Builder/
Responsive and Visual/Interaction for adjacent 32px tabs, rounded top corners,
square bottom corners and a selected surface/bottom border matching their
content. Their lower edges must meet the container's horizontal border.
Keep the existing document-view evidence marker. No validation was run;
rendered appearance remains unverified.

## Editor and Inspector border alignment (2026-11-19)

The existing document-view geometry interaction also requires the Inspector
selection header to align with the editor view row at both top and bottom,
with matching 1px bottom borders and border colors. Both rows use the shared
36px workbench header height, including the integration-warning Inspector
layout. The interaction has not been executed; rendered alignment remains
unverified. Retain the existing evidence marker and native release gates.

## Preview browser actions

The compiled F9 smoke uses browser anchors to download a Blob and follow a
loopback HTTP redirect to an attachment. It checks both files saved by Electron.
It activates an external anchor and the runtime's `Navigate` action with
`newWindow: true`, and checks both destinations passed to the system-browser API
while the Preview and IDE stay on their original URLs.
The smoke captures the system-browser call locally. Both runners require
`renderer Preview browser actions passed:`. This interaction has not run.

## Main toolbar removal (2026-11-19)

The entire main toolbar, including Beta, Web, document tab, status and action
buttons, has been removed. This supersedes older toolbar/Beta requirements below.
The shell interaction requires its absence and the workbench directly below the
32px title bar. Existing save waits use the actual shell save-state attribute;
document identity and dirty state use the editor workspace and Explorer. Save,
undo, redo and build interactions use menu commands; initial Open Project uses
the welcome action. Debugger evidence now requires `renderer debugger menu and
controls passed`, and the workspace marker is `renderer Designer toolbar removal
passed:` in both applicable runners. Keep Preview toolbar geometry, dirty-dot,
renderer health, deadlines and native platform gates. These changes have not run.

The debugger smoke variant requires `renderer Debugger pause context passed:`. A real
conditional breakpoint displays the mapped file and line. Inspect the raw
reason in Pause details and expand and restore Watch. Step into the authored
method, then check that the later exception is identified separately.

Preview is now the first activity bar action above Project Explorer and absent
from the top toolbar. The existing shell smoke checks placement and the disabled
welcome state. Preview interactions retain the Build and run (F9) accessible
label and exercise the relocated control. This update has not been executed.

The document view geometry interaction also requires a filled unsaved dot on
each tab when the active document is dirty and none when saved. It also requires
computed and rendered 8 x 8px dimensions for all visible
unsaved dots in document tabs, save status, view tabs and Project Explorer. Visible
Explorer rows must match their document tab's dirty indicator by stable ID. This updated interaction
has not been executed.

The existing Preview build-error recovery interaction now opens Project Explorer
and requires no document dots after Save, only the edited index document marked
after native Monaco insertion, and no document dots after restoring its exact
source and after the final Save. Closed dirty documents can retain Explorer dots;
the geometry interaction compares Explorer rows with tabs only when a tab is open.
Both runners require the recovery evidence marker ending with `isolated document
dirty indicators`. These updated interactions have not been run.

Bug report evidence now requires Help > Report a bug to open the existing GitHub
Issues destination and the former toolbar button to be absent. The existing Beta
indicator assertions remain. This updated interaction has not been executed.

The Electron shell smoke requires `renderer compact title bar passed: 32px, native
controls clearance, menu and keyboard access` in both runners. It checks the single
title row, drag/no-drag regions, clearance for native controls, Alt/heading keyboard
navigation and styled submenu opening/dismissal from a real renderer click.
Preview evidence requires the 32px caption above its existing 42px toolbar, hidden
IDE menu headings, and the application frame filling the remaining height. The
existing full-window screenshot evidence includes the caption. These updated
interactions have not been executed; retain native platform and release gates.

## Design/Code tab appearance (2026-11-19)

The existing document view navigation smoke also requires adjacent Design/Code
tabs aligned with the editor edge, rounded top corners, square bottom corners
and the selected tab's background and bottom border matching the editor surface.
Both runners now require the navigation evidence marker. These checks have not
been run; rendered appearance remains unverified.

Both runners require `renderer document view navigation passed: Nonvisual in the left sidebar`.
Pages and reusable definitions include **Nonvisual** beside **Builder** and
**Responsive**. From Builder, End opens the list and Home returns to Builder.
Project Explorer opens from the activity bar. The smoke checks that Design stays selected
and the canvas keeps its bounds. The document header displays Design and Code
with matching dirty indicators. The Output dock smoke checks that the canvas
fills the editor above the dock. The File Download smoke drops a component into
the left tab, opens Interaction, and returns to the list to select it. The
delete icon, Edit menu, and Delete key open the same
confirmation. Return to Builder to select the page, then reopen
Nonvisual Components before deleting the unselected File Download. The smoke
verifies aligned content, buttons at least 34 px high,
a shadow-free modal, Cancel focus, focus restoration, cancellation with both
Cancel and Escape, and removal after confirmation. The API Client smoke renames
the GraphQL Client to verify sorting by instance name. It checks case-insensitive
name search, combined type and name search, the result count, Enter to focus
and select the match, the empty state and clearing the field. The row's
properties action must select the GraphQL
Client and focus the Properties tab. Keep the icon and tester checks.
The Popup smoke checks that its selected list entry
and floating editor are visible together. The existing markers remain required.
These interactions have not been run.

## Workbench divider release (2026-11-19)

The existing `renderer workbench pointer resizing passed:` interaction now
requires each divider to release active/focus state on mouse-up. It then moves
the native pointer away without a held button, waits real animation frames and
requires an idle, unfocused divider with unchanged dimensions and no resize
shield. Both runners additionally require `renderer workbench pointer release
passed:`. Retain keyboard resizing evidence and all existing deadlines and health
checks. These additions have not been run.

## Workbench dock resizing (2026-11-17)

Both Electron smoke runners now require `renderer workbench pointer resizing
passed:` alongside the existing keyboard resizing evidence. Native mouse drags
exercise the left sidebar, right Inspector/Codex slot and Output dock. The
interaction checks actual intermediate panel dimensions and live CSS canvas
width, deferred responsive projection, hidden selection overlays during capture,
release at a coordinate beyond the last movement, measurement/overlay recovery
and restoration of each original size. Existing keyboard assertions, renderer
health checks and deadlines remain intact. These interactions have not been run;
source review does not establish frame-time performance or native platform
success. Keep the exact-commit release gates.

## Codex authoring panel (2026-11-17)

Both renderer smoke runners now require `renderer Codex panel passed: native
context, model and reasoning controls, suggestions, project context, draft
recovery, connection settings, live transcript, visual preview and close`.
The real activity-bar interaction opens the panel and checks visible geometry,
including alignment of the chat header divider with the editor view tabs,
two visible account quota tracks in the footer,
and reopening an archived conversation through the history control,
with registered conversation and trash SVGs instead of fallback stars,
empty-prompt send protection, both selectors, and catalog options restricted to
GPT-6.1 Terra/Sol and GPT-6.2 Sol/Astra when populated,
suggestion insertion, the project-context disclosure, draft retention across
close/reopen, clearing, connection settings and closing. When screenshot output is enabled it retains
`webrad-codex-panel.png` through the existing presented-frame capture helper.
The live transcript interaction sends a request through the panel and observes
reasoning, commentary and draft text before the fixture completes. It then
opens **Generation activity** to verify the finished message. With screenshots
enabled, the live frame is saved as `webrad-codex-live.png`.
Both runners also require `renderer Codex large active document and canvas MCP image passed`.
Both also require `renderer Codex automatic focus, field update, image reuse, reviewed proposal reference and request usage passed`.
The fixture puts more than one MiB of UTF-8 text in a Label and the active
source combined, using an in-memory copy of the open project. The request
names the Label with an empty selection. The prompt must fit the byte budget
and retain the inferred Label, document and source path. Changing only that
Label's width on the same document must produce a single width patch.
During the panel request the fixture calls `webrad_capture_canvas` through the
authenticated project MCP server. It decodes the returned JPEG, checks its
document ID, revision and dimensions, and looks for a color swatch on the
Designer page. A second swatch in the chat panel must stay outside the image.
The fixture waits for the project stylesheet and disables canvas transitions
while comparing the two static frames. It requests the same overview again
with the acknowledged image ID and requires a text-only confirmation with that
ID. After removing the swatches, the fixture waits for compositor presentation
through the shared paint fence before requesting the updated MCP image. Keep
canvas transitions disabled through that comparison. The updated image must
have different bytes, a new ID and no Designer swatch. With screenshots enabled,
`webrad-codex-canvas.jpg` contains the tool's first image.

The simulated provider submits its edits to the project MCP for local review.
It returns the accepted proposal reference with empty edit arrays. The panel
must recover the reviewed edits and display **Request usage** with two sent
images, one reused image, zero repairs and unavailable provider token usage.
The same fixture verifies that Apply starts disabled, the proposed visual
preview displays its label, and the proposed view is acknowledged before
switching to Current. The acknowledgement appears as an enabled Apply button
behind the inert modal host. Switching to Current omits the label, and returning
from the preview leaves Apply enabled and the open document untouched. With
screenshots enabled the proposal frame is saved as `webrad-codex-preview.png`.
No sign-in or paid inference is part of that UI smoke. The earlier smoke could
switch versions as soon as it found the proposed label in the DOM, cancelling
the animation frame that records the acknowledgement. The final Apply check
failed in [Ubuntu packaged validation](https://github.com/Atentor/WebRad/actions/runs/49146758653/job/151184128853),
[Windows development validation](https://github.com/Atentor/WebRad/actions/runs/49144882447/job/151178103373),
and [macOS Intel packaged verification](https://github.com/Atentor/WebRad/actions/runs/49144882370/job/151178175978).
The [v0.0.57 preflight](https://github.com/Atentor/WebRad/actions/runs/49146758648/job/151184128961)
blocked publication because the tagged commit lacked successful six-target
verification. Keep renderer health checks, deadlines, artifact retention and
publication gates in place.

## Windows development smoke at efe20a6 (2026-11-14)

Release run 43653046776 passed all six builds, all six portable jobs and assembly;
both macOS color picker interactions passed. Security and Linux validation passed.
Windows validation run 43653046857 failed at the development smoke's 120-second
functional deadline, after API Client evidence at 23:38:18.816 UTC. The original
log does not identify the active subphase after that point. The successful
packaged Windows run completed its final Popup/theme segment in 8.6 seconds.

The final Popup fixture awaited repeated animation frames in a hidden window
with default background throttling and no offscreen surface. It now uses the
same live-frame configuration as the main smoke window and logs elapsed times
for compilation, loading, first frames, layout, themes and reload. Preserve the
real frame waits, 363/768/320px geometry, 96px buttons, Popup reopen/state checks,
theme persistence, renderer health checks and original 120-second deadline.
Logs and the digest-verified artifact are in `artifacts/commit-review-efe20a6/`.
No local validation was requested or run; require fresh hosted results for the
corrected commit before claiming the development smoke failure resolved.

## macOS color picker smoke at c8c32ca (2026-11-14)

Release run 43636456438 failed both macOS packaged smokes at the same native
color picker opacity assertion. The raw CDP Cmd+A event did not supply the native
edit-command translation needed for macOS Select All. Without replacing the
existing percentage, typing 50 can produce a value rejected by the popup's
0-100 guard. Chromium documents the [macOS shortcut requirement](https://chromium.googlesource.com/chromium/src/+/3d3ee67f6904c527aca96b54588cb1008a17b23e).

The smoke now uses Home then Shift+End to select the percentage through
[Blink's shared key bindings](https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/renderer/core/editing/editing_behavior.cc).
The [native alpha control](https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/renderer/core/html/forms/resources/color_picker.js)
still receives real keyboard input. Keep the open-popup, 50% Inspector/canvas,
color-row geometry, undo and style-reset assertions and their original deadlines.
Failure diagnostics now preserve the original exception alongside picker and
Inspector values, canvas color and focus. Logs and digest-verified artifacts are
in `artifacts/commit-review-c8c32ca/`. No local validation was requested or run.
Require fresh successful native macOS jobs for the corrected commit before
claiming hosted resolution.
The original commit passed validate, security, all six portable jobs and all four
Windows/Linux builds. Assembly and publication were skipped after the two macOS
smoke failures.

## Local validation on 2026-11-14

Windows x64 validation passed 1,815 tests in 242 files with Chrome enabled and
no skipped tests, followed by packaging and complete development and packaged
renderer smokes. All 14 Electron smoke runs passed, including resources, packages,
debugger, deploy, updates, native-build UI/export and Report Builder. Inspector smoke edits
now explicitly confirm deferred text/number drafts before synthetic navigation.
The style-reset smoke creates, applies and undoes a temporary page style when
the fixture starts without one; alpha assertions compare Chromium's serialized
color against the expected hex value. Existing assertions and deadlines remain.
Supplementary results are recorded in `artifacts/local-validation-2026-11-14/`.
This is local Windows evidence; exact-commit hosted/native platform gates and
real provider/update installation evidence remain separate.

The bug report Electron smoke also checks that the Beta indicator is visible at
the start of the toolbar before Web. This interaction has not been run; retain
the existing evidence and release gates.

The Project Settings Electron smoke checks its position at the bottom of the
activity bar above Output before opening the dialog. This interaction has not
been run; retain the existing evidence and release gates.

Activate the smoke window and require document focus before clicking the swatch.
The isolated components process starts inactive and runs independently of Report Builder.
The Designer editing smoke opens Chromium's native color picker, changes the
page background to 50% opacity inside it, requires the actual canvas color and
undoes the edit. It also edits partial and complete color text, requires one
swatch, one text field and one palette button in the original row geometry,
and undoes those edits before opening the native picker. Both runners require
the original color row evidence.

The same Designer interaction now reapplies the original page Style over an
Inspector color override, requires the canvas to return to its styled appearance,
and undoes the assignment to restore the override. Both smoke runners require
the style-reset evidence. This interaction has not been run.

The Designer workspace smoke now reselects a component on the canvas while the
Project Explorer is open and requires its selected tree row to be visible while
the canvas retains keyboard focus. Both smoke runners require this evidence. The
updated interaction has not been run; retain all existing native release gates.

In the Designer editing smoke, enter zero for the ListBox width and press Enter.
The Inspector must flag the field and preserve the committed width on the canvas.
Correct the width, check that typing keeps the canvas unchanged until the editing
pause, then change it again on blur. Undo both edits and check the original width
in the saved project alongside the subsequently edited list items and event bindings.
Both runners require `renderer Inspector rejected zero width and saved later edits`.
With those width edits available to redo, enter a negative minimum width. Problems
must identify the ListBox and the failed limit. Leaving the field restores its
previous value. Redo must restore the earlier width on the canvas, and Undo must
restore the original width again. Both runners require
`renderer Inspector redo after rejected minimum width passed`.

Commit `c133ee276fd2309c028ad82006d0642723d5fecb` passed validate, security,
all six portable jobs and five release builds. Release run 43607366437 failed
the Intel packaged Menu Interaction Preview wait. Its ten-second wait began
about 3.8 seconds before compilation started and ended about 5.9 seconds into
semantic diagnostics. The seven-second semantic sampling threshold missed
the failure; the artifact contains no native compiler sample. Sampling now
starts after three seconds for both semantic diagnostics and bundling. This
diagnostic correction has not been validated and does not establish a Preview
performance fix. GitHub rejected the attempted job retry with HTTP 403
(`Resource not accessible by integration`). Retain all deadlines, assertions
and exact-commit native release gates.

The development and packaged renderer smokes now require Line Inspector/F9 and
Styles preview evidence, including newly presented screenshots. They exercise
the saved orientation, label, icon, style and geometry, then restore the
original page. These additions have not been run; retain the existing deadlines
and native release gates.

Tag `v0.0.33` at `3dc91f391e5bffe79030c4bbb06dabed0ef7c046` failed the
Intel packaged Icons F9 wait in release run 42598962327 while semantic
diagnostics were running. The same commit's main release verification passed.
The smoke's independent RestGO fixture had replaced the live compiler's single
incremental graph before Icons. Independent smoke fixtures now compile in
short-lived owned compiler processes, preserving the live Preview graph; no
diagnostics, smoke assertions or deadlines were removed. Native sampling also
records process-list errors and attempts a direct-child fallback. The original
sampling failed, so the expensive semantic operation remains unidentified and
the correction is not yet verified. Original logs and artifacts are in
`artifacts/release-review-v0.0.33/`. Keep the exact-commit native release gates.

At `f8ea9a6b8757a4a3e2874b34313542f488a385c2`, validate, security, all six
portable jobs and five release builds passed. Release run 42557774085 failed
Intel's Icons F9 wait while semantic diagnostics were still running after at
least 9,652 ms; the existing ten-second wait was not changed. Styles' three
presented screenshots passed and are retained. One unchanged Preview's semantic
phase took 34 ms, while other changed Previews took 9,235 ms and 6,743 ms. The
log does not identify the expensive affected file or builder operation.

Slow completed TypeScript affected-file categories are now logged without file
names or source content. After seven seconds in semantic diagnostics, the macOS
smoke runner samples only its owned compiler process tree and preserves results
under `native-diagnostics/`; the existing bundle sampling remains. Original
logs, project and screenshots are in `artifacts/commit-review-f8ea9a6/`. These
diagnostic changes are unvalidated and do not establish a performance fix. Keep
all diagnostics, checks, assertions, deadlines and native release gates intact.

At `15cc23ad26bb10b3b17cbbc5c1d5ce681587dbbd`, validate, security, six portable
jobs and five release builds passed. Release run 42554329686 failed the Intel
packaged smoke with `UnknownVizError` after unified Styles theme evidence and
before the first resized editor screenshot. No interactive Preview compilation
had started, so this run does not establish Intel's post-optimization duration.
Styles and Toast now use `capturePresentedSmokePage`, preserving image validity,
geometry, controls, viewports and deadlines. Both runners require
`renderer Styles presented screenshots passed:` for Toast, 1275px and 1600px.
Their `webrad-*.png` filenames now match failure-artifact retention; the previous
Toast image was omitted by that filter. Original logs, project and verified
artifact are in `artifacts/commit-review-15cc23a/`. This correction is unvalidated;
retain the complete final-commit platform gates.

At `640ff0535a40a5ea6fadbb14adf8cdd9079a0d74`, validate, security, all six
portable jobs and five release builds passed. Release run 42552208596 failed
the Intel packaged smoke at its 240-second global deadline while API Client
interactions still progressed. The retained log isolates repeated semantic
diagnostics: 13 Preview passes total 70,780 ms, versus 4,775 ms in native bundle
builds. No renderer crash preceded the deadline; the subsequent disposed-frame
error followed termination. The compiler now uses TypeScript's semantic builder,
versions every current source and rechecks changed files and affected dependents
before collecting whole-program diagnostics. Scope analysis remains per build,
only one compatible builder is retained, and predecessor host captures are
released. This optimization is unvalidated. Preserve strictness, all diagnostics,
the global and individual smoke deadlines, evidence and native platform gates.
Original logs, project and screenshots are in `artifacts/commit-review-640ff05/`.

At `e2e481d5b9974bfea1704f63d6a3b9776c393aba`, lint passed and completed jobs
in release run 42551356519 and validate run 42551356619 failed formatting in
`apps/ide/main/package-toolchain.ts`. Prettier now wraps the timeout rejection
call as required. Original logs are in `artifacts/commit-review-e2e481d/`.
Security passed; the remaining jobs were still running at inspection. This is
a formatting-only correction; the final commit still requires hosted gates.

At `bdcdeeb000ffc42de5990786ce294d4223c95382`, all six portable jobs and security
passed. Release run 42548501419 and validate run 42548501538 stopped all eight
quality/build jobs at the same `no-undef` error: the portable test diagnostic
writer used `Buffer` without importing it. The script now imports `Buffer` from
`node:buffer`. Logs are retained in `artifacts/commit-review-bdcdeeb/`; no workflow
artifacts existed because packaging and smokes were not reached. This correction
has not been locally validated; the final commit must pass the complete hosted
gates before release readiness is claimed.

Tag v0.0.32 at `2d3a7febd932edce71e3f55a75d742fe60fc5ce1` passed all six
builds, packaged/update smokes and artifact staging in release run 42545283231.
The Intel portable job failed the first project IPC concurrency case at five
seconds; its cold import is now performed in setup. Validate run 42545283302
failed three Windows NPM integration cases after a five-second toolchain probe
timed out and cached an unavailable result. Inspection now reads the installed
NPM manifest instead of starting the full CLI for its version, continues probing
the external Node executable, and does not cache unavailable results. Linux
validation and security passed. Assembly and publication were skipped. Original
logs and the verified Intel artifact are in `artifacts/release-review-v0.0.32/`.
Both workflows now upload failed portable test output and environment metadata
from `artifacts/tests/`. These changes are unvalidated; preserve all deadlines,
assertions, the two-worker limit and final-commit native verification.

Tag v0.0.31 at `6b8270e69523da6fab9411a136b431d3adebb29f` passed validate,
security, six portable jobs and five builds. Release run 42530885947 failed
macOS Intel during Forge's Electron copy with `TypeError: fetch failed`; the
log did not expose the URL or underlying cause, and no failure artifact existed.
The Intel packaged and update smokes did not run; assembly and publication were
skipped. Main verification run 42529122226 passed all six targets and assembly
on the same commit. Forge now uses the installed Electron package's checksums
to verify archives without repeatedly downloading the checksum file; scoped
download diagnostics were added. This change is unvalidated and does not prove
which request failed. Preserve integrity checks and all native release gates.

On 2026-11-07, local Windows x64 validation on the uncommitted checkout based on
`6a562bda75a0d745594dff7f2604fa21c791c0a0` passed 242 test files and 1,815 tests
with Chrome enabled and no skips, as well as typecheck, lint, formatting, source
checks and packaging. All 15 local Electron smoke flows passed after correcting
reusable nonvisual IDs, Aurora's Payments component and Login registration
spacing. Logs and the original Login failure are retained under
`artifacts/release-battery-20261107-162417/` and `artifacts/smoke/`.
This checkout is not an exact hosted commit; updates and Payments were exercised
with fixtures rather than an installed update or live provider.

Tag v0.0.27 at df7dd20 passed validate, security, six portable jobs and five
release builds; release run 42199526517 failed the macOS Intel packaged Icons
F9 wait while Preview was still collecting TypeScript diagnostics. The retained
smoke artifact contains the project and original log. The same commit's main
verification passed the Icons F9 interaction with diagnostics taking 4,361 ms;
the tag run was still in that phase after more than eight seconds. Assembly,
the Intel update smoke and publication did not run. Progress now separates
options, syntactic, global and semantic diagnostics without omitting checks.
This instrumentation is unvalidated and is not a proven performance correction.
Retain all deadlines and assertions and use new native evidence to isolate the
slow work before changing diagnostic behavior.

For a004818, release run 42154900972 passed all six portable jobs and five
builds. macOS Intel failed in Forge packaging with `TypeError: fetch failed`,
without a URL or underlying cause in the log; its packaged and update smokes
were skipped and no failure diagnostics artifact was produced. Validate and
security passed. Do not infer a product defect or weaken gates from this error;
retry the failed hosted job when authorized and inspect any subsequent failure.

The d30c8ca release and validation jobs stopped at formatting in seven files,
before packaging and Electron smokes. Those files were formatted and generated
runtime sources synchronized locally. A new exact-commit hosted run is required
to establish the results of the remaining release stages.

The Windows development smoke passed after updating the composite Edit selectors
and routing native pointer and keyboard input to the Preview's debugger target.
The packaged and update smokes and other native platforms remain unverified for
these changes.

The 2026-11-05 local Windows x64 release battery stopped at Toast documentation
formatting. The separately executed portable suite reported four failures: Toast
was absent from the language fixture and was incorrectly treated as a layout
control in two margin tests, while the API Client test expected an exact message
without the new diagnostic context. Both standard Electron smokes stopped because
the Aurora template omitted WebToast. The packaged update smoke passed. The
subsequent corrections have not been rerun or verified; preserve the full battery
and hosted exact-commit requirements.

The existing real IDE smoke also exercises Toast palette insertion, duration, position, icon selection, events, style binding, persistence and Undo, and requires `renderer Toast Inspector passed:`. The Styles workspace smoke additionally requires `renderer Toast style preview passed:` with four state icons without backgrounds, dismissal controls, shadow clearance and a screenshot. This new evidence has not been run.

A release is ready only when its exact tagged commit passes the real distribution
workflow on all six platform and architecture targets. Local checks do not replace that evidence. This
checklist complements [AGENTS.md](../AGENTS.md) and the [release guide](releases.md).

Release verification runs portable tests and packaging/smokes in parallel on the
six native targets. Assembly requires both complete matrices to succeed for the
same workflow run; neither matrix alone establishes release readiness. This
workflow change has not yet been verified on hosted runners.

## Agent execution policy

Run local tests/validation only when the user explicitly requests them. Ordinary
implementation, fixes, or documentation do not authorize tests, smokes, validate,
typecheck, lint, formatting checks, builds, or packaging. Do not routinely ask to
run them; deliver the edits and state that validation was not requested. Keep
requested validation within scope. Full release-candidate commands below require
an explicit full-validation request. CI gates and evidence requirements remain
mandatory before claiming release readiness or publishing.

## When changing code or UI

Both runners require `renderer Data Grid calculation Interaction passed:`. The
existing Data Grid renderer flow opens the Interaction tab, creates the typed,
synchronous `OnCalcCell` handler, checks its index and value helpers, and restores
the original source and fixture. Both development and packaged Windows x64
smokes passed this interaction on 2026-11-14.

Both runners require `renderer Repeating Group calculation Interaction passed:`.
The renderer inserts a Repeating Group, a nested Panel and Label, checks that
`OnCalcRow` appears only for the repeated descendant, creates and saves the
typed synchronous interaction, captures the Inspector and restores the fixture.
Both development and packaged Windows x64 smokes passed this interaction on
2026-11-14.

Both runners require `renderer RestGO connection layout passed:`. The existing
settings smoke also expects confirmation after one application of the instance
URL and API token, then verifies persistence after Save. The workflow edits the
API defaults and User session fields in Application, then opens Administration and
Development login. It checks the selected tab, the fixed Apply configuration
footer, the unboxed 24 px section heading icons, readable controls and panel
width without horizontal overflow. At desktop and narrow sizes it verifies that the API defaults, session settings
and development-login fields use two columns where the workspace has room and
one column otherwise, then captures presented frames of the application,
session, administration and expanded development login. The API Client
workflow opens the development-login disclosure and uses the shorter Sign in/Sign
out actions while retaining session, JWT and password-clearing evidence. Both
runners also require `renderer RestGO administrative layout passed:`. After a
real fixture admin connection, that workflow verifies the secure-remember
message and resulting encrypted/session storage state, connected URL, catalog
counts, available actions, horizontal and narrow layouts, and overflow. It
checks that the verification toast is fixed to the upper-right corner without shifting
the workspace and dismisses automatically. The connected administrative card
is captured at both sizes.
Both runners also require `renderer RestGO published APIs layout passed:`. The
API Client fixture requires the first catalog request to verify a cold token
before serving the other resources. The workflow refreshes the catalog, confirms
the IDE stays connected, and checks that three temporary publication cards fill
one column with available actions and no horizontal overflow at
desktop and narrow sizes. It unpublishes and republishes a fixture API through the
real controls, checks the status-specific action colors, icons and accessible
names, verifies that no success banner appears for either transition, captures
both action states and restores the fixture. It also focuses the published API
search, checks that filters sit above the independently scrolling catalog,
checks the complete-field outline and absence of an inner outline,
filters and clears a query, and captures focus at both workspace sizes.
The methods row shares the publication surface, with a divider between publications.
These updated interactions have not been executed for this UX change.

Both runners require `renderer RestGO API Client grouped import passed:`. The
existing API Client flow imports a grouped endpoint with GET/PUT badges,
searches by method without splitting its row, and imports each method as a
separate request. It checks both request methods, their inputs and a
grouped-picker screenshot. The synchronization flow updates both imported
requests after saving and refreshing the catalog. These interactions have not
been run.

Both runners require `renderer RestGO endpoint editor passed:`. The existing
API Client flow checks the endpoint database default, manual All databases
selection across refresh and combined search, then opens Publication and checks
its access defaults. It checks the fixed save footer in Overview and sends a native
ArrowRight after confirming Overview focus at each viewport size. It verifies
GET selection and focus before checking the SQL editor. The inline SQL editor
spans the width below Execution and fills the panel above the fixed save
footer. The narrow check requests 900 × 684 and verifies that Monaco keeps its
112 px minimum height, allowing one pixel for rounding. The method content
scrolls when the controls and editor need more room. At 1440 × 900, the SQL
group fills the visible panel. At both sizes, the group
reaches the end of the content and the footer stays visible. Monaco colors
keywords, functions, identifiers, operators and strings in the active theme and
renders SQL at font weight 300. At both sizes, the smoke focuses the SQL group,
checks its outline, types into the draft and verifies that Discard changes
restores the saved script. It then edits GET and PUT and
checks that drafts survive switching tabs. Editing and discarding must not write
to RestGO before Save endpoint. After saving, the smoke checks that the compact
confirmation is fixed to the upper-right corner, leaves the workspace in place and dismisses
automatically. The server-save and imported-client synchronization assertions
remain required. This updated flow has not been run.

On `7382c49f`, the native 900 × 684 viewport left Monaco only 99 px. The SQL
group reached the panel bottom and PostgreSQL highlighting was correct.
[Job log](https://github.com/Atentor/WebRad/actions/runs/53154858670/job/164602153619)

On `9fd7a7a`, the macOS Intel packaged smoke selected GET and measured the
expected editor bounds, but it never found the rendered `SELECT` token. Register
Monaco's official PostgreSQL grammar synchronously in the lazy SQL editor
before creating its first model. Require the PostgreSQL language and the
rendered keyword color, and record token text, classes, and colors on failure.
Keep the existing deadline and subsequent editing and persistence assertions.
[Job log](https://github.com/Atentor/WebRad/actions/runs/48184940381/job/147897561117)
[Failure artifact](https://github.com/Atentor/WebRad/actions/runs/48184940381/artifacts/16228358257)

On `3f7cda4`, macOS Intel passed and the macOS ARM64 packaged smoke showed
the whole single-line query as one neutral token, despite the correct `pgsql`
model and layout. Monaco 0.58's visible-range pass can skip the first invalid
line when it is also the last visible line, leaving it to idle tokenization.
Use Monaco's model-line colorizer for short one-line SQL on mount and model
changes. The smoke also checks the restored query's visible keyword color
after Discard changes, within the existing deadline.
[Job log](https://github.com/Atentor/WebRad/actions/runs/48188381576/job/147909497089)
[Failure artifact](https://github.com/Atentor/WebRad/actions/runs/48188381576/artifacts/16231636457)

Both runners require `renderer RestGO GraphQL operation editor passed:`. The IDE
opens GraphQL from RestGO, reads an authenticated fixture schema and enables
Query and Insert for one published table. The flow assigns one endpoint name,
configures a typed query filter and return fields, checks that unpublished
Delete is disabled, and verifies the shared name and both saved action contracts.
It saves and reopens a field display name shared by Query and Insert and
checks that an unlabeled field suggests its original name.
The smoke enables actions in Overview, opens Query with the keyboard, and
searches for a source field in Field labels. At both viewport widths, it checks
that the action panel belongs to its selected tab and can scroll independently
of the visible save footer.
The operator selector
shows `=` and `<>`, and the saved filter retains `neq`. It reopens the single
table entry and adds a draft OR group with a condition. At desktop and narrow
widths it checks the continuous editor surface, responsive filter rows, matching
30 px heights for fields, selectors and condition buttons, indentation of the
group, inline pagination and absence of horizontal overflow. The Return fields
tree must show collapsed relationships, compact rows, Lucide field/relationship
icons, highlighted selections, right-aligned GraphQL types, the collection filter,
search, selected-field count, and
Expand All/Collapse All controls without a redundant table header or toolbar
overflow. The smoke selects the readable descending sort direction and verifies
that `DescNullsLast` is saved and restored. It checks that sort and pagination
sit beside the fields in wide editors and below the fields in narrow editors.
The editor uses the panel's full content width. The schema fixture includes a
long field list so the smoke can verify that the tree grows past 360 px, uses
the panel scrollbar, and keeps relationship chevrons aligned on the left.
The Insert tab shows fields to write before return fields. The endpoint list
stacks its name and database/table metadata and
never breaks the endpoint name mid-word.
It captures both presented frames, removes the draft group and confirms the
editor is clean. Authoring must use read-only RestGo requests.
In the Designer, the Data Grid initially has no endpoint for an empty GraphQL
Client. The flow searches by database, endpoint, and action, then switches
between Active and Inactive to check the draft selection. It sees Query and
Insert on the same row and saves while that row is hidden by the filter. The
Data Grid selects the named endpoint automatically and enables Insert when
record editing is turned on. The flow reopens its binding and a ComboBox
binding. It checks both endpoints in the control selectors and verifies that
the Data Grid offers actions from the chosen endpoint. It saves and reloads both
client endpoint keys, checks the binding guards, and detaches an unused endpoint
while the other binding remains active.
The API Client editor still exposes HTTP requests and the grid offers both client types.
The GraphQL Client layout check aligns the full-width header and footer,
the search and status controls, and the operation list. It checks that the
protected endpoint fits on one compact row with its usage details and captures it
in `*-graphql-client.png`. The Save action stays visible.
This updated flow has not been run.

Both runners require `renderer GraphQL Data Grid compiled runtime passed:`. The
compiled browser fixture resolves operations from two attached endpoint keys.
It checks that executing a typed query from the second endpoint leaves the first
endpoint's Data Grid and ComboBox results intact and checks field labels in the
record editor with and without a grid override.
It uses GraphQL Client for Data Grid cursor navigation and checks the ComboBox's
independent labels and keys. It prepares a selected query's
typed parameter in one action and calls that operation's `execute()` in another.
It checks that the Data Grid shows the filtered result and updates again
when the filter is cleared, then exercises record drafts, undo and an
explicit change save.
This updated flow has not been run.

Both runners require `renderer File Download Inspector and Interact passed:`
and `renderer File Download compiled runtime passed:`. The Inspector smoke
inserts File Download from the nonvisual palette and checks its three events.
The compiled fixture holds an HTTP response halfway through the download until
the typed handler reports an intermediate number. It then checks 100 percent,
the finished result, and the bytes saved by Electron. The template chooser also
requires `renderer Aurora File Download example passed:` for the Files page's
button and progress bindings. The browser template test runs that button in
Preview and exported output using the bundled JSON.

Both runners require `renderer Payments Inspector and Interact passed:` and
`renderer Payments compiled runtime passed:`. The existing nonvisual Inspector
flow inserts Payments, edits gateway/mode, checks the three default-on automation
settings and all thirteen events, checks the RestGo integration warning against
the fixture's project setting in both Inspector tabs and its absence for Timer, saves its
strict authoring properties, and restores the fixture through Undo. The existing
RestGO browser flow compiles concrete payment instances and a typed Interaction
handler against a local HTTP fixture: one-call Pay/Subscribe, native navigation
interception for the fixture checkout, pending HTTP 202, original idempotency key,
automatic durable recovery, checkout readiness versus financial confirmation,
history accumulation, synchronization, selected subscription cancellation and
logout cleanup.
The fixture performs no live provider charge and does not certify provider/webhook
behavior. These updated interactions have not been executed for this change.

Both runners require `renderer API Client network diagnostics passed:`. The API
Client designer smoke exercises a real response without CORS headers and checks
that the browser failure reports request origins and actionable guidance. This
evidence has not been run for the diagnostic change.

The `renderer UX Designer editing passed:` workflow drops a Popup from the
palette, verifies that it opens selected in Design, and undoes the insertion.
It also inserts a Popup through the palette with Enter and measures the editor,
selection frame, and translucent backdrop
against the visible canvas on a tall page, then scrolls and reopens the Popup
while preserving the scroll offset. It verifies that a page input cannot receive
focus and that a native click over it leaves the Popup selected. With a child
selected, the **Close popup editor** button must be visible inside the scrolled
canvas and outside the Popup bounds. Click the button with native input,
reopen the editor by selecting the child in the tree, then press Escape.
Both actions must remove the editor, backdrop and close button, select the
page and preserve the scroll offset.
A native wheel gesture leaves the canvas at its existing scroll offset while the
Popup is open and scrolls the page again after dismissal.
Both smoke runners require `Popup drop opens its editor in Design`,
`Popup centered in visible canvas after scrolling and reopening`,
`Popup blocks canvas background focus and selection`,
`Popup locks and restores canvas scrolling` and
`Popup external close button and Escape restore page selection`.

The existing `renderer API Client designer passed:` workflow also checks the
request, settings and response sections, readable controls and bounded layout at
desktop and notebook widths, and captures the populated response fields. This
updated UX evidence has not been executed for the API Client polish.

Both runners require `renderer Inspector visual polish passed: readable rows, bounded layout, paired dimensions, sections, descriptions, search and handler actions`.
Keep the shared Visual and Interaction typography, 28 px editors and horizontal
containment checks. Name and Style share a section. Width and Height share a
line at 330 px and above. Collapse all, search for Width, clear the search and
verify that the section is collapsed again. Expand all and toggle descriptions.
In Interaction, filter to OnKeyDown and clear the search. Create the typed
handler with its row action and check that it changes to Open. The empty handler
cleanup flow still uses double-click and checks that Bound shows the working
event after Save. The updated interactions await execution.

Both runners require `renderer API Client authorization passed:`,
`renderer API Client response refresh passed:` and
`renderer API Client compiled authorization passed:`. The existing API Client
workflow configures client-level Basic Auth through the Authorization tab,
inherits it for a request, compares the real HTTP header, saves/reopens masked
credentials and changes endpoint to require removal of previous response fields.
The compiled browser flow uses a saved Basic Auth client and its typed request
instance against the HTTP fixture, alongside all existing RestGo assertions.
These interactions have not been executed for the 2026-11-04 changes.

Both runners require `renderer Edit label style preview passed:` for the style
editor's label and icon position controls and right-edge spacing in the live preview. This
new evidence has not been run.

Both runners require `renderer Edit mask Inspector and F9 passed: Max Length`.
The input must accept four of five hexadecimal digits and retain the separator.
The shared
real IDE interaction inserts Edit, checks opt-in Inspector defaults, saves a
pattern with an optional group and a custom uppercase hexadecimal token, and
compares Designer/compiled text, the unclipped accessible label and icon geometry,
including the available vertical space and left edge. It
checks the icon is decorative before binding OnIconClick, creates a typed
Interaction handler, and checks compiled hover changes only the icon color,
alongside pointer and keyboard activation.
Native Chromium input must format before input
handlers observe it; Backspace after a separator must delete the preceding
editable character and retain the caret. Preserve input/change delivery, saved
model checks, Undo cleanup and fatal renderer-error handling. This interaction
has not been executed for the Edit mask change.

Both runners require `renderer Date Inspector and F9 passed:` and
`renderer Date popup field alignment passed:`. The shared real IDE interaction
inserts Date, reviews date-only defaults, changes to datetime and sets both
Inspector coordinates (Left 240, Top 64) to leave room for the full calendar in
short Previews. It verifies the saved position and canonical value and compares
Designer/F9 field paint and unclipped input/icon geometry. It opens the actual
calendar through native Space activation and measures the popup's left/right edges and width
against the complete date field with a 260px popup-only minimum (1.5 px
tolerance). Narrow fields retain their own width while the popup starts at the
same left edge. Evidence also records the measured vertical bounds and requires
placement below the field, viewport containment and lack of internal clipping.
It selects a day and applies it while preserving time, then
checks native text typing, masking, Input/Change delivery, impossible-date
rejection. Cleanup uses Undo for the insertion and up to four property edits and
compares the complete saved page with its original. Preserve the stable ID,
existing deadlines and fatal renderer error handling. The updated interaction
awaits verification.

Default style typography evidence must retain centered Button icon/caption
content, Roboto 15px/20px normal text (400), and 22px icons in all presets and
both project templates. Check 8px card and button corners for the original
presets, 12px card, 24px button and 18px Data Grid button corners for YouTube,
10px card, 8px button and 6px Data Grid button corners for Flat CRM and
Vivid CRM, and 12px card, 8px button and 6px Data Grid button corners for
Marketplace.
Check the YouTube tutorial menu's neutral selection colors. The existing Designer/Preview button
parity flow also compares vertical alignment, typography and spacing. Both
runners require the updated template-chooser and button-parity evidence strings.
The bundled examples carry these saved defaults; existing user projects keep
their authored typography. These smoke definitions have not been executed as
part of the 2026-11-02 polish.

The template chooser smoke verifies that the YouTube preset seeds two editable
style variants, neutral icons and both tutorial charts. The Charts editor smoke
checks the computed grid color, axis label color, line width and point opacity
on its line plot. Both runners require `computed plot styles` in the Charts
configuration evidence.

The template chooser smoke uses the **Application theme** combobox to select all
eight presets. It checks the Light and Dark swatches and both template previews
after each change. At the standard viewport it checks that both template cards
fit without internal scrolling, the larger theme preview fits beside the
combobox, and the aligned fields and creation actions remain visible.
Both runners require `renderer shared Dark graphite surfaces passed:`. The
chooser checks the graphite canvas and surface in every Dark swatch. Each
template's generated palette must also supply the shared raised, input, border,
overlay, media and scrollbar track colors. In the CRM presets, check that summary
cards link to the raised Dark surface and labels keep their status tints.
Retain the existing preset-specific Light and action color checks.
Both runners require `renderer Default Button hover passed:`. The chooser smoke
resolves palette references and theme overrides in each template, then compares
the Default Button's hover and base fills in Light and Dark. Hover must increase
CIE `L*` by at least 9 for solid fills and at both stops of each gradient fill.
Fresh defaults use fill-only hover.
Aurora Dark also requires a white Default Button caption and inherited icon
color, with at least 4.5:1 contrast against both gradient stops in Base, Hover
and Active.
Both runners require `renderer Aurora style library passed:`. Check the
twelve editable variants in both templates, the graphite Dark fill of Panel
Accent, and the style bindings on Overview, Data, Media and the reusable card.
Both runners also require `renderer Designer Default Button hover passed:`.
Move the native pointer onto and away from the protected Default Button in the
Vivid CRM Light Designer fixture. Its computed fill must change and restore,
and its hit bounds, visual bounds and selection must stay stable.
For both CRM presets it checks each solid Light and Dark palette, editable
action, card, pipeline and **Icon Soft** styles in both templates, white
Default Button captions and icons in both modes, and the outline button's focus
ring. Check the violet Dark action states and lighter link color for Flat CRM,
and the neutral Light text and green action states for Vivid CRM. The tutorial
must bind the Overview actions, welcome card and stage labels to their intended
styles and apply **Icon Soft** in its reusable cards. Both runners require
`Flat CRM swatches, style variants and Overview bindings`,
`Vivid CRM swatches, style variants and Overview bindings` and
`white Default Button and Icon Soft in both presets` in the template chooser
evidence.
Marketplace requires `renderer Marketplace template chooser passed:` in both
runners. Check the blue action fills, white Default Button caption and icon,
editable product and offer styles, and the Icon Tile geometry in both templates.
The Overview example must preserve navigation handlers and use the intended
button, card, product badge and shopping bag icon styles.
The New Project and About WebRAD checks also require a computed modal
`box-shadow` of `none`.

Both runners require `renderer existing project theme switch passed:` from the
desktop project fixture. Open **Styles > Themes > Change preset** in the Vivid
CRM project, select Flat CRM, check both swatches, and cancel. Reopen the picker
and apply the palette alone. Apply again with Default styles and preset variants
enabled, then save through the IDE. Load the saved project and compare the
Default Button ID, existing variants, palette links, component bindings and
authored sources. Check that the new Flat CRM variant and its conflicting
palette entry have separate identities. Both Windows x64 runners verified this
interaction on 2026-12-23.

Project Settings draft-protection evidence must include the discard confirmation
with both actions inset from its edges, buttons at least 34 px tall, no horizontal
overflow, initial focus on Keep editing, and working Escape/discard behavior.
Both runners exercise this through the shared native-build smoke and retain
`renderer Project Settings draft protection and validation navigation passed`.

The native build smoke also requires `renderer Build Application destination passed:`.
Select Web/PWA and confirm that the preview uses the saved parent folder,
project name and export environment. Change the parent through the picker
and restore it before continuing the platform checks and CI export.

Packages / NPM has a scoped real Electron flow in both development and packaged
runners: pass `--webrad-smoke-packages` to the existing root smoke script.
It requires real public registry access and external Node.js 20+/NPM 10+ on PATH.
The flow installs into an isolated temporary project, retains actual NPM logs,
and exercises the Project menu, dialog geometry, Explorer direct dependencies,
Monaco completion/hover/strict diagnostics, Unit-to-Page F9 execution, Debug Unit
breakpoints and value evaluation, static Web/PWA output without Node APIs,
reopening, lockfile restoration, update, removal and unresolved imports.
Required evidence prefixes are `renderer Packages dialog passed`,
`renderer Packages empty layout passed` (framed installed/registry panels,
manual installation and useful empty-state guidance),
`renderer Packages notebook layout passed` (1366x768 and 1280x720, a dialog
bounded to 940x600 px or the available viewport, visible header/footer actions
and independently scrolling lists),
`renderer Packages install and Explorer passed`, `renderer Packages native menu passed`,
`renderer Packages presented screenshots passed:` (desktop, both notebook sizes,
720px layout and native Monaco menu captured from actual marker-free frames),
`renderer Packages Monaco passed`,
`renderer Packages Preview passed`, `renderer Packages Debug passed`,
`renderer Packages Web PWA passed`, `renderer Packages lifecycle passed`,
`renderer Extension rollback passed:`, `renderer Component packages passed` and
`renderer Extension store lifecycle passed:`.
The extension flow supplies temporary paths to the main-process file pickers.
Create the nonvisual SmokeCounter 1.0.0, exercise its event in an isolated
preview and install the exported archive. Confirm that a first install offers
no rollback. Use the generator in a second folder to create 1.0.1, export it
and choose **Replace from file**. For each version compare the embedded archive
and the npm lock entry with the export. Check the saved SHA-256 values against
the installed package metadata, component manifest, runtime and declarations.
Use the rollback button in **Installed** and require the original 1.0.0 files,
the complete previous dependency graph, the exact lockfile and the disappearance
of the rollback button. Remove the exported and staged archives and installed
modules, then reopen and restore from the project. Check Monaco completion
and F9 for the service alongside a legacy visual extension without an explicit
API version. Retain the legacy scenario when introducing new API versions.
The component package smoke opens an
isolated project with a locked npm fixture, inserts the component through the
palette, saves its default property, checks Monaco completion and an invalid
assignment, and runs F9. The browser checks that the page calls the typed
component method and that assignment updates the mounted instance.
Keep uncaught renderer errors fatal. This scoped flow does not certify native
Tauri execution on other platforms or replace exact-commit release gates.

The Login workflow requires `renderer Login configuration and F9 passed: compact editor; Aurora appearance; compact template; project styles; mobile fields at least 16px type and 44px height;`
in both Electron runners, covering the bounded 1040 by 620 px configurator,
compact header/close control, two-column settings, visible footer and scaled
editor-only preview occupying half the desktop body without horizontal overflow,
plus project Style/None selectors for each internal element, compatible type
filtering, persisted IDs and the same bindings in Designer/configurator/F9,
Aurora surface/input/button gradients and shadows,
associated Edit labels and decorative field icons with unclipped geometry in Designer
and F9, real compiled password input focus with the project Style's visible outer
indicator and no inner outline or shadow, preview/runtime form-spacing parity,
palette/configuration persistence (including Registration metadata), Panel, native modal
Popup and mobile field geometry. The compiled sign-in button is centered at
120 px with the default caption. Measure the modal button and the registration
panel after their finite style transitions finish within the existing deadline.
The default desktop form uses 14 px type,
36 px fields, 20 px panel padding on all sides in desktop/mobile, 8 px field gaps
and a shared remember/password-options row; the
registration card with the default bound label styles fits within 500 px. Mobile inputs retain at least 44 px touch
height and 16 px type. `renderer Login authentication passed:` exercises
the compiled typed template against the existing RestGo HTTP fixture, including
registration without automatic authentication, Tag and Filter round-trip, mismatch/error feedback, login,
the shared session and password clearing. Keep the fixture boundary explicit;
these records do not establish a live RestGo deployment's behavior. The workflow
must be executed under an explicit validation request before claiming it passed.
The Edit label and icon evidence has been updated but has not been executed.
The compiled Edit focus evidence has also been updated and has not been executed.

`renderer Login recovery passed:` is also required by both runners. The existing
RestGo HTTP fixture exercises the real recovery forms, anonymous request/confirm
calls, preserved route/placement, URL cleanup before authored construction,
expired/reused links, matching-password validation, the typed completion event,
no automatic session and login with the changed password. The Login UI workflow
also saves recovery settings and previews both recovery forms, including Popup
navigation. SMTP delivery and a live RestGo deployment require separate evidence.

1. Preserve the requested product contract. Changes to controls, labels,
   navigation, shortcuts, or layout require reviewing `apps/ide/main/*smoke*.ts`,
   main.ts smoke interactions, and required evidence in both
   `scripts/smoke-development.mjs` and `scripts/smoke-packaged.mjs`.
2. Update existing smoke interactions for current behavior. Verify intentionally
   removed controls are absent and supported features still work. Do not restore
   obsolete UI merely to satisfy an outdated test.
3. Runtime/embedded-source changes require `npm run runtime:sources` and the
   corresponding generated files. Keep strict types, Electron isolation, and
   integrity checks intact.
4. When full release-candidate validation is explicitly requested, run on the
   final checkout (use `npm.cmd` on PowerShell):

```sh
npm run validate
npm run smoke:development
npm run smoke:packaged
npm run smoke:packaged -- --webrad-smoke-updates
```

Validate includes icons, generated sources, strict TypeScript, lint, portable
linked-temp tests, formatting, and host packaging. Electron smokes are separate.
Keep at most two test workers in `vitest.config.ts`, without CLI/workflow overrides.
Passing assertions with worker RPC errors or unexecuted groups still fail.

Preserve real event-loop turns in `tests/setup/worker-event-loop.ts`. Synchronous
TypeScript suites must service pending worker messages between cases. Resolved
Promises/fake timers do not provide that boundary; longer transport deadlines
are not a fix. Keep isolated profiles/projects. On failure inspect the original
error and `artifacts/smoke/` raw log, metadata, and retained project. Do not rerun
until green without investigating the previous failure.

## Hidden smoke-window rendering

### macOS Intel packaged smoke deadline: d3c7157

[Release verification 41939715475](https://github.com/Atentor/WebRad/actions/runs/41939715475)
reached the 240-second global packaged smoke deadline while still progressing.
Menu and API Client designer evidence passed; the compiled API Client browser
and later workflow checks were not completed. Multiple Preview typechecks took
several seconds each. The original log does not identify which typecheck work
dominates or establish that it alone caused the timeout. Compiler progress now
separates program construction, TypeScript diagnostics and component-reference
analysis to support a targeted follow-up. Preserve all smoke evidence and the
existing deadline. This diagnostic change has not been validated or shown to
resolve the hosted timeout.

### Project resources native selection: 2026-11-03

Both resources runners require focused native Monaco input and observed Select
All before replacing Model/Unit text, followed by exact saved-file comparisons.
Inline rename must observe native selection and the requested draft before Apply,
reject an occupied name and retain the renamed page ID. Keep all existing import,
F9, keyboard/search, duplication, deletion and persistence evidence and deadlines.

Hidden/offscreen Resources windows use the same Chromium focus emulation as the
Packages/Menu workflows, restored in `finally`. DOM `activeElement` alone does
not establish an active page focus controller. Diagnostics retain actual page
focus, selection length/cursor, rename draft/error and resource-row identities.
The original packaged failure retained the inserted Unit followed by `export {};`;
it proves a content mismatch rather than an absent disk write. The original
development failure timed out on the renamed row. A focused diagnostic run then
recorded `document.hasFocus() === false` despite an active Monaco input. The
corrected development and rebuilt packaged resources workflows passed locally on
Windows, including exact source, F9 and Explorer persistence. This focused
evidence does not replace final-SHA hosted platform verification.

### RestGO development connection readiness: 7e5d5fa (2026-11-02)

[Release verification 41453459804](https://github.com/Atentor/WebRad/actions/runs/41453459804)
passed Linux and both macOS architectures, including Intel's Charts captures.
Validate/security also passed. Only packaged Windows failed: API Client timed
out waiting for an enabled development-login fieldset after the Menu workflow.
The old API-dialog-only diagnostics did not capture the RestGO form state, so
they cannot prove whether it was missing, busy, disabled or already signed in.

Check effective `:disabled` state before interacting with form controls. A
disabled ancestor fieldset also disables controls whose own `.disabled` remains
false, and native `.click()` then does nothing; see the
[HTML disabled-control definition](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#concept-fe-disabled)
and [click algorithm](https://html.spec.whatwg.org/multipage/interaction.html#dom-click).
Confirm the integration checkbox after activation and the edited URL before
Apply. A disabled Apply button alone does not establish completion: require
`aria-busy="false"`, configuration matching the project, and the expected enabled
flag/URL in the model-backed sidebar projection before using development login.

Both Electron runners require `renderer RestGO development connection passed:`
alongside the existing login/refresh/override/isolation/logout evidence. Preserve
the ten-second per-step limits and original authentication assertions. Timeout
evidence includes the actual workspace, configuration and development-login
presence/busy/disabled states without collecting password or token input values.
No local validation was requested; confirmation on a corrected hosted commit is
still required.

### Charts screenshot readback: v0.0.22 (2026-11-02)

[Tagged release 41443336802](https://github.com/Atentor/WebRad/actions/runs/41443336802)
at `e5c54af` passed Windows, Linux and macOS ARM64. Intel passed code checks,
portable tests and packaging, then Charts failed with `UnknownVizError`.
[Electron 45's capture implementation](https://github.com/electron/electron/blob/v45.0.0/shell/browser/api/electron_api_web_contents.cc)
maps this error to failed Viz surface readback; it does not establish a Charts
model/geometry defect or identify the exclusive native cause.

Data Grid/Charts now share Native Build's presented-frame capture in
`apps/ide/main/smoke-capture.ts`. Observe a temporary pixel in an actual frame,
remove it, and save the following marker-free bitmap from offscreen `paint`
(or a frame subscription for an ordinary window). Do not substitute DOM readiness
or an old queued frame, retry failed capture, skip screenshots, or relax geometry,
focus, scrolling, image validity or smoke deadlines. Both runners additionally
require `renderer Charts presented screenshots passed:` and preserve
`webrad-*.png` evidence from the appropriate process working directory on failure.
Native Intel confirmation remains pending; no local validation was requested.

Keep offscreen rendering for hidden development/packaged smoke windows.
Stopping bitmap delivery alone did not fix Intel run `40592211180`; that
mitigation has been removed. Compile through the owned utility process, keeping
the normal offscreen compositor, real presented screenshots, frame/cursor,
native input and geometry assertions. Do not lower frame rate or change deadlines.
Ordinary verification must run without a V8 CPU profiler; opt in separately with
`WEBRAD_SMOKE_CPU_PROFILE=1` when collecting a Menu CPU profile.
`backgroundThrottling: false` alone does not guarantee normal animation frames.
Commit `8080ca5` reproduced about one second per frame despite native input taking
only tens of milliseconds. Preserve real native input, rendered cursor/character
geometry, exact code restoration, captures, and renderer health checks. Cursor
evidence separates total/input/frame time and maximum frame wait.

Historical Windows evidence from 2026-10-22: complete development smoke took
about 35 seconds within the unchanged 120-second budget; 24 cursor samples fell
from about 32 to 2.6 seconds with 1.5 px tolerance and an 18 ms maximum frame wait.
Validate passed 1,673 tests with 38 optional skips; packaged/updater smokes passed.
This does not certify a later commit or Linux/macOS.

## Before creating a tag

Page navigation changes must retain `renderer Page parameters Inspector and F9
passed:` in both development and packaged smoke runners. The existing Page
Inspector workflow configures a required numeric input with a default, checks
that all six row controls fit without horizontal scrolling, exercises
Save/Cancel and Undo/Redo, checks persisted declarations and compiled URL input,
and checks same-page context updates and rejection of an invalid required value.
It restores the original declaration. The 2026-11-02 local validation passed this
flow in development and packaged Windows runners; later edits still require new
execution evidence and final-SHA hosted verification.

The Menu workflow must retain native shared-definition evidence as well as legacy
reusable interactions. Both development and packaged runners require
`renderer native Menu persistence passed:` and
`renderer native shared Menu Interaction passed:`. These cover the real palette
drag, definition-owned configuration and TypeScript, typed handlers, compiled
internal-before-page dispatch/cancellation, and isolated state in two placements.
The 2026-11-02 local development and packaged Windows runs passed these workflows.
Updating definitions afterward still requires new execution evidence.

The compiled reusable Menu interaction must also show and clear the Settings
badge when its typed item-click handler assigns to `findItem('settings').badge`
after checking that the item exists. The same handler hides and restores the
Workspace group, updates the Settings caption and changes the appearance's
item gap. With the group hidden and the gap set to zero, the Settings row
must touch the Home row. Check the visibility and caption in the other
placement while the edits are active.

1. With authorization, push the commit to main or `codex/verify-release-*`, or
   open a PR. Release verification performs all six builds, smokes, installers,
   and assembly without publishing. Manual dispatch can verify an existing branch.
2. Wait for all six builds and assemble, with publish skipped. Check validate
   and security too, recording the exact SHA and run links.
3. The verification authorizing a tag must be an eligible branch push/manual run
   on the **same SHA**. A PR's temporary merge commit does not certify the final
   commit. Merge, rebase, or edits require verification of the resulting SHA.
4. Only with publication authorization, create and explicitly push a new stable
   lowercase `vMAJOR.MINOR.PATCH` tag at the approved commit. Never move a tag.
   Rerunning an old tag rebuilds old code.

Preflight checks main ancestry, exact-SHA nonpublishing release verification,
and the latest eligible successful validate/security runs. Scheduled main security
scans count. Pending/cancelled/failed latest runs block, even with older success.
Tag/PR runs do not replace branch/manual gates. Publication repeats all three
checks. Nonpublishing verification stays independent. Keep this protection intact.

Retain these known readiness constraints:

- After synchronous main-process compilation, smoke polling must reread current
  renderer state before deciding the deadline expired. A stale pre-build false
  sample does not prove absent Preview. Before one F9, await Saved, enabled Run,
  and no dialog; record compiler, Preview, Save, and dialog state on timeout.
- Native prerequisite probes set `RUSTUP_AUTO_INSTALL=0`, preserve the real isolated
  Rustup regression and command/duration logs, and never download during inspection.
  Keep the shared 10-second budget and 5-second process cap, descendant cancellation,
  and distinct timed-out/skipped diagnostics. Missing-tool fixtures also isolate
  Visual Studio/Windows SDK paths from installed runner tools.
- Monaco restore must paint after `restoreViewState`, including font-deferred
  restore. Assert rendered first line/cursor immediately and after frames; the
  regression must not supply the missing paint itself. React remount readiness
  waits for real geometry within the same 15 seconds, rather than logical state
  or two arbitrary frames. Retain `renderer Monaco workspace restored view:`.
- Long-line insert/remove history must preserve scroll height across Design/Code.
  Cached horizontal width must not change vertical geometry. Retain three-width
  Chromium coverage for cursor, first line, and scrolling.

Related historical incidents: `39987745678` (`be52986`, macOS Intel first title F9),
`39947116378`/`39947116404` (`cf26fa9`, Windows prerequisite stall), and
`39923680356` (`v0.0.12`, restored logical cursor with unpainted viewport).
These identify past observations rather than current verification.

## Investigating failures

### Date cleanup and native inspection overlap: fc40e87 (2026-11-03)

[Release 41733888779](https://github.com/Atentor/WebRad/actions/runs/41733888779)
passed Windows and both macOS targets; Linux failed Date cleanup after popup
alignment. Both quality validate commands and security passed, but Ubuntu
development hit a null tree row and Windows development exhausted its 120-second
budget after Menu. Assembly was skipped. See the
[review](ci-review-2026-11-03-fc40e87.md) and `artifacts/ci-fc40e87/`.

Date Undo dispatches through the surviving root, stops at component removal and
compares the complete saved page with its original. Both runners
require `renderer Date Inspector and F9 passed: complete original page restored;`.
Keep native typing, popup geometry, event and invalid-date assertions intact.
Native inspections must await cancelled process-tree completion before launching
the latest request, and equivalent settings must not trigger new probes. Preserve
explicit Check again, cancellation, authorization and tool deadlines. These local
changes have not been executed; Windows timing improvement remains unverified.

### Native Monaco smoke attribute ownership: 70dbbec (2026-11-03)

[Release 41613804410](https://github.com/Atentor/WebRad/actions/runs/41613804410)
and [validate 41613804463](https://github.com/Atentor/WebRad/actions/runs/41613804463)
show healthy TypeScript syntax, but the new language assertion reads null.
Monaco's caller container owns `data-mode-id`; its child `.monaco-editor` View
owns `data-uri`. Sample the primary Code workspace, get the former from the
view's nearest owning ancestor and the latter from the view itself. Keep all
language, token/color, keyword, inlay-hint and deadline requirements. Do not
remove the assertion or supply synthetic attributes to accommodate this error.

See the [review](ci-review-2026-11-03-70dbbec.md) and retained
`artifacts/ci-70dbbec/`. These workflows stop before Login; a corrected final
SHA must execute the remaining supported workflows before release readiness.

### Login mobile typography and Monaco startup: fbd7d0e (2026-11-03)

All six native jobs passed code checks, formatting, portable tests and packaging
in [release 41569409213](https://github.com/Atentor/WebRad/actions/runs/41569409213)
and [validate 41569409180](https://github.com/Atentor/WebRad/actions/runs/41569409180).
Five Electron workflows failed Login's 16 px mobile font minimum: the explicit
14 px Default Edit utility overrode the earlier component-layer rule. Structured
WebEdit font-size candidates now honor Login's responsive CSS floor while
retaining larger authored sizes and desktop/theme/state typography. Keep the
real 16 px/44 px assertions, exact geometry and updated Login evidence in both
runners; embedded runtime sources must include this projection.

Linux packaged stopped earlier at neutral Monaco syntax tokens. Project effects
can run before the React loader's setup; the normal App open path also
preconfigures Monaco, so this does not establish the original failure's cause.
Enforce setup at model-creation boundaries and keep a single eager grammar
registration with lazy semantic services. Retain native TypeScript language,
syntax token/color assertions and the 20-second deadline. Timeout evidence now
includes language, resource, visibility, focus and editor geometry. The original
artifact lacks internal tokenizer state, so the exclusive native cause remains
unproven and corrected hosted execution remains required.

All six archives and decoded logs are retained in `artifacts/ci-fbd7d0e/`; see
the [detailed review](ci-review-2026-11-03-fbd7d0e.md). No local validation was
requested or run. Packaging the original SHA does not certify later smokes,
updates, distributables or assembly; the final corrected SHA still needs the
full hosted gate.

### Local release-candidate validation: 2026-11-02

The final Windows working tree passed complete validate (1,812 tests, Chrome
enabled, zero skips), packaging and eleven Electron smoke flows, including
development/packaged standard, updater, Packages, debugger, project resources,
Web/PWA deploy, Native Build UI/export, viewport and ReportBuilder. Production
dependency audit reported zero vulnerabilities. Evidence and original failures:
`artifacts/release-readiness-2026-11-02/REPORT.md`.

Package boundaries and declaration snapshots must handle canonical paths for
projects opened through junctions while rejecting dependency links outside the
project. Label visuals are separate from selection overlays; Page roots use
their real tree row. The Login visual workflow seeds/restores missing default
styles only in its isolated legacy fixture, uses anonymous memory-only startup
separately from authentication fixtures, inspects visible fields and awaits real
CSS size transitions before mobile measurements. Keep the original geometry,
deadlines, uncaught-error failures and platform gates.

These uncommitted Windows results do not certify a final SHA, Linux/macOS,
installed updates or native Tauri execution. No tag, version change, installer or
publication accompanied this validation.

### Tagged Menu compilation timeout: 74fb1ed (2026-10-30)

[Tagged release 41047683011](https://github.com/Atentor/WebRad/actions/runs/41047683011)
passed Windows, Linux and macOS ARM; Intel failed its packaged Menu Interaction
F9 wait. Compilation/publication took 11,007 ms against the 10-second wait:
typecheck 5,509 ms, native bundle build 1,559 ms and the observed bundle-output
interval 3,260 ms. The later failure evidence already showed the published URL.
The same SHA's [branch verification](https://github.com/Atentor/WebRad/actions/runs/41044475333)
passed all platforms, with this Intel F9 taking 3,751 ms. Validate/security passed.
Those successes do not replace the failed tagged execution or prove the exclusive
cause of the longer native interval.

Root-list changes must not discard otherwise compatible parsed TypeScript files.
Let createProgram reconcile added/removed documents; reuse only exact-content
SourceFiles with matching parse settings and compiler environment. Recompute
strict diagnostics and module resolutions, release the previous host capture and
retain only the latest Program. Preserve the Menu wait, real compiled interactions,
evidence markers and platform gates. Timeout diagnostics distinguish the last
poll's start/end/result from evidence collected later. Local validation was not
requested; native confirmation of this correction remains pending.

### Windows loopback navigation: 068dfe8 (2026-10-30)

[Validate 41037777128](https://github.com/Atentor/WebRad/actions/runs/41037777128)
passed Linux, but Windows packaged smoke failed opening its first Page-title
Preview with -176 ERR_NO_BUFFER_SPACE after successful compilation (1,733 ms).
The subsequent empty title and absent later markers are consequences of this
navigation failure, not evidence that each later workflow independently failed.

Windows startup disables TcpPortRandomizationWin while preserving other feature
flags. This uses the Windows default port allocator in ordinary IDE and smoke
sessions, matching the mitigation described in
[Chromium issue 572515601](https://issuetracker.google.com/issues/572515601).
This is an upstream-informed mitigation, not confirmed exact-SHA evidence or an
exclusive root-cause finding without a NetLog. Revisit it after the upstream
Windows socket fix. Load-failure diagnostics retain the URL and frame identity;
keep actual navigation, title, mounted-page and routing assertions, unchanged
deadlines, isolation and the full platform verification gate.

Inline HTML smoke inspection must keep the empty iframe sandbox. Electron rejects
`WebFrameMain.executeJavaScript` in that document. Use the smoke-owned DevTools
DOM/CSS protocol to read the document, resolving its target from the parent
iframe DOM node and cleaning up sessions. Avoid execution-context-dependent DOM
inspection. Preserve authored-content, computed-style, geometry, screenshot and
opaque-origin assertions; never grant scripts or same-origin access for a smoke.

Read the first failed step, original functional error, and retained project/logs.
Missing later evidence usually means those interactions never ran. Distinguish
functional defects, stale selectors, async races, native window limits, missing
tools, and external network failures. Correct the observed cause without hiding
it through retries, workers, looser tolerances, or longer deadlines. Add meaningful
regression coverage when requested; update existing expectations when necessary.
After correction, verify the final commit on all required platforms. Local Windows
results do not prove Linux/macOS, publication, installed updates, or native WebViews.

### Slow-success evidence: 9b11a9a (2026-10-27)

All four platform builds passed [release 40587121234](https://github.com/Atentor/WebRad/actions/runs/40587121234),
including Intel's Menu/reusable F9 and update smoke; quality/security passed.
A reusable bundle still consumed 4,339 ms, with substantial main CPU/heap change.
The diagnostic change is not a proven permanent correction. Preserve successful
macOS measurements and their packaged main source map before temporary cleanup.
Upload `compiler-diagnostics-*` separately from assembly's release artifacts;
retain existing failure artifacts and all functional requirements.

### Native report collection follow-up: 7067bd3 (2026-10-27)

[Release 40545084526](https://github.com/Atentor/WebRad/actions/runs/40545084526)
passed three platforms; Intel again stopped during Menu F9. Quality/security
passed. The process snapshot showed runnable Electron (63.9% CPU, about 1.5 GiB
RSS) and sleeping esbuild (0% CPU, about 51 MiB RSS), but sample subprocesses
expired before writing their reports. Retain `-mayDie` and the bounded report
finalization allowance; neither changes the one-second sampling duration or any
smoke/build deadline. Intel's automated Menu workflow also writes a local V8 CPU
profile in finally. Preserve it with `native-diagnostics/`, including on failure;
profile errors must not replace the original exception or expose a debug port.

### Failed native workaround and independent stack sampling: 47ccce0 (2026-10-27)

[Release 40538022322](https://github.com/Atentor/WebRad/actions/runs/40538022322)
again failed only on Intel, despite the single-P workaround. Quality/security and
the other three platform builds passed. This time the initial Menu F9 stopped
before reusable Interaction. Earlier native-build brackets also included
6,623 ms of main-process CPU and a large JS heap collection. Do not treat the
previous Go hypothesis as a confirmed root cause; the ineffective restriction
has been removed.

On macOS the parent runner captures native stacks after a bundle phase remains
active for three seconds. Only the owned Electron/native child tree is inspected;
process arguments and unrelated processes are excluded. Keep `native-diagnostics/`
with the original log and retained project. Each `ps`/`sample` subprocess has its
own bounded timeout, and capture errors preserve the original functional result.
An already-started capture completes before artifact preservation. Build/smoke
deadlines and required behavioral evidence remain unchanged. No local validation
was requested or run; a native diagnostic execution is needed before claiming
that this recurring stall is repaired.

### Native scheduler/GC workaround: 41b6f2a (2026-10-27)

[Release verification 40532063982](https://github.com/Atentor/WebRad/actions/runs/40532063982)
again passed Windows, Linux, and macOS ARM64; quality and security passed.
Intel job `122287405778` stalled at reusable Menu F9 with the power assertion
active. Typecheck took 2,447 ms and runtime preparation 55 ms; native bundling
remained pending for at least 11,102 ms. Saved/disabled Run and the still-building
Preview rule out an unsubmitted F9; the artifact has no native stack identifying
the exclusive cause.

The official esbuild 0.28.2 Darwin x64 executable embeds Go 1.26.5. Its blocking
pipe service is compatible with the known [Go 1.26 scheduler/GC regression](https://github.com/golang/go/issues/81759).
The compiler temporarily sets `GOMAXPROCS=1` around the synchronous API call
that spawns this service, restoring the host environment before awaiting. Keep
this limited to Darwin x64, preserve the pinned dependency and security fixes,
and do not change test workers, deadlines, strict diagnostics, or required smoke
evidence. This is an upstream-informed workaround, not a substitute for native
confirmation. Remove it after an official fixed esbuild toolchain passes on the
final Intel commit. No local validation was requested or run for this change.

### Hidden macOS native work and bundle attribution: e1c5294 (2026-10-27)

[Validate 40526361466](https://github.com/Atentor/WebRad/actions/runs/40526361466)
and [security 40526361348](https://github.com/Atentor/WebRad/actions/runs/40526361348)
passed. [Release verification 40526361351](https://github.com/Atentor/WebRad/actions/runs/40526361351)
passed Windows x64, Linux x64, and macOS ARM64. macOS Intel passed its code/tests,
packaging, Menu focus and horizontal flyouts, then stalled during reusable F9:
typecheck 3,538 ms, module loading 1 ms, selection 37 ms, followed by at least
22,535 ms in `bundle-build` with Preview still building. The log does not isolate
the native service, OS scheduling, or main-thread work/GC as the exclusive cause.

Keep a scoped `prevent-app-suspension` assertion for automated hidden macOS smoke
work, releasing it on success, functional failure, startup failure, and quit.
Keep normal IDE power behavior and renderer offscreen settings. macOS considers
background apps without power assertions eligible for App Nap, which reduces
CPU priority and timer/I/O activity; see [Apple's App Nap guidance](https://developer.apple.com/library/archive/documentation/Performance/Conceptual/power_efficiency_guidelines_osx/AppNap.html)
and the [Chromium macOS power assertion implementation](https://raw.githubusercontent.com/chromium/chromium/main/services/device/wake_lock/power_save_blocker/power_save_blocker_mac.cc).
This is prevention of a known mechanism, not proof that App Nap caused this run.

Prepare adapter selection before native bundle callbacks. Phase diagnostics
include main-process CPU, heap, and RSS only when logging is enabled; Menu timeout
evidence also includes Save, Run-disabled, and the iframe URL. Preserve all real
interactions, focus/geometry assertions, deadlines, and final-commit platform gates.
No local validation was requested or executed; hosted Intel confirmation remains
pending for these source changes.

### Preview focus transfer and Explorer identity: 0de22b8 (2026-10-27)

Runs [40521416402](https://github.com/Atentor/WebRad/actions/runs/40521416402)
(validate) and [40521416036](https://github.com/Atentor/WebRad/actions/runs/40521416036)
(release) passed code checks, portable tests, formatting, and packaging. Security
passed. Both development smokes then recorded `documentFocused: true` and
`inputActive: true`, but `inputFocused: false` and `inputFocusVisible: false` in
the separate Preview renderer. All four packaged smokes passed those assertions,
horizontal flyouts, and reusable Interaction, then failed selecting `index` during
cleanup; the actual Explorer contained the selected entry page.

For a cross-process Preview, activate the child focus emulation before transferring
focus into the iframe. First focus the real Stop control to leave any existing
child focus, then activate the child session, focus the iframe, and observe the
browser's focused frame. Repeat before mobile checks. Preserve the 10-second
readiness budget, hidden/offscreen window, all real focus pseudo-classes, outline
and geometry assertions, native input, cleanup, and required evidence. The relevant
[Chromium focus controller](https://raw.githubusercontent.com/chromium/chromium/main/third_party/blink/renderer/core/page/focus_controller.cc)
updates emulated page focus separately from the local frame selection; a fresh
frame transfer synchronizes both states.

Select Explorer resources through their model IDs (`data-project-resource-id`),
or their direct `.wr-explorer-name` when discovering a newly created document.
Do not infer resource names from arbitrary descendant spans or aggregate row
text: icons and entry badges also contribute descendants/text. Keep the helper
shared by Menu cleanup, page-title navigation, resource operations, and return
from Styles; await mounted rows and assert the selected resource.

These are local source corrections. No local validation was requested or run;
final-commit hosted confirmation on all required platforms remains pending.

### Preview child focus, Explorer navigation, and compilation: 1525042 (2026-10-27)

Runs [40494300442](https://github.com/Atentor/WebRad/actions/runs/40494300442)
(validate) and [40494300430](https://github.com/Atentor/WebRad/actions/runs/40494300430)
(release) passed code checks, portable tests, and packaging; security passed.
Windows, Linux, and macOS ARM packaged smokes confirmed desktop/mobile Menu focus
and the corrected invisible-outline assertion. Their next timeout waited for
`MenuInteractionSmoke` in an unmounted Project Explorer. Design selects Builder;
open the actual Project Explorer control before querying rows, selecting project
documents, dragging reusable definitions, or cleanup. Return to Builder for
component-tree selection. Preserve dialog dismissal/selection assertions and
record Explorer rows and dialog fields on timeout.

Development still recorded an unfocused Preview. When it owns another renderer
process, activate its exact iframe debugger target through an owned flattened
session as well as the IDE target. Chromium focus emulation is page-local. Keep
real document/input focus, pseudo-classes, native input, isolation, geometry,
deadlines, and required evidence; reset/detach surviving child sessions in cleanup.

macOS Intel stopped before Menu: first title F9 spent 10,949 ms in typecheck and
remained in bundle for 15,086 ms before failure, with Saved, disabled Run, and
Preview still building. Preserve the 20-second assertion budget. Browser compilation
must not implicitly discover unrelated ancestor `@types` packages. Reuse only
exact-content runtime metadata/adapter transforms, recalculate strict diagnostics,
and retain bundle-load/selection/build/output stage logs to distinguish the slow
subphase. These are source corrections; timing improvement and complete smoke
success require new hosted evidence. No local validation was requested or run.

### Menu focus lifecycle and outline measurement: ba9be66 (2026-10-27)

Runs [40490523051](https://github.com/Atentor/WebRad/actions/runs/40490523051)
(validate) and [40490523032](https://github.com/Atentor/WebRad/actions/runs/40490523032)
(release) passed code checks, portable tests, and packaging before all six Electron
smokes failed at the first compiled Menu search assertion. Security passed.
Development logs show `documentFocused: false` and an active input that does not
match `:focus` or `:focus-visible`; focusing webContents/the iframe alone did not
activate the hidden document. Packaged logs show real focus, the correct outer
2 px ring/offset, and unchanged geometry, but an inner computed width of `3px`
with `outline-style: none` and no shadow. That width draws no inner outline.

The Menu workflow enables `Emulation.setFocusEmulationEnabled` through its owned
debugger session and resets it in cleanup alongside viewport overrides. Keep the
window hidden/offscreen, real input and pseudo-class checks, desktop/mobile
interactions, and existing deadlines. Require no visible inner outline using
its style rather than requiring a zero raw width; retain the raw measurements
in failure evidence. Preserve offset/shadow checks, the 0.5 px geometry tolerance,
blur cleanup, and both runners' required focused-iframe evidence. No runtime CSS
change is needed. Local validation was not requested. The 1525042 follow-up above
records which hosted assertions passed and the remaining failures.

### Menu search focus diagnostics: d62b462 (2026-10-27)

Runs `40480883364` (validate) and `40480883287` (release) passed the previous
Designer/formatting fixes: 1,725 tests and 41 optional skips per hosted suite,
complete Windows/Linux quality checks, and four-platform packaging. Both development
smokes failed Menu search focus. Packaged smokes stopped in the same desktop phase
without preserving the original exception; their exclusive failed predicate is
unproven.

Focus webContents in the newly compiled iframe before checking `:focus-visible`
and `:focus-within`, as in Icons smoke. A stored activeElement is insufficient.
Record document/pseudoclass focus, inner/outer outlines, viewport, and before/after
rectangles. Preserve the 2 px outer ring, zero inner outline, 0.5 px tolerance,
and blur cleanup. Both runners require
`renderer Menu search focus passed: focused native Preview,`.
Serialize error message/stack inside the frame before crossing Electron, including
non-Error thrown values. Hosted confirmation of the local correction remains
pending; do not change CSS merely to accommodate an unfocused smoke.

### Theme and Styles fixtures: 07398e9 (2026-10-25)

Menu preview resets by keyed theme identity, without synchronous setState in an
effect. New defaults require semantic theme references while old saved styles stay
intact. Legacy HelloWebRad lacks some field styles: create temporary Edit/Text
Area/Combo Box/List Box samples through real UI when needed and remove afterward.
Select Roboto explicitly for the typography sample; unconfigured button fonts
also inherit Roboto. Bind the default Popup style before testing an open Popup's
live theme changes, preserving identity, state, and geometry assertions.

Theme initialization precedes the Preview bundle. Source-map tests locate scripts
by sourceURL and compare their complete contents. Removed-component CSS checks
match class selectors separately from global variables such as
`--wr-data-grid-header-background-color`.

### Compiler memory, scrolling, and atomic Save: f41d4fc

Run `40195347739` exhausted both macOS workers' 2 GB heaps in compiler tests.
CompilerHost retained the previous Program and chained every compilation. Clear
that reference in finally after createProgram and release incompatible graphs,
retaining strict checks and syntax-tree reuse. Do not increase heaps/workers/timeouts.

Run `40195347759` sampled Linux Panel geometry before scroll extent/layout settled
(`scroll: 0`, `delta: -62`). Prepare overflow, await load/fonts/layout, establish
baseline, and issue one native scroll. Preserve exact 120 px assertions and the
shared 15-second budget; restore content/position in finally. Windows EPERM on
atomic index.ts replacement requires bounded sharing-error backoff, preserving
old files, rollback, and persistent/unrelated error propagation.

### Slow Preview compilation: 2b2897e

In `40121913310`, macOS Intel recorded Saved, disabled Run, and Build started at
the first title F9 timeout: compilation was still active. This differs from stale
polling after completion. Preserve 20 seconds and inspect `[COMPILER] Preview`
stage durations: save, validation, selection, styles, generation, typecheck, bundle,
assets, output, publication. Reuse only unchanged syntax trees from a compatible
Program and recalculate strict diagnostics. The original log did not identify the
slow stage; optimization requires runner evidence before claiming measured gains.

### Responsive geometry and Monaco setup: 3c3d1b1 / 8d95388

Runs `40119219411`/`40119219511` showed that Default uses available canvas width
and can be mobile. Calculate responsive state from actual simulated width; also
check Tablet 768 px and Mobile 390 px, restoring Default. Preserve visual/hitbox
geometry and 48 px mobile height.

Run `40120762152` then showed compiled iframe width is independent of the Designer
preset. Use 1920×1080 IDE metrics for desktop and 390×844 for mobile; inspect actual
iframe width/state, require `renderer Menu compiled viewports passed:`, and restore
metrics in finally. Finding a frame does not establish readiness.

Linux development run `40120762132` rendered only neutral mtk1 tokens. Register the
official TypeScript/Monarch grammar before creating models; only semantic services
load asynchronously. Retain token-class/color/keyword checks. Its macOS Intel
Icons timeout lacked compiler diagnostics; use fresh renderer polling and record
state without claiming a proven exclusive cause from that log.

Security run `40119219393` flagged an Aurora Project Model UUID in four apiClientId
bindings. `.gitleaks.toml` extends all default rules and allows only that exact
UUID/property/path combination, including history. Keep full scans, redaction,
and detailed diagnostics; do not exclude directories, commits, or real secrets.

### Prerequisite budget: b6e1ba4

Run `39963098127` timed out Windows smoke's 15-second readiness while a rustc
version query could consume 20 seconds. Keep the shared inspection budget instead
of changing smoke deadlines or marking timed-out tools available. The real
unresponsive-process regression failed originally after 20.1 seconds and passed
in about 5 seconds after correction. Historical Windows validation passed 1,697
tests with 39 optional skips and development/packaged/updater smokes; hosted
confirmation still required the corrected commit.

### Monaco autocomplete during the v0.0.51 tag validation

The Windows development smoke rendered and highlighted the HelloWebRad source
before timing out on Ctrl+Space. The saved fixture and log establish that the
source loaded. The timeout lacked post-shortcut focus, cursor and suggestion
state. The Windows packaged smoke passed, and the release was published.
[Failed Windows validation](https://github.com/Atentor/WebRad/actions/runs/48812136133/job/150078041341)
[Successful release](https://github.com/Atentor/WebRad/actions/runs/48812136411)

Both standard runners now enable Chromium page focus emulation before native
Monaco input and restore it afterward. Check document and editor input focus,
then observe the cursor before sending Ctrl+Space once. Keep the visible
`LBLNome`, `EDTNome`, and `BTNMostrar` checks and the ten-second budget. On
failure, preserve the last focus, cursor, and visible suggestion state. Hosted
verification of the change is pending.

### Packaged smoke deadline during v0.0.52 verification

The macOS Intel packaged smoke reached its 240-second process deadline while
the RestGO integration workflow was still reporting successful interactions.
The tag preflight also rejected the commit because it lacked successful
nonpublishing verification. The Monaco autocomplete check passed.
The macOS ARM64 portable-test job never received a hosted runner and must run
on the corrected commit as part of the matrix.
[macOS Intel smoke](https://github.com/Atentor/WebRad/actions/runs/48818041383/job/150099158737)
[Tag preflight](https://github.com/Atentor/WebRad/actions/runs/48818042577/job/150098998814)

Run the packaged IDE and integrations in separate processes, as in development.
Require each process to pass its renderer health and evidence checks. Each gets
an isolated project and profile and retains the 240-second process deadline.

## Earlier regression lessons

- `v0.0.7`: smokes still expected removed Zoom/Arrange controls. Require one active
  document tab, absence of those controls, and default Designer scale while
  retaining navigation, selection, responsiveness, Monaco, and F9.
- `39356337911` (`v0.0.9` attempt): Monaco DOM existence did not prove native input
  readiness. Await the expected handler, focused input, and body cursor before
  typing. macOS runner-deadline fixtures must signal readiness through IPC after
  logging/installing signal handlers; preserve the production 240-second deadline.
- `39404320016`/`39404320095` (`b628fcb`): readiness must accept both textarea.inputarea
  and native-edit-context. Real Monaco Chromium coverage checks both input modes,
  native insertion, and handler AST, alongside mocked fixture expectations.
- Windows esbuild EBUSY: load esbuild before mocking cwd, reuse one service per
  suite, and prove the temporary directory removable while it is active. stop()
  alone does not await native resource release. Historical follow-up passed 1,554
  tests and development smoke locally; it did not certify other platforms/releases.

Detailed historical findings and failed local verification are retained in the
[2026-10-26 release review](release-review-2026-10-26.md). Older delivery chronology
remains in Git history; none of these records certifies the current checkout.
