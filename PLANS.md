# WebRAD delivery plan

## Dependabot schedule

- Check for npm and GitHub Actions version updates on the first day of each month.

## Native color picker in the isolated component smoke

- Reproduced the premature popup closure in the Windows x64 package. Activate the owner window and wait for document focus before clicking the swatch. The complete packaged workflow passed locally with the native 50% opacity and undo checks.

## CRUD Toolbar mapping smoke

- Confirm both mapping drafts with Ctrl+Enter and wait for the JSON editor to format each value before switching data sources.

## Packaged component inspector workflows

- Open the original index source in Monaco before generating OnCalcCell so native Undo can restore the initial model in the isolated process.

- Run the Data Grid through Login inspector workflows on their own HelloWebRad copy. The Intel macOS job reached the standard process deadline after the icon and Inspector opacity checks. Require the component evidence in the packaged components log.

## Preview dimension editing

- Keep the selected dimension stable while the native Preview reports new bounds. The Electron smoke awaits Enter before moving to the next dimension.

## Packaged Menu smoke (2027-01-01)

- Run the Menu workflow in a separate packaged application process with its own HelloWebRad fixture and required evidence. The Intel macOS run reached the shared IDE deadline during Menu compilation.

## Windows test battery (2027-01-01)

- Preserved exception causes in extension and package operations and corrected lint and formatting failures.
- Updated IPC fixtures to verify saved source revisions and package preservation. The mock editor now sends the project-relative source path used by the real editor.
- Windows x64 validation passed with 1,801 tests passed and 43 skipped. Development and packaged Electron workflows, the updater, viewport and Report Builder passed. The example native build produced EXE, NSIS and MSI artifacts.

## Extension reliability review (2027-01-01)

- Staged npm operations and checked saved project and dependency revisions
  before activation. Added compatibility checks for bound events and project
  TypeScript, plus one-step reversion of the last eligible extension update.
- Shared installed-file checks across Extensions, Monaco and compilation.
  New snapshots record hashes of the declared files. Older projects stay
  readable, including recovery of extensions with unsupported text patterns.
- Bounded property matching, resolved generated handler name collisions and
  checked component constructors against the actual host parameter types.
- Added exact npm version search, bounded large histories, publisher labels
  and release preflight checks. Authorized owners can repair linked sources
  locally when remote content is damaged.
- Updated the existing development and packaged smoke requirements for local
  replacement and rollback. No tests, builds, live account operations or
  release validation were run for this change.

## Codex in the lower activity bar (2027-01-01)

Moved Codex directly above Project Settings. Extensions follows RestGo in the
upper group. When available, the update indicator appears above Codex.
Updated the existing Codex panel and update smoke interactions to check this
order. Validation was not requested or run.

## GitHub ownership for component extensions

- Added GitHub App device sign-in, the publisher account, **My Extensions**
  and **Publish Extension**. Unlinked authoring remains available offline.
- Bound visual and nonvisual extension sources to a personal repository,
  its owner and the npm package. Added explicit sync, remote conflict checks
  and publisher continuity for installed component versions.
- Added a create-only GitHub Actions workflow and user-approved dispatch for npm
  Trusted Publishing after the initial linked release. Registration, repository
  access, npm ownership and CI configuration remain with the publisher.
  See [the setup guide](docs/extension-authoring.md#connect-a-github-publisher-account).
- Updated existing Electron smoke interactions and required evidence. No tests,
  builds, live sign-in, remote writes or publication were requested or run.

## Extension store and component authoring

- Browse compatible npm releases from the activity bar or **View > Extensions**.
  Keep the publisher allowlist empty until scopes have been reviewed.
- Create and reopen visual and nonvisual component projects through **Tools >
  Create Extension**. Preview them in an isolated browser and export portable
  npm archives. See [Extension authoring](docs/extension-authoring.md).
- Keep the manifest schema and the browser API independent from the IDE version.
  Existing schema-1 manifests without an API version continue to use API 1.
  Keep old contracts available as new API versions are introduced.
- Preserve component metadata and exact versions when dependencies are absent.
  Offer restoration on open, including embedded archives from local installs.
  Preserve typed component instances across Designer, Monaco and browser builds.
- Reserve separate extension kinds for future IDE integrations. Custom Designer
  views and third-party IDE commands remain outside the component contract.
- Updated the existing Electron smoke steps and evidence requirements.
  No tests, builds or release validation were requested or run.

## WebRAD 1.0 release notes and version suggestions

- Prepare the first stable release announcement for `v1.0.0`.
- Provide local version suggestions and a Markdown preview from Git history.
- Generate GitHub draft notes from the exact verified tag and its previous
  published stable ancestor. Resume existing drafts with their notes intact.
- Embed the same Markdown in official installers. Show the Release Notes tab once
  per installed version and reopen it through Help. Use the fixed Workspace label
  beside Release Notes. Standard Electron smokes now
  require startup, profile acknowledgement, and workspace navigation evidence.
- The publication workflow still requires the exact-SHA checks and complete
  installer integrity checks. No release validation was requested.

## Responsiveness on larger projects

- Scope source dirty tracking to one document, reuse unchanged Monaco models and
  cache package import scans by current source content.
- Resolve diagnostic source URIs only when the user opens a diagnostic. A stale
  reference to the former URI map prevented the workbench from mounting.
- Generate editor declarations when opening Code, preserve unchanged stylesheet
  inputs and avoid component layout work for Designer overlay gestures.
- Skip byte-identical project writes. Reuse the saved snapshot for the workbench's
  Preview and Debug builds.
- Validation was not requested. Typing latency, Designer frame times, Preview
  startup and memory on entry-level hardware remain unmeasured.

## Windows and macOS ARM64 Electron smoke failures

Windows validation run 53154858706 timed out at Open Project before React
mounted the workbench. Both Electron runners require the mounted workbench
before actions start. Development uses that evidence to enter its functional
phase, and Vite reuses its dependency cache across launches.

The macOS ARM64 packaged smoke in release run 53154858670 measured a 99 px
RestGO SQL editor at 900 × 684. The editor now reserves 112 px and the method
panel can scroll above the fixed save footer. The smoke exercises the short
viewport and retains SQL highlighting and draft checks. Validation was not
requested.

## Date calendar smoke on short Previews

The macOS ARM64 packaged smoke in release run 53151098600 opened a 366 px
calendar with only 307 px available below the Date field after the gap. The
shared Electron fixture now sets both Inspector coordinates, checks the saved
position and records vertical bounds. The smoke still requires the full calendar
below the field and restores the original page with Undo. Validation was not
requested.

## Windows validation — 2027-01-01

Project Explorer can open before a project is loaded, with deletion disabled.
Shortcut labels support rendering without a browser window. Dialog tests follow
draft discard prompts, and Chromium fixtures bundle dialog CSS and report fonts.
The Electron checks cover native Enter activation, the empty Explorer and masked
deletion with the shortest complete mask variant.

Local validation passed with Chrome enabled (247 files, 1,844 tests), Windows
x64 packaging, development and packaged IDE and integration sessions, debugger,
Report Builder and native viewport checks. Packaged update, resources, package
management, Native Build and deploy scenarios passed against local fixtures.
Native Build produced unsigned EXE, NSIS and MSI
artifacts for the sample application. Android tooling was unavailable. Linux,
macOS and iOS builds require other hosts.

Report Builder now supports responsive Repeater records, field insertion with
per-field masks, fixed counts, heading creation, section colors, alternating rows
and optional repeating headers. Label and Memo share formatting in the editor,
print preview and generated PDF. Runtime sources and declarations were regenerated.
Electron smoke steps and required evidence were updated. Validation was not requested.

Report Builder consolidates the header and toolbar into a single responsive row.

Report Builder now offers vertical fit beside horizontal fit, with Undo and
preserved Repeater header and footer heights.

Report Builder now uses a compact design workspace, searchable outline, rulers,
container alignment and optional snapping. Label formatting and auto-growing Memo
share the browser PDF layout with paged editor preview. Preview accepts temporary
sample data and exports a draft PDF. Existing version-1 text nodes remain Labels.
Runtime sources and language declarations were regenerated. Validation was not requested.

Report Builder BarCode supports 15 formats with local vector rendering,
transparent backgrounds, dynamic bindings, format-specific controls and offline compiler assets.

Report Builder supports horizontal and vertical Line elements in the inspector,
design canvas and PDF output. Existing lines default to horizontal.

An empty Packages folder now shows only its Explorer row. Install package
remains in the folder context menu. The existing Electron workflow covers
both states. Verification is pending.

Report Builder now uses the workspace below the native title bar. The
header keeps the template actions separate from the toolbar. Band labels
sit outside the sheet and use independent spacing at reduced zoom. The
existing Electron editing flow now checks control clearance, label geometry
and native dismissal. Visual and automated verification is pending.

Floating Menu restores its configured initial selection and submenu state,
clears the search and starts at the top on each opening. Clicks no longer
set the default for the next row. Live item edits remain in effect.
The existing Electron workflow now covers reopening on the same and different
Data Grid rows. Interactive verification is pending.

The Designer canvas now provides an external Close popup button with an Esc
hint. Clicking it or pressing Escape returns focus and selection to the page,
including when a child is selected. The control stays outside the project
layout and the generated application. Both Electron runners require evidence
of mouse and keyboard dismissal. Interactive verification is pending.

The Designer header now offers fixed zoom levels from 50% to 150%.
It displays Page fits when fitting would leave the current scale unchanged.
Stretch pages keep their logical width and responsive layout as the visual
scale changes. Existing Electron evidence and related assertions were
updated. Interactive verification is pending.

## Developer workflow review

Implemented the 19 items from the WebRAD walkthrough. The following groups
use the item numbers from that review.

- **1, 6** — Data Grid offers offline schema sources, staged client creation,
  a return path from RestGO, per-request discovery confirmation, separate
  automatic loading approval and distinct empty, loading and error states.
- **2, 3** — The compiler accepts optional numeric limits. Problems prioritizes
  messages, links registered fields to the Inspector and copies full locations.
- **4, 16, 18** — Component editors protect drafts. Report Builder supports
  keyboard insertion and presents shorter coordinates. Save Project retains
  both shortcuts and the current document has one active view indicator.
- **5, 7, 15** — Welcome offers a tutorial, project actions explain prerequisites,
  filters reset on project changes, tutorial menus navigate the host, and the
  Explorer shortcut restores the previous sidebar.
- **8, 9** — Canvas fitting, width and overflow navigation, insertion targets
  and automatic placement preserve authored geometry.
- **10, 11, 13, 19** — The Inspector filters CRUD settings by source, keeps
  inactive mappings and links results across tabs. Styles distinguishes
  editing from preview. Progress shapes have samples and consistent labels.
- **12, 14, 17** — Preview opens declared pages with parameters, Build Application
  shows the export environment and folder, and Debug shows pause context and
  expandable Watch content.

The embedded runtime sources were regenerated. Existing smoke interactions
and evidence requirements were updated. Runtime, compiler, browser and native
Electron verification of these changes remains pending.

Page parameters now use a responsive table with compact rows on narrow screens
and fixed add and save actions. The remove icon measures 16px.
Electron layout verification is pending.

Edit supports Max Length in the Inspector and through WebEdit.maxLength.
Mask separators do not consume the limit. Validation is pending.

Run 53046986085 stopped in the macOS ARM64 packaged Date smoke. The shared
smoke now keeps Preview focus emulation active from native Space through
selection and reports focus, opening, geometry and overflow separately.
The original failure did not distinguish these cases. Native verification is pending.

The IDE now installs keyboard handlers in a layout effect so the first key
after Preferences closes sees the saved bindings and current modal state.
Windows development smoke in run 53044865352 timed out reopening Preferences
with F7. Keep the single native key press and the existing deadline.

The macOS Data Grid configuration smoke uses Chromium viewport emulation
for its six captures after the ARM64 packaged timeout in run 53044865439.
Failures now report actual theme and viewport dimensions together.

The development dependency refresh pins ESLint 10.17.0 and scopes two
overrides to the current Electron tooling. ASAR 4.3.4 uses glob 15.0.20.
Electron Rebuild 4.2.1 uses node-gyp 13.2.0 because node-gyp 12 expects
the old streaming tar extraction API. Revisit both overrides when the
upstream ranges accept the patched versions. npm reported zero vulnerabilities
after installation.

The title bar targets enabled HTML buttons and resets the active menu when
unavailable. Sidebar scrolling stays inside the scroll hook, and splitter
handlers access refs only during events. Preview sizing helpers live outside
the React module. The Preview smoke helper name distinguishes it from hooks.
Windows validation passed typecheck, lint, formatting and 1,801 portable
tests with 43 skips. Monaco now declares applyMenuSpace, and Asset Picker
supports dialog environments without showModal. The Electron smoke waits
for React startup, measures Explorer icons while the tree is open, and
keeps the native Preview responsive to animation frames and viewport changes.
The Toast workflow returns to Builder before selecting the saved component.
The HTML smoke inspects the isolated Preview through its own WebContents.
Development and packaged IDE and integration workflows passed on Windows x64,
along with the packaged updater, debugger, viewport, Report Builder, resources,
deploy, packages and Native Build checks. The example built as EXE, NSIS and
MSI. Android tooling was unavailable and other desktop and iOS targets require
their native hosts.

The compiler embeds Shaka Player 5.4.0 to match the runtime dependency from
PR #65. Generated source checks and 14 focused tests passed on Windows.
The same TypeScript and ESLint findings were reproduced before PRs #61,
#63, #64 and #65 at commit 81967bc7.

The Designer canvas and its page root use square corners. Child components,
Preview and exported pages retain their own styles. Validation was not requested.

The Project Explorer toolbar keeps Search, Add page, Duplicate and Delete.
The Electron workflow uses individual folder toggles and F2 for inline rename.
Validation was not requested.

Startup reads the font profile and preloads both selected faces before
mounting the IDE. The workbench and Monaco share the same initial profile.
The default shell uses Roboto Variable so the Designer's later registration
of Roboto cannot change the shell typeface. Startup validation was not requested.

Windows and Linux title bar dropdowns use the general IDE font for labels
and shortcuts. macOS retains the system menu. Validation was not requested.

Monaco Find and Replace uses themed fields, a centered match count and aligned
action columns. Both Electron runners require visible tooltip edges and
aligned replacement controls. Visual validation was not requested.

## Find in Project

The dialog uses the shared modal header and stays centered as results grow.
An empty list takes no space. Long lists scroll independently.

The Search menu has one Find in Project command. Ctrl+F opens it in
Designer and retains local Monaco search in Code. The revised dialog groups
matches by file and shows context beside each snippet. A cancellable worker
searches file and instance names, custom text, assigned handlers and scripts.
Registry metadata and unchanged document scaffolding are excluded. Results navigate to the
Designer, Inspector or exact editor range. Updated both Electron smoke
evidence lists and the IDE workflow. Validation was not requested or run.

## IDE font preferences

Preferences > Fonts separates General and Script Editor typography. Both
sections support preview, font family, size, weight and independent reset.
The script editor also supports ligatures. The TypeScript, SQL and package
declaration editors refresh text measurements after fonts load. The desktop profile stores
these choices separately from projects. The existing Monaco smoke now
exercises both categories and restores the defaults. The save handler
returns the write promise directly, removing the invalid `await` that
blocked startup. Validation of this fix was not requested or run.

## Preferences and keyboard shortcuts

Added Preferences > Keyboard Shortcuts before Help, the last menu in
both the desktop title bar and the native menu. The shared
command map covers the workbench, Designer, Explorer, code editor, Report
Builder, Preview and debugger. The dialog supports search, recording,
conflict feedback, clearing and per-command or full reset. Saved overrides
belong to the local IDE profile. Both Electron runners require the updated
menu and shortcut workflow. Validation has not been requested or run.

## Unified native Preview and Debug

F9 and F5 now run in a sandboxed WebContentsView using one in-memory
browser partition per canonical project root and project ID. Both share
navigation, sizing, download and report behavior. Only F5 attaches the
debugger during ordinary use. The existing Electron workflows now target
the application directly and require shared F9 storage in the package
debugger workflow. Validation is pending.

## Shared RestGO login in Preview and Debug

F9, F5 and debugger restarts now use the same project-scoped RestGO session
when local persistence is enabled. Each publication receives a separate
temporary capability. Project partitions remain isolated. Validation is pending.

## F5 viewport compatibility during development

The main process advertises two-axis clipping in debug session state.
A hot-reloaded renderer sends only the original bounds fields to older
processes. The current main process strictly validates either format.
Validation is pending.

## Resizable Preview viewport

F9 and F5 share side, bottom and corner handles, editable pixel dimensions
and a control to swap width and height. Desktop and double-clicking a handle
restore the available space. Debug clips the running application on both
axes. Updated the existing viewport smoke and both runners' evidence
requirements. Validation is pending.

## Shared Preview and Debug modal

F9 and F5 use one centered modal and viewport toolbar. Debug keeps its
isolated execution target in a session-bound native view. Pausing reveals
Monaco and the debugger. Continuing reuses the target and viewport. Updated
the native smoke interactions and required evidence. Validation is pending.

## Preview controls and diagnostics

The Preview toolbar shows the current viewport size, accepts custom widths,
supports keyboard preset selection and copies the current route. Build errors
can open their corresponding problem. The existing Electron interactions and
both runners' evidence requirements were updated. Validation is pending.

## Nonvisual sidebar navigation

Visual and Interaction use centered text labels without icons.

Nonvisual now sits beside Builder and Responsive. The activity bar opens
Project Explorer. Visual and Interaction remain available while browsing the
list. Updated Electron navigation and required evidence. Validation is pending.

## Builder and Responsive sidebar

The Element Tree distinguishes search results from their ancestors, shows
child counts on folded branches and can locate the primary selection. The
component palette adds category search, keyboard navigation and one-click
insertion. A resizable divider shares the available height between both lists.
Responsive shows preset widths and the root layout, with a shortcut to its
Inspector settings. These controls share the Inspector's search and folding
patterns. The Designer workspace smoke and both runners' required evidence
were updated. Validation is pending.

## Inspector navigation and editing

Visual groups Name and Style, pairs compact measurements where space permits
and offers optional property descriptions. Visual and Interaction share
search, section controls and keyboard navigation. Interaction can filter
assigned events and create or open handlers from the row. Nonvisual Components
supports combined name and type search, keyboard selection and direct property
access. The existing Electron interactions and required evidence were updated.
Validation is pending.

## Project asset picker

The Inspector, Menu editor, report images, application and native artwork,
social images and API test files share a searchable project asset dialog.
The picker shares the icon dialog layout and stages changes until Apply.
Validation is pending.

## Release runner concurrency

The release workflow runs up to four portable test jobs and four build jobs
concurrently. Both matrices cover all six platform and architecture combinations.

## Menu reserved page space

The shared Menu option `reserveSpace` reserves space inside the page in the
Designer and browser runtime. The canvas retains its bounds while content
follows the docked Menu. The option defaults to off. Updated validation is pending.

## Release publication after the GitHub response exceeded the buffer

The `v0.0.65` publication job uploaded all assets and then failed when GitHub
CLI release metadata exceeded the Node subprocess buffer. Publication now
reads only the stable published tag names across all pages before deciding
whether to mark the release as latest. Validation of the change is pending.

## Decimal input in GraphQL Data Grid mutations

The Add and Edit dialogs normalize a decimal comma in a `BigFloat` field before
staging the mutation. The request retains an exact decimal string. The compiled
Electron fixture checks local rejection of mixed separators and verifies a saved
decimal together with both existing ComboBox keys. Validation is pending.

## Codex canvas smoke on macOS Intel

Release run `51796452272` failed in the packaged Codex smoke when it requested
an updated canvas image immediately after removing the fixture's visual swatches.
The smoke now waits for the compositor to present the change before asking MCP
for a new image. It keeps transitions disabled and checks that the returned JPEG
has a new ID, different bytes and no Designer swatch. The same run's macOS ARM64
portable tests were cancelled while waiting for a hosted runner. Hosted
verification of the correction is pending.

## Windows validation for application theme changes

Formatted the eleven files reported by Prettier. Project assembly preserves
the saved styles, and eligible built-in theme updates run when the IDE opens a
project. The compiled Popup smoke checks both graphite gradient stops and the
restored Light fill while keeping the mounted state and saved theme assertions.
Windows x64 validation with Chrome passed all 1,839 tests in 246 files with no
skips, and packaging completed. All 15 Electron smoke commands passed,
including the simulated packaged update, viewport and Report Builder. The
production dependency audit reported zero vulnerabilities, and Gitleaks found
no secrets in 289 commits. See `artifacts/full-windows-20261223-115649/` for the
run logs.

## Theme presets in existing projects

Styles > Themes can apply any built-in preset to an open project. The user can
apply the Light and Dark palettes alone or also replace protected Default style
appearances and import editable variants. The project retains document and style
IDs, authored code, custom styles and colors, and startup theme preferences.
The existing Electron smoke covers the picker, both application options and
the saved project.

## Aurora editable style library

Aurora includes twelve editable variants for buttons, panels, labels, icons and
charts. The tutorial demonstrates the variants using existing navigation, chart
and favorite actions. Existing Aurora projects receive the library on reopen
while retaining saved styles and bindings. The chooser smoke covers both
templates and the tutorial bindings.

## Aurora Dark button contrast

The enabled Default Button uses white captions and icons on deeper blue and
violet gradients in Aurora Dark. Reopening earlier projects updates matching
built-in button colors and preserves authored styles. The chooser smoke
checks the caption, icon inheritance and gradient contrast in both templates.

## Shared Dark graphite surfaces

All eight application presets use graphite for Dark canvas, panels, raised
surfaces and inputs. Theme-specific action and status colors distinguish each
preset. CRM summary cards use the raised graphite surface in Dark. Both
Electron runners require chooser evidence for the Dark swatches and generated
palette in both project templates. Earlier projects adopt the shared Dark colors
on reopen where their palette and summary card styling still match the preset.

## Default Button hover across application themes

All built-in presets use a lighter Default Button fill on hover in Light and
Dark. The chooser smoke requires at least 9 CIE `L*` of separation between the
resolved base and hover fills in both templates, including both gradient stops.
The Designer projects the hover fill while its hit target remains available for
editing. Both Electron runners require chooser evidence and native Designer
pointer evidence. Reopening eligible projects updates unchanged default colors
and removes the earlier preset outline.

## Marketplace application theme

New Project offers Marketplace for Blank project and Examples & Tutorial. The
preset uses solid Light and Dark surfaces, blue primary actions with white
captions and icons, and editable action, product card, stock label and icon
variants. The tutorial's Overview demonstrates these styles with existing page
navigation. The development and packaged chooser smoke definitions cover the
palettes, style seeding for both templates and tutorial bindings.

## Flat CRM and Vivid CRM application themes

New Project offers Flat CRM and Vivid CRM for Blank project and Examples &
Tutorial. Both have solid Light and Dark surfaces, white primary-button captions
and icons, and editable button, summary-card, pipeline-status and **Icon Soft**
variants. Flat CRM uses a deeper violet on filled Dark actions. Vivid CRM uses
green primary buttons and neutral Light text. Reopening eligible earlier projects
upgrades the original default paint and adds **Icon Soft** when its name is
available. The development and packaged chooser smoke definitions cover the
previews, style seeding for both templates and the tutorial bindings.

## Payment gateways

Shared Payments behavior covers each supported RestGo gateway. The client resumes a
reissued Stripe or Asaas checkout with the original operation ID. RestGo handles
provider confirmation and determines when the updated link is available.
The same `Pay`, `Subscribe`, or `Checkout` call can now recover an open checkout
across browsers through RestGo's reservation lookup. The deployment requires
RestGo migration `000135_payment_checkout_recovery_keys.sql`.

## Direct links on static hosts

History-mode Deploy and Web/PWA exports generate a directory index for every
validated page route. The entries share the root application bundle, and the
offline worker can serve its cached shell for those routes. Nixpacks uses the
export root even when the mandatory `index/` page directory exists.

## Panel background images in exported applications

Styled Panels resolve image URLs against the document base before passing them
to the exported stylesheet. This keeps imported photos under `assets/imported/`
when the stylesheet loads from `assets/app.css`.

## Embedded assets after the dependency update

The compiler now embeds Shaka Player 5.3.8 and the Fontsource versions from
the lockfile. PR #53 updated these dependencies while the embedded copies
still reflected the previous versions. The next CI run will check the
regenerated assets across the build matrix.

## Automatic context and usage in the Codex assistant

Resolve the request against component names and visible text, using a bounded
page outline for general requests. Look up additional project and API details
on demand. Send changes by stable component ID on follow-up turns. Frame the
visible Designer around inferred targets and reuse identical delivered images.
Return successfully reviewed edits by a turn-scoped reference. Keep provider
token counts, repair attempts and canvas deliveries with each response.
The Electron panel smoke exercises the automatic flow with a local provider
fixture. Two captured frames revealed the example Button changing color during
its CSS transition. Capture now waits for short running transitions. The smoke
waits for the project stylesheet and compares an unchanged canvas, then removes
a color swatch and requires delivery of a new image. Both Windows Electron
runners verified these captures, the review receipt and the request counters.

The Windows battery passed all 1,839 tests in 246 files with Chrome enabled.
The Login smoke now measures the centered 120 px sign-in button after the
modal's project style transitions finish. Development and packaged Preview
both passed the exact geometry assertion.

## Codex layout review on large pages

Prioritize the selected components and their layout in the initial prompt.
Expose paged component, source and authoring reference reads for larger projects.
The project MCP can capture the visible Designer canvas for the active request
and return its image and geometry to Codex. The Electron panel smoke covers
context compaction and canvas capture. Both Windows Electron runners passed.

## Inspector recovery after a rejected edit

The Inspector requires positive component dimensions and restores the applied
value when a user leaves a rejected text or numeric edit. The Designer validates
each complete command before recording it in Undo or Redo. Project validation
errors identify the field and the failed rule in Problems. The existing Electron
smoke exercises rejected edits followed by further edits and a project save.
Both Windows Electron runners passed the zero-width, save and redo scenarios.

## GraphQL query totals

Query results accept numeric and decimal-string totals. When the endpoint omits
the count, a first page that explicitly reports no next page supplies its own
row count. Partial pages keep an unknown total.

## Menu appearance and item visibility at runtime

Menu and Floating Menu expose live visual properties through `findItem(id)`.
Visibility changes reclaim the row's space, close hidden submenus and remove
empty disclosure parents. Brand and appearance changes update each placement
independently. The Menu also exposes its profile and navigation settings.

## Page Tabs height with nested content

A Text Area with `fit-content` height follows its text and line wrapping.
An embedded page and Page Tabs with the same height setting grow and shrink
with the field. The runtime refreshes measurements when the tab becomes
visible. The compiled Electron smoke covers editing, switching tabs and
wrapping at desktop and mobile widths. Both Windows Electron runners measured
the edited field at 212 px on desktop and 352 px on mobile. Reopening the tab
preserved its height and value. A single short line restored the 64 px minimum.

## Element Tree cursor

Component rows use the default arrow cursor, including over their names, icons
and expand controls. The existing Electron reorder smoke checks the cursor while
exercising drag and drop in fixed and column layouts. Both reorder checks passed
in the Windows development and packaged smokes.

## Designer canvas when hiding a component

The Designer excludes collapsed components from canvas hit targets and workspace
bounds. The Element Tree keeps the selection so the Inspector can show the
component again. Components that reserve space while hidden retain their layout
boxes. The Electron smoke covers toggling a nested Button while the page and a
visible sibling stay in place. Both Windows Electron runners recorded identical
page and sibling positions before and after hiding the Button.

## Codex proposal preview release verification

Wait for the proposal acknowledgement before the Electron smoke switches to
Current, then check that closing preserves the document and keeps Apply enabled.
Verify the corrected commit through the hosted quality, security and six-target
release workflows before tagging the next version.

## Local validation of the Codex changes

Pass the parsed project to the Codex MCP snapshot. Address lint findings in
proposal preview cleanup, live summary decoding, and the Electron smoke fixture.
Run the local Windows validation and Electron smoke matrix with Chrome enabled
for the portable browser tests.

## Codex event bindings and draft review

Match proposed event bindings to the runtime completion contract while retaining
the Registry's sender, event and row types. Require synchronous completion for
events that need it. Run the complete proposal review through MCP and reuse
successful results for identical edits. Validation was not requested.

## Codex visual proposal review

Use the read-only Designer to compare the current and proposed page with the
project and proposed styles, viewport selection and zoom. Enable application
after the proposed view renders for the exact reviewed proposal. Extend the
Electron smoke to check that visiting and closing the preview leaves the open
document untouched. Validation was not requested.

## Codex live conversation

Display provider commentary, public reasoning summaries and the draft proposal
summary incrementally inside the chat. Keep completed generation activity
available in memory for the current IDE session. Follow the reader's scroll
position and reduced-motion preference. The Electron smoke verifies the
transcript before and after a fixture response. Validation was not requested.

## Codex project MCP and reuse

The integrated Codex assistant reads its open project through a local,
authenticated MCP connection. It can search the live inventory for authored
sources, visual documents and compatible styles, read their details, and check
a draft against the Project Model and Component Registry. The proposal review
reuses equivalent styles and diagnoses project-wide name conflicts. The prompt
keeps the inventory and uses a UTF-8 byte limit. Runtime validation was not
requested.

## Codex proposal styles and enum values

Codex receives the rules for assigning existing styles and declaring new styles.
When review finds an unresolved style reference or invalid enum with registered
options, generation can request a targeted repair. The enum diagnostic shows the
allowed values. WebRAD preserves the other edits and reviews each repair before
offering the proposal for application. A second repair can address another issue
revealed by the first. Recheck continues to run locally. Validation was not requested.

## Compact Styles workspace

Mutually exclusive solid colors and gradients share a combobox for background,
border, and text. Switching options applies the value immediately and remembers
the previous value during the same editing session. Properties that can coexist
keep individual rows. Border radius
supports linked values and four independent corners in Preview and browser
output. The Electron smoke checks grouping and the four computed corner radii.

Styles uses a narrower library with registry icons and a simpler selected row.
The style name and actions share a header. State and editing scope share a row,
and the property editor has one searchable list with collapsible groups. The
preview keeps its own theme selector and moves above the property list in
narrower workspaces. Electron smoke coverage checks the layout at 1000, 1275 and
1600 px.

The integration test confirms the API Client name with Enter before switching
Inspector tabs. The Floating Menu smoke follows insertion into Nonvisual
Components and then opens Properties to verify the anchor and offsets. The IDE
icon audit verifies the CRUD Toolbar's custom record navigator SVG alongside
the Lucide icons.

The full Windows x64 validation passed with Chrome enabled, covering 1,839 tests
in 246 files and all 15 local smoke commands. The packaged update used a
simulated release. Logs are under `artifacts/full-validation-82c2457/`.

## Style components sidebar

The sidebar follows the Component Registry's style support flag and excludes
Group. Existing styles for unregistered types remain accessible. The Electron
smoke checks Group in the sidebar and new-style picker. Validation was not run.

The sidebar sorts components by display name and keeps the compact Canvas search
field visible above the scrolling list. The Electron smoke covers the field
appearance, filtering, the empty state, and clearing the search. Validation was
not requested or run for this change.

## Windows validation on 2026-12-12

`npm run validate` passed 1,842 tests in 246 files with Chrome enabled and
packaged the Windows x64 application. All 15 local Electron smoke commands
passed, including the simulated packaged update. Logs are under
`artifacts/validation-2026-12-12/`.

## YouTube application theme

New Project offers the YouTube preset for both templates. It seeds editable
Light and Dark palettes, neutral buttons, raised surfaces and a neutral tutorial
menu. The Windows development and packaged Electron smokes passed the preset,
swatches, previews, seeded radii and tutorial menu settings.

The next revision adds monochrome icons, a round Icon Button style, and Default
and Tonal chart styles. The tutorial uses two plots backed by the same local
project data. The updated smoke checks the computed SVG styles. Validation has
not been run for this revision.

## New Project dialog

The theme combobox sits beside the project name on wide screens and below it on
narrow screens. The dialog grows to fit the full template cards and the larger
Light and Dark theme preview. If the viewport is shorter than the dialog, the
backdrop scrolls so all controls remain reachable. The Electron smoke measures
the cards, preview, fields, and actions and records their bounds on failure.
Validation was not requested or run for this change.

## IDE modal appearance

Removed the outer shadow from the shared IDE modal style. The standard Electron
smoke checks the computed shadow on About WebRAD and New Project, alongside the
existing native component-deletion confirmation check. Validation was not
requested or run.

## Packaged release smoke

Run the standard IDE flow and Native Build and RestGO integrations in separate
packaged Electron sessions. Keep both sets of evidence, the 240-second process
deadline, isolated fixtures, and the exact-commit publication gate.

## Windows development smoke for v0.0.51

Apply Chromium focus emulation before exercising Monaco's native completion
shortcut in the hidden Electron window. Observe editor focus and the handler
cursor position before sending Ctrl+Space. Keep the three required component
suggestions and record focus, cursor position, and visible labels on timeout.
The fix awaits hosted verification.

## CRUD Toolbar

The component uses a record navigator icon with a horizontal frame and
directional controls. The Electron smoke checks the icon in the palette.
Validation was not requested for this change.

Register a standalone browser toolbar for navigating and editing one record.
Keep regular Designer placement as the default and offer top docking through
the existing floating layer. Use saved REST and GraphQL operations or typed
async event replacements. Preserve per-placement drafts and page state,
including inside reusable elements. Document the Inspector configuration and
include record navigation in the Aurora Data example.
Declare the shared Lucide catalog for each button icon so the Component
Registry can register the toolbar during application startup.
Offer horizontal and vertical button arrangements in the Inspector and
share the orientation between Designer and browser. Switch the default
dimensions with the orientation and keep authored dimensions.

Keep runtime exports and Monaco declarations in sync for the toolbar. Verify
generated construction from the mounted instance, the default style, Aurora
record navigation in Preview and exported output, and saved removal through the
Designer command.

## Windows validation

Preserve the original exception when reporting package discovery and restore
failures. Use a type-only import for the component package runtime contract and
apply the repository formatter to files reported by the validation gate.
Include a working Floating Menu with navigation shortcuts on Aurora's Data
page and include it in the generated instance and Monaco completion checks.
Exercise both stretch and fixed page widths in the Default Designer viewport.
Resolve Monaco's encoded scoped package declarations through the isolated
TypeScript host and check native packaged component completion and diagnostics.
Restore the original smoke project between package lifecycle and component tests.
Open Page Tabs in its Styles category before measuring the default preview.
Wait for the Panel Progress overlay's rendered geometry before comparing
Designer and Preview. Dismiss the viewport Toast before testing the dialog.

## Codex GPT-6.2

Accept GPT-6.2 Sol and Astra from the connected Codex catalog alongside
GPT-6.1 Terra and Sol. The composer uses each catalog entry's reasoning options
and keeps saved model selections. Updated the Codex panel smoke's accepted
model options. Validation was not requested.

## Main branch integration

Restore the renderer stylesheet boundary between Page Tabs and Data Grid.
Materialize the protected Page Tabs and Message Dialog styles independently
when loading projects and preserve the existing style IDs. Synchronize the
embedded runtime sources and declarations from the merged source tree.

## Floating Menu

The registered tray component shares the Menu item editor and browser panel.
The Inspector searches visual anchors by name and offers the Data Grid column
for grid anchors. Saved IDs resolve to physical anchors in the current page
or reusable placement. Item events carry the activated Data Grid or Repeating
Group row. Boolean grid edits send the new physical control to the menu.
Noninteractive anchors can be reached by keyboard, and clipped anchors dismiss
the overlay. Electron smoke coverage includes Inspector search and row actions
with mouse and keyboard. Validation was not requested.

New Floating Menu `OnItemClick` handlers include commented shortcuts for the
Data Grid and Repeating Group row. The Electron smoke checks both in Monaco.
The Data Grid shortcut exposes the clicked cell's bound `value` alongside
`getValue` for other fields in that same row. The compiled smoke fixture
checks a zero-valued field behind a fixed button caption.
Anchoring to a Repeating Group uses the selected physical row. List refreshes
dismiss the old menu and block actions against a replaced row.
The Inspector saves signed horizontal and vertical offsets. The compiled
fixture measures both offsets against the anchored menu's browser bounds.

## Message Dialog

The native modal is available in the tray with four semantic appearances,
configurable icons and actions, and a typed result in page and reusable code.
Its project style has a live Styles preview. The Aurora Timer page demonstrates
the returned action. The standard Electron smoke includes Inspector, Styles,
and compiled dialog interactions. Validation was not requested.

The default action captions are Yes, OK, No, and Cancel.
The Inspector saves a default Message alongside Title. Calls to `show()` read
the saved text and accept a per-call replacement.
Styles groups background, text, and border colors by dialog variant. The
preview selector checks each variant against the selected project theme.

## Page Tabs component (2026-12-04)

Added **Open host menu pages in tabs** to the Inspector. Clearing it leaves
host menus on normal project navigation while embedded menus, embedded
`Navigate()` and explicit `open()` keep their tab behavior. Existing projects
use the enabled default. Updated the existing Electron scenarios for the saved
setting and browser navigation paths. Validation was not requested.

Implemented `WebPageTabs`: router-backed independent page instances, tab API and
events, menu capture, Designer representation and typings. Follow-up (2026-12-07):
static tab configuration dialog (`tabsConfig`), Project Styles (`Default PageTabs`
plus four tab style properties), configured-tab Designer preview, session
persistence and `tab_<name>` URL sync, and `Navigate()` interception for pages
shown in tabs. See [docs/page-tabs.md](docs/page-tabs.md). Validation was not run
(not requested).

The static-tab dialog uses the same list and detail layout as the Data Grid
editor. It groups startup options, stacks the panes on narrow windows, and
keeps Save and Cancel visible while the editor scrolls. Both Electron runners
require the Page Tabs configuration smoke result. Validation was not requested.

Configure Tabs stores the strip position, alignment, and density for Designer
and runtime. The editor smoke checks the saved controls and canvas rail.

Page Tabs uses Lucide `app-window` for its tabbed-window icon. The Electron
smoke checks the icon in the palette. Validation was not requested for this change.

Page Tabs shares a compact, transparent strip across Designer, Styles, and the browser.
The default preset uses a transparent background and a rounded, borderless
frame. The Styles smoke checks the frame, active indicator, close
control, and caption fit.

Linked pages use the tab panel as their viewport and keep their fit-content
axes and bounds. The active panel contributes to intrinsic control sizing and
owns scrolling for constrained tabs. Shared styles scope strip layout to each
control. Both Windows integration smokes passed compiled desktop and mobile
geometry, tab switching, and collapse after closing the last visible tab.

## Component packages (2026-12-07)

Visual component packages are available through Project > Packages. The package
manager discovers manifests and stores their metadata with the locked versions.
The Designer palette and Inspector use the current project's definitions. Monaco
and compiled applications use the package class and TypeScript declarations.
The extension store now provides the catalog. Custom Designer rendering remains open.
The native Packages smoke covers discovery, insertion, Monaco and F9. It was
updated without running validation. See [Component packages](docs/component-packages.md).

## MCP component editing

Share component insertion and property editing between the stdio server and
Codex proposals. Persist geometry and responsive layout in their Project Model
fields. Reject newly introduced diagnostics by identity and preserve authored
TypeScript during standalone saves. Keep IDE proposals in the existing review
and undo workflow. Validation was not run.

## RestGO SQL syntax in the packaged editor

Register the official PostgreSQL tokenizer before the first SQL model is
created. Retain native endpoint navigation, editor geometry, visible token
colors, and draft persistence in the Electron smoke. The macOS Intel packaged
run passed on `3f7cda4`. On macOS ARM64, the registered grammar still left a
single-line query uncolored. Tokenize short single-line SQL directly on mount
and model changes, and verify the visible color after discarding a draft.
The follow-up requires a fresh native verification run.

## Windows validation for the current checkout

Synchronize generated sources after the lint and formatting fixes. Keep the
File Upload integration assertion in sync with the generated handler and bind
the responsive Popup fixture's Data Grid to a valid local API Client operation.

Local validation passed on Windows x64 with Chrome enabled. All 1,836 tests
across 245 files, Windows packaging, and all 15 Electron smoke commands passed,
including simulated updates. The production dependency audit reported zero
vulnerabilities. Logs are in `artifacts/validation-2026-12-08/`.

## Full-width active function highlight

Use Monaco's native block width for the active function highlight. The Electron
smoke checks both code viewport edges when opening existing handlers and checks
the right edge during typing. Disable Sticky Scroll and the top scroll shadow
in the Code editor. Check the scrolled view before and after remounting.
Validation was not requested.

## Data Grid loading transition

Show the GraphQL loading indicator over the grid for at least 500 ms. Keep
the toolbar and scrollport in place and retain the previous rows during the
request. The compiled RestGO smoke checks the indicator duration and layout
while moving between cursor pages. Validation was not requested.

## Menu account settings activation

Keep the account settings button mounted through Menu refreshes within the
same viewport mode. Derive the account dialog's DOM IDs from the Menu instance.
The compiled RestGO smoke checks button identity after session and layout
refreshes, then opens and closes the signed-in profile without
`crypto.randomUUID`. Validation was not requested.

## Responsive layout in nested groups

Project cross-axis stretch sizing independently of alignment. Let regular
row and column groups derive their fit-content dimensions from the browser
so hiding a child can shrink the parent. Keep envelope measurement for fixed
and anchored children and for dedicated content hosts. The Electron smoke
takes geometry before hiding a fixed-width sibling, after the panel shrinks,
and after the original layout is restored. The Designer smoke stretches a
start-aligned Label inside a fit-content group with a minimum width.
Validation was not requested.

## Data Grid responsive width

Size Designer column tracks from the mounted scrollport, as the browser runtime
does. Keep the configured column minimums as the grid's intrinsic width so
resolved tracks cannot hold an auto-sized grid open. The Electron smoke checks
the grid in a column at Tablet and Mobile widths. The compiled FLJ_BigData page
also exposed a separate collapse: the mounted Toast host filled the page's
row before any message was shown. Keep that host out of page layout and
exercise the grid after revealing a hidden section. The idle Toast generates
no layout box, and a notification in the fixed viewport region preserves the
page geometry and scroll dimensions. Validation was not requested.

## Hosted RestGO endpoint editor smoke

The macOS ARM64 packaged smoke at `9383320` rendered the saved GET script
after returning to the editor at 900 × 800 and timed out on a combined
focus, layout, and syntax-color assertion. The smoke sends ArrowRight through
Electron after confirming that Overview has focus, verifies the resulting tab
focus separately, and reports the measured editor bounds and syntax color if
the SQL assertion fails. The bounds use the scrollport's client height.

## Windows validation of the current checkout

Align Monaco URI and project bridge test doubles with their current contracts.
Reset the Designer's floating editor viewport when its selection closes.
Verify File Upload metadata in the registry and generated event handlers.
Keep the video parity fixture's scrollbar gutter stable across widths.
Verify the GraphQL field selection label and the Project Explorer tree name
after opening a project through the operating system. Run the Monaco bracket
checks with Chromium focus emulation and account for the minimap when the
active function extends beyond the code viewport. Send the Popup wheel gesture
through Chromium and keep focus active through the RestGO SQL edit and its
visual checks. The portable suite passed all 1,836 tests across 245 files
with Chrome enabled on Windows x64. The rebuilt Windows package and all 15
local smoke commands passed, including the simulated update workflow.

## Desktop project associations

Register `.wrproj` in Windows Squirrel installs, macOS app bundles, and Linux
Debian and RPM packages using the bundled WebRAD icon. Open startup documents
before restoring the last project and route subsequent requests to the active
workspace through its existing save and discard flow. The Electron smoke covers
paths with spaces on fresh startup and forwarding from a second process, and
checks that a startup document takes precedence over the last recorded project.
Validation commands were not run.

## RestGO workspace layout

Success confirmations appear in a compact toast fixed to the upper-right corner and dismiss
automatically after four seconds. The existing Electron smoke checks the
endpoint save toast's size, placement and automatic dismissal. Validation was
not requested.

Connection, Published APIs, Endpoints and GraphQL share the panel header and
keyboard tab controls where applicable. Connection separates application
configuration, administration and development login. The catalog keeps filters
above its scrolling list. Endpoints has tabs for Overview, each HTTP method and
Publication, with Save endpoint visible during endpoint edits. The existing
Electron smokes follow these controls at desktop and narrow widths. Validation
was not requested.

Published APIs uses a single divider between entries. The methods row shares
the surface with its URL and access details.

The endpoint method tab edits SQL directly below Execution. The editor uses the
available panel width and height above the save footer. SQL changes enter each
method's draft as the user types. The smoke checks editing and discard at desktop
and narrow widths. Validation was not requested.

SQL focus highlights the whole editor group. The Electron smoke checks the
group outline and the text area's visual state while typing.

The inline SQL editor uses the existing Monaco package and its PostgreSQL
grammar with the IDE theme. The smoke checks syntax color and method drafts.
Validation was not requested.

SQL shares the main code editor's colors for keywords, strings and bracket pairs
in both IDE themes. SQL identifiers are green, functions are amber, and word
operators use the keyword color.
The SQL editor uses the bundled JetBrains Mono Light at weight 300.

## GraphQL endpoint editor

The endpoint editor opens on Overview with the published source, endpoint name,
and action controls. Enabled actions have their own tabs. Field labels have a
searchable tab shared by all actions. The editor keeps Save endpoint and
Discard changes in view while the tab content scrolls. The Electron smoke
covers keyboard tab navigation, label search, saved action drafts, and footer
placement at desktop and narrow widths. Validation was not requested.

The action tabs now show a clear empty state for conditions and write fields.
Update presents record conditions before write fields. Return fields highlight
selected rows and align GraphQL types on the right. Query places sorting and
pagination beside the field list in wider panels and stacks them in narrower
panels. The Electron smoke checks both layouts and preserves the GraphQL sort
value through save and reopen. Validation was not requested.

The action editor uses the panel width, and the return field list grows with
its content using the panel scrollbar. Relationship chevrons stay aligned with
scalar rows. The smoke covers the responsive layout with a longer field list.

## Reordering components in the Element Tree

Drag a component before or after a sibling to update the container's saved child
order. The Designer canvas follows that order in row and column layouts. Fixed
coordinates and anchored offsets are preserved. Drops use the Designer command
history. The Electron smoke checks fixed coordinates, column geometry, and Undo.
Validation was not requested.

The center of a container row accepts a component as its last child. The tree
opens collapsed destinations on drop, and the canvas renders the component
inside its new parent. Undo restores the original parent and placement. The
Electron smoke also checks a drop into an empty Group and its reversal.

## Popup placement in the Designer

Dropping a Popup from the palette opens its editor in Design with the Popup
selected. The Electron smoke covers the drop and Undo. Validation was not
requested.

The Popup editor opens in the center of the visible canvas at its current scroll
position. Its backdrop covers the visible canvas and the page scroll is locked
while the Popup is open. The Electron smoke checks native wheel input before
and after dismissal. Validation was not requested.

While the Popup is open, the Designer canvas limits focus, selection, and drop
targets to the Popup and its contents. A backdrop click keeps the Popup open.
Escape closes it from the canvas and restores page interaction. The Electron
smoke covers background focus and pointer selection. Validation was not requested.

## Nonvisual Components

Pages and reusable definitions have a Nonvisual Components tab in the left
sidebar. Design and Code remain independent of
the Inspector tabs. The list sorts and filters by the name assigned to each
instance. It accepts palette drops and preserves activation and confirmed
deletion. Visual and Interaction show the selected component's properties and
events. A selected Popup opens on the Design
canvas while the list remains available. The Electron smoke checks the tab's
placement and keyboard navigation with the canvas visible. Validation was not
requested.

The Delete confirmation uses a flat surface with aligned content, a highlighted
component name, and a dedicated action footer.

## Active function highlight in Monaco

The Code editor highlights the multiline function or method containing the
caret. A Monaco block decoration spans the signature and body, including blank
lines and nested control flow. The Electron workspace smoke checks the rendered
bounds and confirms the highlight clears when the caret leaves. Validation was
not requested.

The block has 4 px of padding above the first line and below the last. Its
horizontal edges fit the least-indented line and the furthest line ending,
with 6 px of padding where space allows. The block and matching brackets use
neutral theme colors. The workspace smoke checks the block bounds, bracket
styling, and absence of the current-line overlay.
The active block uses soft-light blending for a slightly darker fill.
The Code toolbar offers a checked-by-default checkbox to disable the block
highlight. The IDE remembers the choice in the local profile.

During typing, the active block measures the edited lines immediately and
reuses measurements for the untouched lines. Syntax discovery runs after the
typing pause. The Electron caret smoke checks block fit in the same frame as
its native typing measurements. Validation was not requested.

## Monaco column ruler

The Code editor uses Monaco's default of no column rulers. The existing Electron
workspace smoke checks the rendered editor before and after switching views.
Validation was not requested.

## API Client parameter completion with multiple endpoints

Generated request input types use a keyless record for empty inputs. An
endpoint without parameters no longer masks the named parameters of other
endpoints in the API Client's active request accessors. Monaco and the compiler
use the same generated types. Validation was not requested.

## RestGo metadata for users, files, and videos

The SDK exposes optional `tag` and `filter` fields for account, Storage, and video
operations. File and Video Upload can set defaults or supply metadata per upload.
Login accepts registration metadata defaults in its configuration dialog and
supports overrides from application code. Typed identity snapshots and events
include the server-confirmed fields. The Login smoke exercises saving both
defaults in the project model. Validation is pending.

File Upload exposes the optional `description` Storage default, typed upload
override and server-confirmed result. The SDK sends it as multipart metadata
on upload and update. Validation was not requested.

The WebLogin sign-in button uses a centered 120 px minimum width in the shared
template, capped by the form. The compiled Login smoke checks its geometry.

## RestGO GraphQL hierarchical field selection

The RestGO GraphQL editor keeps the saved dotted `selectionPaths` contract and
query generator, but replaces the flat field checklist with an expandable tree.
The tree materializes one relationship level from the cached introspection
schema only on expansion, supports bounded search and depth, identifies
collections from GraphQL connection/list structure, and preserves unavailable
saved selections.
Focused regression tests cover nested/recursive relationships, collection
visibility, search, persistence, generated connection selections and large
schemas. On Windows, all 14 focused tests passed; repository lint, typecheck and
the production application package build also passed.

The tree toolbar and rows now use compact themed styling and native Lucide
icons, and the GraphQL editor smoke targets the hierarchical field controls and
checks their presentation at desktop and narrow widths. This visual update has
not been run through validation. Endpoint cards stack names over database/table
metadata and truncate overflow without breaking identifiers; the smoke checks
this behavior at desktop and narrow widths.

## Live API Client declarations in Monaco

The TypeScript worker can keep using an old generated API declaration when
Monaco has materialized that extra library as a model; worker requests prefer
the model over the extra-library snapshot. Synchronize matching declaration
models during extra-library updates and removals, while rejecting collisions
with project-authored source models. Regression tests cover operation changes,
typed inputs and responses, missing response schemas, history navigation, and
Designer/Code switching. On Windows, all 96 focused tests passed; typecheck,
lint, and the Electron application package build also passed.

## Production dependency security

The production dependency audit for `1c4493b` flagged Monaco's transitive
DOMPurify 3.4.17 for GHSA-qm7q-q8h9-jg8q and GHSA-hrxw-jjj6-2g2j. The npm
override now resolves DOMPurify 3.5.1 with Monaco 0.58.0. The updated lockfile
is pending GitHub Actions verification. Local validation was not requested.

## Data Grid date/time and currency columns

The Columns tab offers a **Date/Time** cell type with a custom format beside
the footer. **Currency** uses the same layout and defaults to `R$ #.##0,00`.
Both masks apply to API and GraphQL cell display. The existing Electron smokes
check format persistence and compiled cell display, including rounded and
negative amounts.
Validation was not requested or run.

## Data Grid GraphQL auto load

The Inspector exposes a per-grid **GraphQL auto load** checkbox, enabled by
default. Turning it off defers the query until authored code explicitly loads
the grid. The existing Electron smoke now checks the saved Inspector value
and explicit execution in the compiled fixture. Validation was not requested
or run.

## File Download component

The nonvisual File Download component accepts a URL and exposes typed Interact
events for start, percentage updates, and successful handoff to the browser.
Each generated page or reusable instance owns its transfer. Runtime sources
and Monaco declarations are synchronized. The Electron smoke checks Inspector
events and saves an HTTP fixture after observing intermediate progress. Aurora's
Files page now downloads the bundled sample JSON and reports its progress.
The language fixture includes File Download in the root's child list, and the
browser template test executes the sample in Preview and exported output.
Page source generation and editor declarations share an explicit empty parameter
type for pages without declared parameters, including Aurora's Files page.
The Designer/Preview style parity test terminates its browser through process
cleanup after checking all 144 samples. Chromium can close the debugger
connection before acknowledging a shutdown command.

Local Windows x64 validation passed on 2026-12-01 with all 1,817 tests in 242
files, including Chromium tests, and Electron packaging. All 15 smoke commands
passed, including development, packaged, simulated updates, and the focused
Debugger, Resources, Native Build, Deploy, Packages, Viewport and Report Builder
flows. The production dependency audit found zero vulnerabilities.

## Multiple endpoints per GraphQL Client

A GraphQL Client stores a list of named endpoints and exposes all their enabled
actions through the existing typed operation API. The configuration dialog
protects each endpoint while a Data Grid or ComboBox uses it. A grid selects
one Query and applies compatible mutations from that Query's endpoint. Older
single-endpoint and explicit operation selections remain readable. The Electron
smoke covers saving two endpoints, binding both, detaching an unused endpoint,
and executing typed operations through the compiled client. Validation was not
requested or run.

## Preview downloads and external links

F9 routes clicked external HTTP and HTTPS links to the system browser while
keeping the application open. A Preview download can follow an HTTP redirect
to an attachment and use Electron's native save dialog. The existing Electron
smoke now checks the saved contents of a Blob and a redirected attachment, plus
browser dispatch for a link and a new-window action. Validation was not requested
or run.

## ComboBox fields in GraphQL record editors

Insert and Update inputs can enable a ComboBox in RestGO GraphQL. Each input
uses a fixed list of labels and keys or a saved Query with separate display and
key fields. The Data Grid sends the selected key in the mutation's input type.
Query-backed lists use the application session and support cursor pagination
and retry. The existing endpoint and compiled Data Grid smokes cover saved
choices and typed mutation payloads. The focused compiled RestGO fixture passed
on Windows after restoring the one-record page size following the external
cursor scenario.

The ComboBox also accepts the saved Query of the same endpoint. Its lookup
uses saved defaults and independent pagination. Validation was not requested
or run for this change.

## GraphQL Data Grid record editing and layout

The Actions column fits its heading and the widest group of visible row actions.
The toolbar, pager and editor use the active project palette. The editor chooses
controls from the GraphQL field type, including date and time pickers and the
WebRAD toggle for Boolean inputs.

Record updates retain the current cursor page after saving. Pending edits apply
their input fields to the latest returned row. Edit and Delete are available
when the row supplies every identity field used by the mutation. The compiled
Electron smoke covers the action width, both themes, typed input and Auto save
on the second page. A disabled cell toggle passes pointer input to the cell,
preserving the cell-click event and the toggle's read-only state. The focused
Chrome regression test passed in both Designer and compiled Preview.

## Native dropdown colors in application themes

Single-row native selects use the project theme's surface and text colors for
their options. This covers ComboBox, the Data Grid pagination and record editor,
and the Date calendar's month picker in Preview and generated applications.
Validation was not requested or run.

## RestGO privileges in Menu

The three release builds and the Windows quality job that failed on `ca29c49`
all stopped in the packaged smoke when a shown Menu retained the previous tag.
Menu appearance now requests a session check that starts after the appearance,
even when a validation is already in flight. The compiled fixture holds the
older response across revocation and checks both hiding and disabling with the
original JWT. Hosted confirmation of the correction is pending.

Menu items support a list of RestGo tags and a choice of hiding or disabling
the item for users without a match. The selected-item editor accepts manual
tags and can load the catalog through the IDE's RestGO Development login. The
application uses its own session to evaluate the rules on every Menu placement.
Restricted Menus revalidate the session when shown again or when their mobile
drawer opens, so changes made in RestGo are reflected on the next display.
The compiled RestGO fixture hides the reusable Menu placement and verifies
two privilege changes using the same application session.
The SDK exposes the current tag, catalog and delegated assignments. See
[Menu](docs/menu.md#restrict-an-item-by-restgo-privilege).

## GitHub Actions after v0.0.43

The tag passed validation, security, and the six-target release workflow.
The next two commits, `3616183` and `bf40226`, have no separate Actions runs.
The `721f443` runs first exposed three regressions. The Designer overflow smoke
from `3616183` passed the invalid `leftButtonDown` modifier to Electron and
caused TS2820. The portable tests found interactive read-only Data Grid toggles
and a Data Grid animation leaking into projects without the component.
[Tagged baseline](https://github.com/Atentor/WebRad/actions/runs/45800934050)
[721f443 release verification](https://github.com/Atentor/WebRad/actions/runs/45915873527)

`74469ea` corrected the portable failures, but validation and all six release
builds stopped because the embedded runtime sources and declarations were stale.
`24bf80b` passed the generated-source gate and all six portable jobs, each with
1,774 passed and 43 skipped tests. Ubuntu and Windows validation and all six
builds then stopped at the Designer TS2820 error. Security passed on all three
post-tag SHAs with runs.
[74469ea validation](https://github.com/Atentor/WebRad/actions/runs/45917230757)
[24bf80b validation](https://github.com/Atentor/WebRad/actions/runs/45920862858)
[24bf80b release verification](https://github.com/Atentor/WebRad/actions/runs/45920862696)

The Designer smoke now sends `leftbuttondown`. The compiled RestGO smoke waits
for the current grid to finish refreshing and for the primary action's hover
transition. It verifies two explicit saves and the Auto save as three distinct
HTTP mutations. Noneditable Data Grid checkboxes retain their disabled state.
The grid controls the tab index of its own toggles, and standalone toggles retain
the tab order set by the project. The embedded runtime was regenerated.

`735909d` passed the generated-source check, typecheck, lint, security, and all
six portable jobs. Ubuntu and Windows validation and all six builds stopped at
Prettier, which reported the same nine files in every failed job. Those files
have been formatted and the compiler's embedded runtime has been regenerated
from the formatted source. The updated files still need a GitHub Actions run.
[735909d validation](https://github.com/Atentor/WebRad/actions/runs/45925140619)
[735909d release verification](https://github.com/Atentor/WebRad/actions/runs/45925140674)

`69bb163` passed `npm run validate` on Ubuntu and Windows, all six portable
jobs, and security. Both development smokes and all six packaged smokes failed
at the same renderer interaction after Designer overflow recovery passed. The
RestGO fixture exposed `data-graphql-auto-save`, but the smoke queried
`data-graphql-autosave`. The fixture and the smoke now share the attribute
name, and a missing button reports which control was unavailable. The real
click and the third HTTP mutation check remain part of the workflow.
[69bb163 validation](https://github.com/Atentor/WebRad/actions/runs/45927285849)
[69bb163 release verification](https://github.com/Atentor/WebRad/actions/runs/45927285838)
[Packaged Linux failure artifact](https://github.com/Atentor/WebRad/actions/runs/45927285838/artifacts/15167012294)

`f9cacf5` passed `npm run validate` on Ubuntu and Windows, all six portable
jobs, and security. Both development smokes and five packaged smokes failed
while opening the Auto save edit. The previous editor can still block the next
edit until its native `close` event clears it. The compiled fixture now waits
for the saved row, the removed dialog, and an enabled Edit action within the
existing save deadline. It reports missing input separately from an unexpected
input value.

The macOS ARM64 package passed the compiled GraphQL workflow with all three
HTTP mutations. Its next failure was in the configuration smoke after Cancel.
The saved configuration check ends on Columns, so the smoke now opens Labels
before selecting Portuguese. Both changes await a run on the corrected SHA.
[Validation run](https://github.com/Atentor/WebRad/actions/runs/45974964598)
[Packaged Linux artifact](https://github.com/Atentor/WebRad/actions/runs/45974964545/artifacts/15186513300)
[Packaged macOS ARM64 artifact](https://github.com/Atentor/WebRad/actions/runs/45974964545/artifacts/15187191285)

## Data Grid action feedback

The GraphQL editor uses a themed header, scrollable fields, and a distinct
primary action with a clear, animated hover state and larger icons throughout
the DataGrid using the shared Lucide renderer. It focuses the first field,
marks invalid values, and restores focus to the grid action on close. Row
actions display only accessible icons, without the Rascunho badge; the grid
toolbar still reports unsaved changes and save progress. The existing compiled
Electron flow exercises these states and direct checkbox/toggle activation,
which stages an edit through the same GraphQL draft events as the editor. The
GraphQL action toolbar is above the rows while pagination remains below them.
Validation was not requested or run.

## Data Grid GraphQL Auto save

The optional Auto save setting is available when record editing is enabled and
starts unchecked. Staging an accepted edit, insert, or delete saves its pending
changes through the existing GraphQL mutation queue. Manual Save, Discard, and
per-row Undo actions and the manual Save-button label option are hidden while
Auto save is active. Refreshes retain displayed rows until the new page arrives.
Save events and failures retain their existing contract, and enabling
Auto save also submits existing drafts. The RestGO smoke covers automatic
commit and hidden manual actions. Validation was not requested or run.

## Data Grid GraphQL loading

When an authenticated GraphQL query has no current rows during refresh, the
grid leaves its body empty instead of displaying a loading message. It keeps
the accessible busy state and updates the rows when the request completes.
Loading status remains available outside the row area. The RestGO smoke checks
that no loading caption appears inside rows during refresh. Validation was not
requested or run.

## Data Grid label language

The Labels tab offers Portuguese, English, Spanish, and Custom. The project
stores the selection per grid and retains custom captions when a preset is
active. Earlier grids with overrides open in Custom. The existing configuration
smoke covers preset captions, save, reopen, and cancel. Validation was not
requested or run.
The option to show the Save button is checked by default for new grids and
configurations that omit the setting.

The built-in captions use shorter dialog titles, actions, and feedback in all
three languages. Apply stages a draft and Save sends pending changes.

## GraphQL field display names

Named endpoints share optional field labels across their saved actions. Data
Grid add and edit dialogs use the field name when no label is configured.
Grid-specific labels override endpoint labels. The Electron flows check
endpoint label persistence and the compiled editor's label precedence.
Validation was not requested or run.

## Named GraphQL endpoints

RestGO saves a display name for each database and table pair and groups its
enabled actions. The GraphQL Client selects one searchable, paginated endpoint
and resolves its current actions through the project model. Saved action IDs and
typed names are preserved. Earlier operation-ID configurations remain readable.
The Data Grid automatically picks the sole query and shows each editing action
with its eligibility. The Electron flows cover the named endpoint, auto-selection,
Insert, binding protection, and compiled Query and Update via the grouped client.
Validation was not requested or run.

## v0.0.43 release recovery

GitHub Actions cancelled the v0.0.42 macOS ARM64 build after 15 minutes without
assigning a hosted runner. The job produced no logs or artifact. All six builds,
assembly, validation, and security passed on `main` at the same commit
(`e032173`), so v0.0.43 was tagged at that verified commit without source changes.
The macOS ARM64 build and both packaged smokes passed on v0.0.43. The downloaded
artifact and its distributable match their recorded SHA-256 digests.
All six tagged builds and portable test jobs passed, along with validation,
security, assembly, and publication. The stable release contains 15 assets.
The 14 entries in `SHA256SUMS` match the digests reported by GitHub.
[Cancelled job](https://github.com/Atentor/WebRad/actions/runs/45797585984/job/139832306037)
[Main verification](https://github.com/Atentor/WebRad/actions/runs/45795007678)
[Tagged release workflow](https://github.com/Atentor/WebRad/actions/runs/45800934050)
[Published release](https://github.com/Atentor/WebRad/releases/tag/v0.0.43)

## Windows validation on 2026-11-26

The GraphQL Client retains query and mutation types when callers pass operation
references. Optional prepared parameters can be cleared. Monaco exposes the
public runtime API, and the Aurora RestGo session example includes a GraphQL
Client. The Data Grid column list gives its options readable accessible names.
The RestGo import, responsive Repeating Group, and video playback fixtures
exercise the current editor and compiled Preview.

Windows x64 validation with Chrome passed all 1,817 tests across 242 files.
All 15 local smoke commands passed, including the packaged updater fixture.
The production dependency audit reported zero vulnerabilities. Evidence is
retained in `artifacts/validation-2026-11-26/`.

## IDE modal backdrop rendering

The shared modal and native GraphQL Client backdrops use translucent dimming
without blur. Existing Electron flows check both backdrop styles.
Validation was not requested or run.

## GraphQL binding and cursor follow-up

GraphQL Client selections retain operations used by Data Grid and ComboBox.
The grid preserves matching cursor history and returns to the start from an
external cursor with an unknown position. Row rendering indexes staged changes
by key and reuses the configured mutation definitions. Existing Electron flows
exercise binding protection and navigation from external cursors.
Validation was not requested or run.

## Data Grid runtime labels

The Labels tab edits the GraphQL pager, record actions, mutation editor, and
status text in the grid's configuration draft. Runtime overrides are optional
within configuration version 2. An opt-in save button applies the same pending
changes that page code can save through `SaveChanges()`. Existing Electron
flows exercise saved labels and both explicit save paths. Runtime sources
were synchronized. Validation was not requested or run.

## Data Grid configuration tabs

Data source, Columns, and Appearance share one local draft. Columns uses a
keyboard-navigable list and one details pane. Selection follows the column ID
when reordered. The existing Electron flows exercise tab navigation, changing
the selected column, persistence, and compact dialog geometry.
Validation was not requested or run.

## Dedicated GraphQL Client

The nonvisual GraphQL Client selects saved RestGO operations and exposes them
as typed members in page and reusable code. Data Grid and ComboBox use
GraphQL Client for GraphQL and API Client for REST. The project stores the
GraphQL client's operation IDs and each binding's client ID. The Designer
and compiled RestGO smokes exercise the separate clients and data bindings.
Validation has not been run.

## Typed GraphQL execution

Page and reusable code can execute a selected query or mutation through its
own `execute()` method. Assign typed `parameter` fields before execution or
pass parameters and execution options to the method. The compiled RestGO
smoke prepares a filter before execution and checks that the bound Data Grid
shows the published result. Grid navigation uses the published query filters.
Validation has not been run.

## Data Grid source selection

The configuration dialog lets users choose API Client or GraphQL before
selecting an operation. Both sources use the selected client instance. Changing
the source clears the previous operation, response list, and column field
bindings. The existing Electron smoke exercises both source choices and reopens
a saved GraphQL binding. Validation has not been run.

## RestGO GraphQL editor layout

Use a continuous editor surface with section dividers, an underlined active
action, and plain checkboxes. Condition and write-field controls share a row
where space permits. Single-line fields, selectors and condition buttons share
a 30 px height. The filter selector displays familiar SQL symbols and keywords
while preserving the published GraphQL operator names. Nested condition groups
use an indented guide and retain their AND/OR logic. The existing Electron smoke
covers adding and removing a group,
checks control heights and captures the layout at desktop and narrow widths.
Validation was not requested or run.

## RestGO remembered administrative access on startup

Restore the encrypted administrative credential and complete the first catalog
request before loading other resources in parallel. RestGo limits concurrent
verification of tokens outside its cache and can return HTTP 401 if the IDE
starts every catalog request together. The workspace defers opening GraphQL
metadata requests until the startup catalog resolves and restores the Remember
selection from the credential status. Validation was not requested or run.

## RestGO verification notice and compact GraphQL editor

The administrative verification toast floats in the upper-right corner and
dismisses after four seconds. GraphQL keeps the table controls together and
groups each action's options in one panel with inline pagination. The existing
Electron flow covers the toast lifecycle and compact editor layout. Validation
was not requested or run.

## RestGO GraphQL actions by table

Select a published database and table, enable the available actions, and apply
them in one project update. Existing operations share a table entry and retain
their names, IDs, and component bindings. Query, Insert, Update, and Delete keep
their own settings. The Electron API Client smoke now covers saving and
reopening Query and Insert together. Validation was not requested or run.

## RestGO application token on first apply

Application settings can be applied while the IDE restores administrative
access. Startup errors for that access appear in its own card on the Connection
page. The application confirmation survives an instance URL change. The
existing Electron settings smoke requires the confirmation after one submit
and checks disk persistence after Save.

## Designer canvas horizontal scrolling

The Designer canvas shares one scroll container across both axes, with its
horizontal scrollbar at the bottom of the workspace above the component tray.
The responsive preset controls layout and breakpoints, and selection hitboxes
scroll with their components. The Electron Menu smoke exercises horizontal
overflow in the Tablet preset.

The Designer workspace extends to component bounds beyond all four page edges
and holds its scroll extent during pointer gestures. The responsive page keeps
its own dimensions and coordinate origin. The Electron Designer smoke now
selects an overflowing Label with native input, checks its Inspector position,
and drags it back onto the page. Validation was not requested or run.

## RestGo secure-token save errors (2026-11-24)

When secure storage is selected and available, failures while encrypting,
writing or restoring the verified administrative token must be shown instead of
silently falling back to session-only storage. Preserve the previous remembered
token when a replacement cannot be saved.

## Import all methods for a RestGo endpoint (2026-11-24)

Selecting a grouped RestGo endpoint imports every available published method as
a separate API Client request. Reimporting preserves existing requests and adds
only methods that are not already present. The picker count and import action
identify the number of methods; the Electron API Client smoke covers both
requests and endpoint synchronization.

## RestGo GraphQL operations and Data Grid editing

The RestGO GraphQL workspace reads published schemas from RestGo and stores
named queries and mutations in the WebRAD project. The generated browser runtime
runs them with the current RestGo user session. GraphQL Client exposes typed
operations, parameters, results, and events in page and reusable code.

Data Grid and ComboBox persist client and operation IDs. The Data Grid uses cursor
navigation and allows opt-in insert, update, and delete actions with local
drafts. Page code chooses when to call `SaveChanges()` using
`OnChangesChanged` or a separate Save action. RestGo owns schema publication
and permissions. See [RestGo GraphQL in WebRAD](docs/restgo-graphql.md).
The Electron smoke scenarios use GraphQL Client in the Designer and compiled
browser fixture. Validation was not requested or run.

Project creation generates page sources through the same client binding
lookup. The lookup skips components without a data binding and resolves each
configured source by component ID within the document.

## Ubuntu packaged workbench resize on v0.0.40 (2026-11-20)

The tag's Ubuntu quality job passed validation and the development smoke. Its
packaged smoke timed out while observing the left divider's first live resize
sequence. The tag's Linux release build passed the same packaged interaction,
as did the quality run on the identical `main` SHA. Evidence is retained under
`artifacts/ci-v0.0.40/`.

Wait for the canvas measurement to catch up after keyboard resizing before
taking the drag baseline. Exercise native Electron mouse input and keep exact
divider movement, live canvas width, deferred responsive measurement, release,
focus and recovery assertions. Report the actual panel and canvas measurements
on timeout. Verify the hosted release matrix and quality jobs before updating
`main`.

## Embedded library declarations after 03c26f1 (2026-11-20)

Both macOS packaged jobs reached the same shared Menu F9 deadline. The fresh
semantic builder checked the runtime again after creation of the interaction
page. Semantic diagnostics took about 10.6 seconds on ARM64 and 13.6 seconds
on Intel. The portable matrix, Windows/Linux builds, quality and security
passed. Original logs and artifacts are under `artifacts/ci-03c26f1/`.

Generate the embedded runtime and SDK declarations with strict TypeScript at
source synchronization. Use those declarations when checking each project and
the matching implementation sources when bundling. Recheck project-specific
navigation and authored code, including generated component types and installed
packages. Keep the real Menu F9 and existing readiness deadline. Source
generation completed locally. Hosted results are required for the pushed SHA.

## macOS Intel shared Menu Preview after 1bfa518 (2026-11-20)

Validate passed on Windows and Ubuntu. The macOS Intel packaged smoke reached
the shared Menu Preview wait while TypeScript was still checking the project.
Semantic diagnostics took 9,935 ms and the Preview was published after 11,002 ms.
The failed step and native samples are retained in `artifacts/ci-1bfa518/`.

Adding the Menu test page changes the generated navigation augmentation of
`@webrad/runtime`. Start a fresh semantic builder on that contract change while
keeping exact-content source-tree reuse and fresh module resolution. Ordinary
edits with the same navigation contract still use incremental diagnostics.
Keep the real Menu assertions and deadline. Local validation was not requested.
Hosted Intel timing on the corrected SHA remains pending.

## Development smoke isolation after 49fe571 (2026-11-20)

On `49fe571`, Windows passed `npm run validate` and exhausted the 120-second
development smoke deadline during the RestGO administrative workflow. Native
Tab focus, Login and Menu completed earlier. Two real `rustc.exe` timeouts
added about ten seconds to the same renderer session. The independent Windows
packaged smoke completed, and release assembly, Ubuntu quality and security
passed. Original evidence is under `artifacts/ci-49fe571/`.

The default development command now starts two sequential Electron sessions
with fresh project copies, browser profiles and logs. The first runs the IDE and
Preview workflows. The second runs Native Build, the API Client and Popup. Each
requires its own assertions, renderer health, clean exit and completion marker
within the existing 120-second functional deadline. Local validation was not
requested.
The development sessions still need hosted verification on the corrected SHA.

## Windows path casing and Login input routing (2026-11-20)

On `a04b774`, five Windows jobs in release `44778061416` and validate
`44778061458` failed on the same compiler path-casing regression. The three
portable runs each reported 31 failures across 13 files. Both packaged Windows
smokes received the same compiler error during Native Build CI export and did
not reach Login. Keep the canonical path as the resolution snapshot key and
store the original source filename for import probes. Fresh resolution and
strict casing checks still apply to each build.

Ubuntu development was the sixth failure. Its open Login modal retained BODY
focus after Electron's `sendInputEvent` sent Tab. Dispatch the key through the
existing root Chromium debugger session, following the Icons smoke that passed
earlier in that Ubuntu run. Keep the native Tab and modal-focus evidence in both
runners and the existing deadline. The four Linux/macOS release builds and
security passed on `a04b774`. Original logs and diagnostic artifacts are in
`artifacts/ci-a04b774/`. Local validation was not requested. Confirmation on the
corrected commit remains pending before the next release.

## Common smoke regression and compiler invalidation: 6f68c1f (2026-11-20)

Reviewed all jobs and all nine diagnostic artifacts from release `44772098435`
and validate `44772097935`. Seven failures share the identical Login state:
Popup open/modal, document focused, active element BODY. The preceding smoke
change deliberately hands focus to the IDE and back to Preview, which can clear
the dialog's remembered active element. The smoke now sends one native Tab after
that handoff and requires Chromium's modal navigation to enter the dialog under
the existing focus deadline. No input is selected by script to satisfy the
assertion. Both real runners require the new keyboard-focus marker alongside all
existing Login geometry, transition, modal, focus and mobile evidence.

Intel separately stops in Page-title F9: semantic phases span about 27 seconds.
Source review found unconditional `hasInvalidatedResolutions` and manual semantic
builder resets. Replace both with TypeScript's dependency invalidation and fresh
per-request module-resolution caches. Compare each preceding import's current
resolution identity, including unresolved imports; preserve conservative
triple-slash invalidation, current source hashing, separate package options and
complete diagnostic collection. Keep snapshots for current-program files only,
including empty import maps; release the previous builder capture after construction.
This supersedes the earlier wrapper/declaration reset strategies.

All six portable suites and security passed for the original SHA. These source
corrections were reviewed but no local tests, typecheck, lint, formatting checks,
builds or smokes were requested or run. Native hosted confirmation and measured
Intel improvement remain pending; do not label the release verified until those
checks pass. Original logs, ZIPs, extracted snapshots, metadata and analysis:
`artifacts/ci-6f68c1f/`. Deadlines, renderer health, strictness, worker count and
publication permissions remain unchanged.

## v0.0.39 Windows development Login focus (2026-11-20)

Inspected tag-SHA `e61092a`: release run `44767311104` passed all six native
builds/portable suites, assembly and publication; v0.0.39 is published. Security
and Linux quality passed, but Windows quality in validate `44767310890` failed
the development Login smoke with `Popup is not modal or lacks focus`. The process
exit code was zero; required workflow evidence correctly rejected the run.

The smoke established Preview iframe focus only after its earlier modal/focus
assertion. Move that existing real frame-focus preparation before both Popup
and Edit checks, including cross-process focus emulation. Keep owned-session
cleanup in finally around both checks and retain all geometry, transitions,
modal, recovery, focus, mobile and evidence requirements. Failure details now
distinguish modality, document focus and the active element without field values.
The original message did not distinguish modality from focus, so hosted proof of
this correction remains pending. No local validation was requested or run.
Original job log, artifact, metadata and report: `artifacts/ci-v0.0.39/`.
No release, tag, version, publication or CI gate was changed.

## Remaining Intel repair after 25eda27 (2026-11-20)

Inspected release `44755230374`, validate `44755230393`, the sole failed Intel
job and both diagnostic artifacts. Windows/Linux quality, security, all six
portable suites and the other five build jobs passed. Intel now reaches Icons
F9; semantic checking spans about 9.3 seconds and bundling starts at 9,537 ms,
exhausting the unchanged ten-second readiness wait. Runtime-category timings
confirm a complete runtime pass after the generated page wrapper changed.

The preceding reset predicate was too broad. Preserve full semantic resets for
root-list/virtual declaration changes (including typed page parameters), while
ordinary `.generated.ts` module changes use TypeScript's affected-file dependency
invalidation. Every build still collects current complete-program diagnostics;
strictness, module resolution, syntax reuse, single-graph retention, deadlines
and smoke assertions are unchanged. This supersedes wrapper reset guidance in
the earlier entry. Original logs, both ZIPs, extracted samples, metadata and report
are in `artifacts/ci-25eda27/`. No local validation was requested or run; measured
Intel improvement and a final native hosted pass remain pending.

## Follow-up repairs for ef60767 (2026-11-20)

Inspected every job in release `44751739125` and validate `44751738790` and
downloaded all three diagnostic artifacts. All six portable suites, five native
builds, Linux quality and security passed. Windows now fails a Login assertion
after the mode-switch transitions, measuring `14.1316px` instead of the required
`14px`. The existing smoke waits for finite panel animations under its original
frame deadline, retaining exact geometry, saved-style and focus checks.

Intel now fails the first Page-title F9 after parameter declarations change:
semantic checking takes 18,236 ms and compilation exceeds 21 seconds. Source
inspection identifies incremental declaration-shape propagation as avoidable
work when generated public contracts change; native sampling did not identify
an exclusive hot function. Reset semantic builder state on root-list or generated
wrapper/declaration changes while retaining exact-content syntax reuse and full
strict checking. Stable contracts keep affected-file diagnostics. The temporary
old-builder capture is still released and only the latest graph is retained.
No deadlines, assertions, compiler strictness or worker limits changed. Original
logs/artifacts and the report are in `artifacts/ci-ef60767/`. No local tests or
validation were requested or run. A fresh native hosted pass and measured
performance evidence remain required; prior performance changes were insufficient.

## Hosted smoke timeouts after ccfeeca (2026-11-20)

Inspected the two remaining failed jobs and all three diagnostic artifacts from
release `44747459185` and validate `44747459264`. The earlier typecheck/IPC repairs
passed: all six portable suites, Linux quality and five native build jobs are
green. Intel's reusable Menu Preview compiled in 21.5 seconds (17.9 seconds in
semantic diagnostics), exceeding its existing wait. Native process samples show
busy main/compiler/compositor processes, but no usable stacks to identify the
exclusive semantic hot path. Windows development exhausted its global 120 seconds
after API Client Designer, with two ten-second Rust inspection attempts earlier.
Do not attribute this failure to Popup; its workflow had not started.

Reuse a separate fixture compiler across RestGO, API Client and Popup compilations,
retaining only its latest graph and keeping live Preview/Codex review isolation.
Clear the service on child failure and terminate it at IDE shutdown. Limit hidden
smoke compositor delivery to 30 fps while retaining real animation frames and
presented screenshots; record the actual rate. Log API Client browser compilation
start/finish to identify the next phase if the runner still exhausts its budget.
Keep every deadline, native probe and existing evidence assertion. No local tests,
smokes, typecheck, lint, formatting checks or builds were requested or run. These
changes need fresh native hosted confirmation; their performance gain and the
precise Intel semantic hot path remain unverified. Original logs/artifacts and
analysis are in `artifacts/ci-ccfeeca/`.

## Hosted CI repairs for d1cd89f (2026-11-20)

Inspected every failed job in release run `44743343376` and validate run
`44743343463`, plus all six portable-test artifacts. All eight typecheck stops
share the invalid proposal diagnostic `category` access; proposal diagnostics
already contain only blocking errors from main-process review. Preserve bounded
feedback by removing that redundant filter. All six native portable suites fail
the same 15 IPC cases because their Electron mock lacks `app.getPath`, now needed
when Codex history initializes. The existing fixture now supplies an isolated
temporary user-data directory per case, with cleanup and all assertions retained.
Applied repository formatting to the commit's source additions. Original logs,
ZIPs, extracted artifacts, job metadata and analysis are in `artifacts/ci-d1cd89f/`.
Security passed for the original SHA; packaging and smokes never ran. No local
tests or validation commands were requested or run. A fresh hosted pass of the
corrected final SHA remains pending; these edits do not establish release readiness.

## Codex IDE and project identity (2026-11-20)

Separated the WebRAD IDE identity from the current application's Project Model
name. Authoring instructions explicitly forbid inferring a project name from
the IDE brand, assistant label, page name or earlier assistant guesses. Every
full or incremental request includes a small current project ID/name header,
even when the larger project context is unchanged. Missing names use neutral
wording. Existing history remains intact; current identity supersedes incorrect
earlier replies. No tests, smokes, typecheck, lint or builds were requested or run.

## Persistent Codex conversations and incremental context (2026-11-20)

Implemented versioned local conversation/draft persistence through trusted,
validated main/preload IPC and serialized atomic writes outside project files.
Restored messages retain text and decisions; stale executable proposals are not
restored. Same-conversation/model requests reuse bounded ephemeral threads and
send changed context sections rather than repeating the full catalog, runtime
declarations and project snapshot. Cold/reconnected threads receive a full
current snapshot and a bounded textual handoff; proposal JSON and full compiler
diagnostics are no longer repeated. Threads rotate after eight turns and the
cache retains at most eight threads. Actual input character counts appear in
progress. See `docs/codex.md` for the version-1 format, limits and billing caveats.
No tests, smokes, typecheck, lint, formatting checks or builds were requested or
run for this change; earlier validation results below cover the prior checkout.

## Full local validation (2026-11-20)

The requested full Windows battery passed, including Chrome browser coverage,
242 portable test files / 1,815 tests, strict typecheck, lint, formatting,
icon/generated-source checks and Windows x64 packaging. All 15 Electron flows
passed: development and packaged standard, updates, resources, packages, deploy
and Native Build UI/export, plus debugger, Report Builder and native viewport.
The production dependency audit found zero vulnerabilities. Logs, failed-attempt
diagnostics and the final report are under `artifacts/validation-2026-11-19/`
and `artifacts/smoke/`. No release or installer was generated. Linux/macOS,
hosted CI, real update installation and live Codex authentication/inference were
not validated. The host used Node 26.13.0 and npm 12.2.0; npm is below the declared
12.2.1 minimum, so this does not certify the prescribed release toolchain. Initial
strict typechecking found an unregistered Codex context icon and an outdated
ProjectController test bridge. Use the registered `file-code` icon and include
the typed application chrome bridge in the fixture. Corrected the activity
indicator's progress timestamp without effect-driven synchronous state updates,
and formatted the files rejected by the repository formatting gate. Browser
style parity now gives the fluid Default canvas the same logical viewport width
as compiled Preview at each zoom. The page-title smoke fixture uses the current
shell save-state attribute instead of the removed toolbar, resolving its stalled
mock-clock polling. Both focused regression files pass.

The first complete portable run passed 241 files and exposed 44 stale IDE
integration interactions. All 51 IDE integration tests now pass using native
bridge commands, current workspace navigation and document-specific selectors;
Designer Undo is exercised with Design visible. The Electron smoke exposed a
real Alt menu defect: cancelling the press consumed the release, so only the
release is now cancelled. Codex panel geometry runs after opening a document,
and automated workflows explicitly disable local Codex executable discovery.
This keeps UI evidence independent of installed accounts, background provider
processes and network access. RestGo navigation uses Project Explorer instead
of the removed document close button. The icon audit recognizes the bundled
OpenAI brand separately from Lucide. Preview recovery expects only the restored
document to remain dirty until Save because F9 saved the invalid source before
compilation; exact source restoration and clean indicators after Save passed.

## Update feedback in the activity bar (2026-11-19)

Connected the existing Update indicator and action to the activity bar, directly
above Project Settings after the flexible spacer. The download icon appears only
for confirmed updates and their download/install states, with an accent dot for
available/ready updates and native version/progress tooltips. The existing save
guard and installation dialog remain in use. The Electron update interaction now
requires the rendered icon geometry, placement, tooltip and notification dot while
retaining its existing evidence markers. Validation was not requested or run;
rendered appearance and update installation remain unverified.

## Plain chat author labels (2026-11-19)

Removed the icon beside message author names, keeping the plain Codex label.
Activity-bar, panel header and welcome icons retain their current appearance.
Validation was not requested or run.

## OpenAI icon optical sizing (2026-11-19)

Reduced the bundled icon's internal viewport padding to enlarge its visible
artwork by about 23% over the original size, including a further 8% increase
from the previous adjustment, without changing button or SVG box dimensions. The existing
Electron panel interaction requires the adjusted viewport. Validation was not
requested or run; rendered proportions remain unverified.

## OpenAI assistant icon (2026-11-19)

Replaced robot icons in the activity bar, chat header, welcome and assistant
messages with a bundled OpenAI Blossom SVG from the official ChatGPT favicon.
The shared IDE icon renderer distinguishes brand artwork from Lucide metadata.
The existing Electron panel interaction now requires OpenAI brand markers.
Validation was not requested or run; rendered appearance remains unverified.

## Simplify chat activity (2026-11-19)

Removed the Connect, Prepare proposal and Review TypeScript stage checklist
from chat activity. The working indicator, elapsed time, provider status,
quiet-period notice and cancellation remain available. Removed unused stage
styles. Validation was not requested or run.

## Official documentation reference for Codex (2026-11-19)

Added https://webrad.atentor.com/docs to the assistant's authoring instructions
as the official documentation and examples reference. The instructions distinguish
knowing the URL from having read its contents. Existing typed API context and
connection permissions remain unchanged. Validation was not requested or run.

## Remove the project context disclosure (2026-11-19)

Removed the chat's Project context disclosure and its inventory/coverage copy.
Project context collection and request behavior remain unchanged. The existing
Electron interaction now requires the removed disclosure to be absent while
retaining the other panel interactions. Validation was not requested or run.

## Usage reset hints (2026-11-19)

Moved each reported quota reset timestamp to a native tooltip on its usage
window, removing the extra line below the bars. Missing or invalid reset dates
produce no tooltip. The existing Electron interaction requires the absence of
the old reset row. Validation was not requested or run.

## Minimal Codex chat styling (2026-11-19)

Simplified the chat with unboxed suggestion rows and activity, quieter robot
identity icons, right-aligned user bubbles and borderless assistant turns.
Proposal review keeps a subtle outline; the composer uses a single focused
outline, wrapping controls and a round send action. Context and reported usage
remain accessible with less footer chrome. Theme tokens and keyboard focus
indicators remain in use. The existing Electron panel interaction now checks
the composer, suggestion and header icon styling. Validation was not requested
or run; rendered appearance remains unverified.

## Codex activity icon in the upper group (2026-11-19)

Moved the Codex assistant action immediately below RestGo, before the flexible
activity-bar spacer. Settings and Output remain at the bottom. The existing
Electron Codex panel interaction now requires the upper-group order and rendered
placement. The action uses the Lucide `bot` robot-face icon instead of sparkles;
the same interaction requires its SVG identifier. Validation was not requested or run.

## Button palette icon (2026-11-19)

Button now uses Lucide `square-mouse-pointer`, showing a clickable control
instead of an empty square. Central registry metadata keeps component surfaces
consistent. The existing container palette smoke interaction also requires this
Button icon. Validation was not requested or run.

## Distinct Panel and Group icons (2026-11-19)

Panel now uses Lucide `panel-top` to depict a framed container; Group uses
`group` to depict multiple elements inside grouping corners. Both icons come
from central registry metadata, keeping palette and other component surfaces
consistent. The existing Panel Electron palette interaction now requires both
icons. Validation was not requested or run; rendered appearance is unverified.

## Match activity rail and sidebar backgrounds (2026-11-19)

The activity rail background now references the panel background in both themes,
matching the adjacent sidebar and Inspector. The existing Electron theme smoke
also compares the rail color with the sidebar color. Validation was not requested
or run; rendered colors remain unverified.

## Sidebar tab appearance (2026-11-19)

Builder/Responsive and Visual/Interaction now use the same joined tab appearance
as Design/Code: 32px tabs with rounded top corners, square bottom corners, shared
edges and an accent along the selected tab's top. The selected background and
bottom border match their panel content. The Project Explorer toggle remains a
separate centered icon. The existing Electron document-view geometry interaction
also checks both sidebar tab pairs. Validation was not requested or run.

## Align editor and Inspector header borders (2026-11-19)

The editor view row and Inspector selection row now share the same 36px header
height, including the Inspector layout with integration warnings. This removes
the former 2px vertical step at their horizontal borders. The existing Electron
document-view geometry interaction now requires aligned header tops/bottoms and
matching bottom borders. Validation was not requested or run; rendered alignment
has not been verified.

## Remove the main toolbar (2026-11-19)

Removed the entire Beta/Web/current-document/action row and its shell slot and
styles. The workbench now starts directly below the window title bar. Project,
history, build and debug commands remain available through menus and shortcuts;
Preview remains first in the activity bar. Explorer opens documents, and Design/
Code retains document dirty dots. Save/pending state and issue counts remain
observable as shell data attributes for existing smoke synchronization.
Existing Electron interactions and integration fixtures now use the remaining
controls and assert toolbar absence and the reclaimed geometry. No tests, smokes,
builds or other validation were requested or run.

## Preview first in the activity bar (2026-11-19)

Moved Preview from the top toolbar to the first activity bar position, above
Project Explorer. It retains the existing run command, F9 shortcut and availability
conditions, with a building tooltip and busy state. The existing Electron shell
interaction checks its first position, toolbar absence and disabled welcome state;
existing Preview click interactions keep the accessible action label. No validation
was requested or run.

## Unsaved change dots (2026-11-19)

Project Controller now compares each document's model and authored source against
the normalized load/last successfully saved baseline, using stable IDs and content
comparison independent of object key order. Pages, reusable components, menus,
models, units and assets no longer inherit the project's global dirty flag. Styles
tracks its catalog and theme settings separately. Explorer uses the complete dirty
ID set, including closed documents; tabs and Design/Code use the same state.
Returning content to the saved version clears its dot. Load, successful Save/Save
As and project close reset the baseline; failed or stale saves cannot clear it.

The existing Electron Preview error-recovery interaction now requires a clean
baseline, only index marked after a native Monaco edit, clean unrelated files and
no document dots after restoring the source or saving. Existing geometry evidence
still checks 8px dots and Explorer/tab agreement for open documents. Validation
was not requested or run.

Generic document, save-status and view icon sizing now excludes unsaved dots,
allowing their shared 8px dimensions to apply in every location. The existing
Electron view interaction checks computed and rendered 8px dimensions for all
visible document, toolbar and view dots. No validation was requested or run.

Unsaved documents use a filled Lucide circle instead of the document asterisk
and toolbar pencil. Design and Code retain their icons and show the same dot
while the active document is dirty. Saved documents hide their dots; the toolbar
retains its existing saved state and pending-edit semantics. Validation was not
requested or run.

## Bug reports in Help (2026-11-19)

Removed the toolbar bug-report button and moved its GitHub Issues action to
Help > Report a bug. The existing Electron interaction checks toolbar absence,
the available Help action and its browser destination, retaining Beta evidence.
Validation was not requested or run.

## Compact integrated window title bar (2026-11-19)

Title bar menu hover and open states use square corners. The existing shell smoke
requires zero radius on all four corners. Validation was not requested or run.

The IDE uses one 32px draggable title bar with its application icon, existing
application menus. The centered project/application caption has been removed at
the user's request; the unused background remains draggable. Windows/Linux retain native window controls
through Electron's overlay and reserve their reported area; macOS keeps native
traffic lights and the system application menu. Native submenus reuse the central
menu definitions and accelerators, with a trusted, validated preload bridge for
popup coordinates and theme synchronization. Alt focuses the menu; arrows navigate
its headings. F10 retains its debugger meaning. Preview keeps the window controls
and removes the IDE menu headings while preserving its full remaining viewport.

Existing Electron shell/Preview interactions and both runners now require compact
geometry, native-controls clearance, native submenu opening/dismissal and keyboard
access. Existing typed fixtures were updated for the bridge. No tests, smokes,
builds or rendered visual checks were requested or run.

## Document view tab appearance (2026-11-19)

Design and Code retain their centered placement and existing navigation, with
adjacent bordered tabs, rounded top corners and an accent along the selected
tab's top edge. The selected surface joins the editor background at the bottom.
The existing Electron navigation smoke now checks tab geometry and selected
surface styling. No validation commands or rendered visual checks were requested
or run.

## Workbench divider release and focus (2026-11-19)

Pointer resizing no longer forces focus onto the divider. Completing or
cancelling a pointer gesture clears any focus still on that divider, releases
capture and removes the resize shield. Native keyboard focus and arrow-key
resizing remain available outside pointer gestures. Window capture listeners
handle pointer release/cancellation outside the divider; movement with no held
buttons also ends a gesture whose release was missed outside the window.

The existing Electron dock interaction now requires no active/focused divider
after release and unchanged dimensions after moving away without a held button.
Its evidence marker records those assertions. No tests, smokes, builds or other
validation commands were requested or run; completion records source review.

## Smooth workbench dock resizing (2026-11-17)

Left, right (Inspector/Codex) and Output divider drags now coalesce pointer input
into one layout update per animation frame. Release coordinates are applied even
when the last frame has not run. Pointer cancellation, lost capture, window blur,
hidden documents and shell/panel teardown clear capture and pending frames.

Default canvas width follows the dock through CSS at the current zoom. During a
drag, responsive component projection, fit-content scans (including reusable
definitions) and selection geometry measurements wait until release. Selection
overlays are hidden during the gesture; a transient input shield preserves the
resize cursor and prevents embedded content from intercepting the pointer.
Fixed viewport presets and content-sized roots retain their sizing contracts.
Panel dimensions remain ephemeral IDE state, outside the Project Model.

The existing keyboard interaction remains. Both Electron smoke runners now
require native drags of all three docks, actual intermediate panel/canvas
geometry, deferred responsive projection, final-coordinate handling and size
restoration. The existing cancellation unit case was adapted to frame scheduling.
Only source and diff review were performed; no tests, smokes, typecheck, lint,
formatting, builds, packaging or frame-time measurements were requested or run.

## Codex quota and live activity (2026-11-17)

The chat footer displays provider-reported used percentages for explicit 300-
and 10080-minute quota windows, reset times and unavailable/stale states. A
narrow usage bridge reads account/rateLimits/read, refreshing canonical snapshots
on sparse account/rateLimits/updated notifications, account changes, request
transitions and every minute while the panel is open. Quota refresh failures do
not prevent authoring or infer account entitlement from remaining percentages.

Generation now forwards throttled activity from actual turn/reasoning/message
events without exposing reasoning text or partial structured JSON. The panel
shows connection/proposal/review stages, elapsed time, streamed character counts
and a quiet-period explanation with the existing Stop action. No simulated
completion percentage or invented work is shown. The existing panel smoke now
requires two visible footer quota tracks. No tests, builds, smokes, sign-in or
live quota/inference requests were run; protocol fields were reviewed against
the locally generated app-server declarations.

## Conversation action icons (2026-11-17)

Replaced unsupported history/trash-2 IDs, which projected as fallback stars,
with registered messages-square and trash artwork. The existing panel smoke
checks the resolved SVG IDs for both actions. No validation was requested or run.

## Codex conversation list (2026-11-17)

New conversation now retains the preceding conversation instead of clearing it.
The header history control lists project-scoped chats with titles, timestamps,
message counts and the selected chat. Users can reopen or delete a conversation;
each retains its own draft and AI follow-up context. Switching and deletion are
blocked during active requests. History stays in IDE session memory, including
project close/reopen, and is not persisted across application restarts. Each
project permits up to 100 chats; existing message/context limits still apply.
No tests, builds or smokes were requested or run.

## Codex header alignment (2026-11-17)

Aligned the Codex header's 36px border-box height with the editor view tabs so
their bottom dividers form a continuous line. The existing Electron panel smoke
now checks divider alignment within one CSS pixel. No validation was requested
or run.

## Codex Sol, project context and reliability (2026-11-17)

Added GPT-6.1 Sol alongside Terra through the actual app-server catalog, retaining
the reasoning levels returned for each model and explicit unavailable saved
choices. Hardened generation ownership, cancellation, stream/protocol failures,
login overlap, connection replacement and atomic preference persistence.

Requests now include the project-wide document/source inventory and bounded
read-only context from other pages, reusables, menus, Models and Units, with
import prioritization and explicit full/outline/omitted coverage. Context also
includes native instance/navigation contracts, themes, dependencies, API
configuration and asset metadata. Source-only AST snapshots mask recognizable
credential literals; environment values and asset bodies are excluded. No
project format or browser runtime dependency changes are required.

Invalid plans remain reviewable with actionable diagnostics. A separate local
Recheck operation reruns preparation and strict TypeScript review without a
model call; its utility process supports cancellation and a two-minute deadline.
The panel retains drafts on failures, scopes bounded conversation memory by
project folder/ID, rejects late responses and exposes actual context coverage.
Proposal application, AST edits and undo guards are strengthened, with smoke
interactions kept aligned with the panel controls.

Completion here records source implementation and review only. No tests,
typecheck, lint, formatting, builds, smokes, sign-in or live inference were
requested or run. No claim of universal bug prevention or release readiness
is made.

## Codex scalar property decoding (2026-11-16)

The proposal adapter previously parsed every `valueJson` string as JSON, so a
valid literal enum such as `center` failed with an uncaught SyntaxError before
Registry/type review. Property decoding now follows Registry metadata: text,
enum, icon, color and reference properties accept literal or JSON-encoded
strings. Numeric-looking captions remain strings; nullable component references
retain their existing null behavior. Numbers, booleans, lists and structured
configuration still require JSON. All resulting values continue through the
existing property, model, Registry and strict TypeScript checks.

Malformed structured values now identify the affected component/property or
style instead of leaking a JSON parser exception. Prompt/schema descriptions
explain the scalar/structured distinction, and renderer error normalization
removes the Electron invocation wrapper for standard error subclasses as well
as Error. The operation contract and existing conversation/proposal shapes are
preserved. No tests, smokes, builds or validation commands were requested or run.

## Internal paint metadata in Codex review and compilation (2026-11-16)

The Designer and Codex color-edit commands persist `webradPaintOverrides` to
preserve explicit instance paint over a selected Style. Registry validation
previously rejected that internal field as an unregistered public property,
blocking Codex proposals and ordinary Preview compilation for affected pages.

The Component Registry now describes persisted internal properties separately
from public Inspector/runtime authoring metadata. The shared compiler validator
accepts the paint marker only on visual components, as a unique list containing
only `backgroundColor`, `color` and `borderColor`. Unknown properties and invalid
marker values still fail validation. Codex receives public component properties
without these internal fields in the active document context. Existing style
reset, rendering, serialization and undo behavior remain intact. No tests,
typecheck, lint, formatting, builds or smokes were requested or run.

## Codex startup manifest import (2026-11-16)

Corrected the Codex connection's version import to `../../../package.json`,
matching the existing main-process manifest import. The previous path resolved
outside the repository to the missing `C:\GitHub\package.json`, preventing the
main target from being emitted. The reported Electron dialog and existing
`.vite/build` contents showed the absent `main.cjs`; the correctly configured
package entry and Forge output naming remain intact. No builds, startup smokes,
tests or validation commands were requested or run. A fresh normal development
start is still needed to regenerate the main bundle and confirm startup.

## Codex native authoring integration (2026-11-16)

Added a resizable Codex sidebar with browser-based ChatGPT sign-in, GPT-6.1 Terra
model discovery and the reasoning levels returned by Codex. The IDE owns an
isolated app-server profile and stdio connection; credentials remain under
Codex management. The renderer receives a narrow validated preload bridge.

Requests include the active visual document, selection, authored TypeScript,
native component metadata, public runtime declarations, styles and recent
conversation. Common credential/configuration fields are omitted from model
context. The agent has no environment, project filesystem or tool execution.
Structured proposals support existing pages, reusable documents and menus:
component insertion/removal, registered properties and responsive layout,
native styles, real events and AST-based instance-method edits.

Proposals are checked against the Project Model, Registry and the shared strict
TypeScript compiler in a separate owned utility process, without bundling or
writing files. Proposed event bindings use the Inspector's actual generated
signatures in a temporary virtual source to check method existence and types.
Additional checks reject type escapes, inferred any, DOM objects
and embedded-HTML authoring in new methods. Users inspect changes and source
before applying one reversible Designer history entry. Revision checks reject
stale proposals; undo retains unrelated edits and refuses conflicting source or
style changes. Project documents, authored code and styles use the normal save.

Updated the existing Electron smoke flow and development/packaged evidence to
exercise panel navigation, model/reasoning controls, suggestions, connection
settings, geometry and closing. Existing bridge fixtures include a disconnected
Codex surface. No tests, smokes, builds, lint, formatting or typecheck commands
were requested or run. Account sign-in, model inference and rendered appearance
still require execution evidence. See [Codex integration](docs/codex.md).

## Windows development smoke Popup rendering (2026-11-14)

At efe20a6c5ea3fdcc271bec93ece27d563d5a63e3, release run 43653046776
passed all six builds, portable jobs and assembly, confirming the macOS color
picker correction. Security and Linux validation passed. Windows validation
run 43653046857 reached its 120-second development smoke deadline after API
Client evidence, leaving the final Popup/theme checks incomplete. The successful
packaged Windows run spent another 8.6 seconds on that final segment.

The Popup fixture's hidden BrowserWindow now uses offscreen rendering and disables
background throttling, matching the main smoke window and keeping its real frame
waits active. Phase timing logs distinguish compilation, loading, frames, layout,
themes and reload. The original log does not isolate the active Popup subphase.
Keep the existing deadline, assertions, compiler isolation and renderer health
checks. Evidence is retained under `artifacts/commit-review-efe20a6/`. No local
validation was requested or run; fresh hosted confirmation remains pending.

## macOS native color picker smoke (2026-11-14)

Release run 43636456438 at c8c32caf68e3d5b0edb8114e41e395cc757488b6
failed both macOS packaged smokes after opening the native color picker. The
smoke used a raw CDP Cmd+A event to select the existing opacity percentage.
Chromium requires native edit-command translation for that macOS shortcut;
its popup rejects percentages outside 0-100. The interaction now selects the
percentage with Home and Shift+End, using Blink's shared key bindings, before
typing 50. It retains the real popup, canvas alpha, Inspector, geometry, undo
and style-reset assertions and the existing deadline. Failure diagnostics record
the picker and Inspector values, open state, canvas color and focus, preserving
the original error. Original logs and verified artifacts are retained under
`artifacts/commit-review-c8c32ca/`. No local validation was requested or run.
Both native macOS jobs passed at efe20a6 in release run 43653046776.
The inspected commit finished with validate, security, all six portable jobs and
the four Windows/Linux builds passing; only the two macOS packaged smokes failed.

## Full local validation (2026-11-14)

Fixed Inspector text and number draft synchronization to update refs in a layout
effect rather than during render, corrected the six files reported by Prettier,
and synchronized generated runtime sources. Updated existing integration and
Electron interactions to focus or confirm Inspector drafts before leaving their
fields. The style-reset interaction creates a temporary page style through the
UI when the fixture has none, undoes its edits and removes that style. Alpha
color assertions use Chromium's serialization of the expected hex color.

Windows x64 validation passed all 1,815 tests across 242 files with Chrome enabled
and no skipped tests, plus packaging and complete development/packaged renderer
smokes. All 14 Electron smoke runs passed: seven development variants, six
packaged variants and Report Builder. Logs and supplementary results are under
`artifacts/local-validation-2026-11-14/`.
These local results do not certify hosted CI, other platforms, live providers,
or installation of a real update.

## Reset instance overrides when choosing a Style

Choosing a component Style clears its instance visual properties, including
Inspector colors, paint override markers, background images, margins, wrapping
and image fitting. The selected style supplies the appearance and the Inspector
projects its compatible base values for the active theme. One undo restores both
the prior Style and its instance customizations; redo reapplies the reset. The
shared command covers pages, reusable documents, menus and multi-selection.
Updated the existing Electron interaction and required evidence. Validation was
not requested or run.

## Beta indicator placement

The Beta indicator appears first in the toolbar, before Web. The existing
Electron toolbar interaction checks its position; validation was not requested
or run.

## Project Settings navigation

Project Settings is at the bottom of the activity bar, immediately above Output.
The existing Electron settings smoke checks the placement before opening it;
validation was not requested or run.

## Color transparency

The shared color editor puts opacity inside Chromium's native color picker and
preserves alpha in component colors, themes, styles, gradients and scrollbars.
The IDE window enables Chromium's specific experimental color-input feature;
the Inspector color row retains its original swatch, immediate text input and
theme button. Restoring the original text input removes the duplicate sibling
React keys that could leave extra swatches after edits. Other native color
inputs retain their existing opaque behavior. Explicit Inspector paint edits
override the selected component's shared style in both
Designer and browser runtime. Updated Electron smoke interactions; validation
was not requested or run.

## Designer selection in the element tree

Selecting a Designer component opens Builder and reveals the primary selection in
the element tree, including collapsed ancestors, filtered items and repeated
selection. The tree scrolls independently and keeps keyboard focus in the
Designer. Updated the Electron workspace smoke interaction; validation was not
requested or run.

## Inspector editing responsiveness

Inspector string and numeric fields keep local drafts while typing and
apply them on blur, confirmation or a 600 ms pause. Numeric incomplete drafts,
mixed selections, Escape and explicit project saves retain their draft behavior;
color text fields and other numeric editors keep their original immediate
updates. Updated existing Inspector expectations and the real Designer smoke
to cover canvas updates and undo. Validation was not requested or run.

## macOS Intel release diagnosis: c133ee2

Release run 43607366437 failed the packaged Menu Interaction Preview wait.
Validate, security, all six portable jobs and the other five release builds
passed. The ten-second wait included about 3.8 seconds before compilation
started; semantic diagnostics had run for about 5.9 seconds at termination.
The seven-second semantic sampling threshold therefore produced no native
diagnostics. Sampling now starts after three seconds, as it already did for
bundling, so a subsequent native run can identify the slow operation. This
repairs missing diagnostic evidence; the Preview performance failure remains
unresolved. A retry of the failed job was rejected by GitHub with HTTP 403
(`Resource not accessible by integration`). Local validation was not requested
or run. Preserve all smoke deadlines, assertions and exact-commit native gates.

## Full test battery: 2026-11-14

Added the Line component to the Aurora example and updated the image resampling
browser fixture for borderless default images. The Data Grid and Repeating Group
smokes now undo their generated Monaco edits and verify exact fixture restoration.
Windows x64 validation passed 1,815 portable tests with Chrome enabled, and all
15 development, packaged, and specialized Electron smoke flows passed. This
working-tree evidence does not establish hosted platform gates or a real update
installation.

## Repeating Group calculated components

Added a context-only `OnCalcRow` interaction for visual row descendants. Each
physical component receives its typed row after bindings, with a typed
`setValue` shortcut where the Registry identifies a primary scalar property.
Row refresh, binding changes, nested scopes, and disposal retain independent
instances and do not change source data. Updated the real Inspector smoke
contract and embedded runtime sources; validation was not requested or run.

## Data Grid calculated cells

Added a synchronous, typed `OnCalcCell` interaction with zero-based row and
column indexes, source-row access, and `setValue` for bound or unbound columns.
Calculated presentation applies to every cell kind without mutating API data;
cell clicks retain the original value and expose the displayed input separately.
Updated the Inspector smoke contract and embedded runtime sources. Validation
was not requested or run.

## Line component

Added a model-backed Line with horizontal and vertical orientation, optional
centered text and icon, shared visual styles, a browser runtime class, Monaco
types, and Designer and compiled Preview projections. Documented its persisted
properties and updated existing component and Styles smoke contracts. Embedded
runtime sources were synchronized; validation was not requested or run.

## Menu item identifiers

New menu items derive unique, readable identifiers from their labels while the
configuration is being edited. Saved identifiers remain stable, and the ID field
selects its value on focus for copying. Validation was not requested or run.

## GitHub Actions formatting correction

The latest validation and release verification stopped at formatting for the
component view and runtime renderer. Both files are formatted and the embedded
runtime sources are synchronized. Local validation was not requested or run;
packaging and smoke steps require a new hosted run.

## Label fit-content text height

Labels with automatic height reserve space when their font exceeds the styled
line height, avoiding clipped accents and descenders. The Designer and runtime
share the same rule. Runtime sources are synchronized; no validation was requested
or run.

## Image object fit precedence

Image object fit can follow its linked style or override it explicitly in the
Designer and runtime. Runtime sources are synchronized; no validation was
requested or run.

## Image default border

Images no longer receive a default dashed border when no style is assigned;
project styles can still define their own borders. Runtime sources are
synchronized; no validation was requested or run.

## Full test battery corrections

Flow insertion excludes floating components when determining visual order.
Layout tests reflect padding on positioned containers and their content bounds.
Windows validation passed: the full validate script, 1,772 portable tests
(43 skipped), and development, packaged, and simulated update smokes.

## Designer movement inside containers

Movement constraints now allow unconstrained fit-content parents to grow with
their children, and preserve the starting position when existing content
overflows a parent. A zero-size intrinsic child host falls back to its rendered
container for movement geometry. Flow reordering groups wrapped tracks by their
visual overlap and sorts items along the flow axis, including mixed child sizes
and alignment. No validation was requested or run.

## Page background coverage

Mounted pages extend their background behind the viewport when their content
does not fill it. The background layer leaves fit-content dimensions and child
layout unchanged. Runtime sources are synchronized; no validation was requested
or run.

## Padding for positioned containers

Fixed and align-to-parent containers project their children relative to the
padded content area, including stretch and centered or end anchors. Designer
insertion and movement use the same content origin and available bounds, while
fit-content measurement includes the container padding. Saved child coordinates
remain unchanged. Runtime source generation is synchronized; no validation was
requested or run.

## Designer fit-content for empty containers

The Designer now measures fit-content axes for empty registered containers as
well as populated ones. Empty containers in reusable definitions also mount
their structural child host, so their padding, borders and minimum constraints
participate in the same measurement as page containers. These measurements
remain transient and do not change saved bounds. No validation was requested or
run.

Fit-content containers inside rows and columns also use their measured main-axis
size as the flex basis in Designer and runtime. This lets the surrounding flow
reserve the child envelope instead of leaving descendants outside a collapsed
container. Runtime source generation is kept in sync. This correction has not
been validated.

## Tagged release v0.0.33: macOS Intel Icons F9

Tag `v0.0.33` at `3dc91f391e5bffe79030c4bbb06dabed0ef7c046` failed the
packaged Intel Icons F9 wait in release run 42598962327. Source generation and
program construction completed, but semantic diagnostics remained active at
the existing ten-second deadline. The exact commit passed the earlier main
verification, including Intel's Icons Preview, so this is an intermittent
timing failure rather than evidence that tag builds use a different compiler.

The smoke's independent RestGO fixture compiles between the last normal Preview
and Icons using the live compiler service, replacing its single retained graph.
The RestGO, API Client and Popup fixture compilations now use short-lived owned
compiler processes, retaining the real open project's graph and complete
diagnostics. macOS capture failures now record exit details and attempt a
direct-child compiler sample if listing the process tree fails. This removes an
identified source of graph churn, but the failed native sample did not reveal the
underlying hot operation; native verification is needed before calling the
timeout fixed. Original logs, project, screenshots and compiler artifacts are
under `artifacts/release-review-v0.0.33/`. No local validation was requested or
run. Preserve the existing deadlines, evidence and exact-commit release gates.

## Icons F9 semantic timeout: f8ea9a6

At `f8ea9a6b8757a4a3e2874b34313542f488a385c2`, validate, security, all six
portable jobs and five release builds passed. Release run 42557774085 failed
the Intel packaged smoke at the existing ten-second Icons F9 wait. Styles' three
presented screenshots passed and are retained. Preview remained building; its
semantic-diagnostics phase had run for at least 9,652 ms when the wait failed.
The unchanged second Preview recorded 34 ms in that phase, while other changed
Previews took 9,235 ms and 6,743 ms. The log does not identify the affected file
or signature work responsible for the timeout.

The compiler now reports slow completed affected-file categories without source
names, using the same TypeScript builder and complete whole-program diagnostics.
The macOS runner also samples the owned compiler process if semantic diagnostics
remain active for seven seconds; existing bundle sampling and all deadlines are
retained. Original logs, the project and screenshots are in
`artifacts/commit-review-f8ea9a6/`. This is diagnostic instrumentation, not a
proven performance correction. No local tests or validation were requested or
run; native final-commit evidence is needed to identify the slow work and assess
any subsequent correction.

## Styles presented-frame capture: 2026-11-09

At `15cc23ad26bb10b3b17cbbc5c1d5ce681587dbbd`, validate, security, all six
portable jobs and five release builds passed. Release run 42554329686 failed the
Intel packaged smoke with `UnknownVizError` in the first resized Styles capture,
before any interactive Preview compilation. The retained artifact contains its
original log and project; the prior cumulative deadline was not reached.

Styles and Toast now consume the shared presented-frame helper instead of
requesting a second Viz surface copy through `capturePage`. Empty-image and all
existing geometry/interaction assertions remain. Screenshots use `webrad-*.png`
names so both runners retain them on failure. Both runners additionally require
`renderer Styles presented screenshots passed:` for Toast and both editor widths.
Original logs and the verified artifact are in `artifacts/commit-review-15cc23a/`.
No local tests, typecheck, lint, builds or smokes were requested or run. Intel
capture confirmation and the complete final-commit hosted gates remain pending.

## macOS Intel cumulative smoke deadline: 640ff05

Release run 42552208596 at `640ff0535a40a5ea6fadbb14adf8cdd9079a0d74` passed
all six portable jobs and five release builds. Intel packaging passed, but its
standard packaged smoke reached the unchanged 240-second global deadline while
still progressing through API Client. Both validation jobs and security passed.
The retained smoke log records 13 Preview semantic-diagnostic passes totaling
70,780 ms; native bundle builds total 4,775 ms. Assembly and the Intel update
smoke did not run. Original logs, retained project and screenshots are in
`artifacts/commit-review-640ff05/`; the downloaded artifact matched its digest.

The compiler now uses TypeScript's semantic builder with current-content SHA-256
source versions and dependency-aware invalidation. It returns whole-program
diagnostics, retains one compatible builder, releases predecessor captures and
recomputes component-reference analysis. Existing strictness, current module
resolution, assertions, smoke deadlines and worker limits remain intact. This
targets repeated semantic work identified by the log; it is not yet a measured
native performance improvement. No tests, typecheck, lint, builds or smokes were
requested or run locally for this change. Native final-commit confirmation is
still required.

## Toolchain formatting correction: 2026-11-08

At `e2e481d5b9974bfea1704f63d6a3b9776c393aba`, the completed quality/build jobs
passed lint and then failed formatting in `apps/ide/main/package-toolchain.ts`.
Prettier was applied to that file; only the timeout error call's line wrapping
changed. Original logs are in `artifacts/commit-review-e2e481d/`. Security passed;
portable jobs and the Windows ARM build were still running at inspection. No
tests, builds or smokes were run locally for this formatting correction.

## Portable test diagnostics lint correction: 2026-11-08

Commit `bdcdeeb000ffc42de5990786ce294d4223c95382` passed all six hosted portable
test jobs and security. All six release build jobs and both validation jobs
stopped at the same lint error: `Buffer` was used without an explicit import in
`scripts/test-portability.mjs`. The script now imports it from `node:buffer`,
following the other Node scripts. Original failed job logs are retained in
`artifacts/commit-review-bdcdeeb/`. Packaging, smokes and assembly were not reached;
no workflow artifacts were available. No local validation was requested or run
for this correction; final-commit hosted verification remains outstanding.

## Release v0.0.32 test failures: 2026-11-08

Tag run 42545283231 at `2d3a7febd932edce71e3f55a75d742fe60fc5ce1` passed all
six builds, packaged/update smokes and artifact staging. The macOS Intel portable
job failed the first project IPC concurrency test's five-second deadline; its
cold module import was inside the case. Validate run 42545283302 failed three
Windows NPM integration cases after toolchain detection timed out and cached its
negative result. Linux validation and security passed. Assembly and publication
were skipped. All corresponding main verification jobs had passed on the same
commit.

Toolchain inspection now probes the external Node executable and reads NPM's
version from the manifest beside its CLI, avoiding full NPM startup/configuration
loading just to obtain a version. Unavailable results are not retained in the
cache. The IPC suite loads fresh modules in setup before each behavior deadline.
Portable test failures now retain their output and environment metadata, uploaded
by release and validate workflows. Existing deadlines, assertions, two workers
and real event-loop turns remain intact.

Original failed logs and the downloaded Intel distribution are retained in
`artifacts/release-review-v0.0.32/`; its inner ZIP and outer artifact SHA-256
matched their manifests. No local tests, typecheck, lint, formatting, builds or
smokes were requested or run for these changes. Native hosted confirmation of
the corrected commit remains outstanding.

## Release v0.0.31 packaging failure: 2026-11-08

Tag run 42530885947 at `6b8270e69523da6fab9411a136b431d3adebb29f` passed all
six portable jobs and five builds, but macOS Intel failed while copying the
Electron distribution with `TypeError: fetch failed`. The log did not identify
the URL or underlying network error, and no failure artifact was produced.
Assembly and publication were skipped; validate and security passed. The prior
non-publishing run on the same commit passed all six targets and assembly.

Forge now receives the checksums distributed with the installed Electron package,
as its installer already does. This preserves archive integrity verification and
avoids a fresh checksum download for every package, including cache hits. Scoped
Electron download diagnostics identify cache and download activity in release
logs. The failing URL was not captured, so this is a preventive correction, not
proof of the original network failure's cause. These changes have not been
validated; the final commit still requires all hosted release gates.

## Windows release battery: 2026-11-08, follow-up

On the working tree based on `9cefb90a13a4ee3e7612de22c2cab9768c96868a`,
the Payments documentation formatting was corrected. With lockfile dependencies,
Node 26.13.0, npm 12.2.1 and Chrome, `validate` passed 242 files and 1,815 tests,
source checks, typecheck, lint, formatting and Windows x64 packaging. Development,
packaged and simulated update smokes passed, along with 12 supplementary smoke
flows. The production dependency audit found no vulnerabilities; the complete
dependency audit reported 27 moderate development dependency findings. Logs are
in `artifacts/release-battery-20261108/`. Exact-commit hosted verification on all
six targets, the hosted security workflow and a real update installation remain
outstanding.

## Windows release battery: 2026-11-08

On the working tree based on `4a8f43e01b9b0c970f5cf8b98612a9f9b277f9cc`,
the grouped import tests were aligned with endpoint selection, the catalog hook
was corrected for React lint rules, and the API Client smoke was updated to
recognize request tabs with counts. The full Windows x64 validation with Chrome
passed 242 files and 1,815 tests, and development, packaged and simulated update
smokes passed. Logs are in `artifacts/release-battery-20261108/`. Native hosted
verification on the final committed SHA and actual update installation remain
outstanding.

## RestGO API Client grouped import: 2026-11-08

The import picker groups methods by endpoint slug, database, version and access
policy. At the time, one selected group imported one request, preferring GET for
a new group; the 2026-11-24 follow-up above supersedes this behavior.
Existing requests retain their selected method when reimported. Available
methods are selected inside the request editor and loaded again when reopening
the client. Switching updates the source identity and query/JSON inputs while
preserving request IDs, names and shared primitive values; the previous method's
response contract is cleared. Authentication modes remain separate. Catalog
data and SQL stay in the IDE; the persistent project format is unchanged.

The existing Electron API Client flow is adapted to grouped selection and
method switching rather than separate GET/PUT import rows. The local release
battery above covers this working tree.

## RestGO endpoint editor UX: 2026-11-08

RestGO operation progress banners appear only after one second. Busy controls
still update immediately; completion and workspace disposal cancel the timer.
The endpoint list combines text search with a database filter that initially
selects the configured default once the catalog is available. Manual selections
remain in effect for the workspace session. All databases includes endpoints
without publications; a database selection includes its inactive publications.

Endpoint details, HTTP method handlers and publication access now have separate
sections. Methods show their own activation state and an explicit action to add
a missing handler. The method tab edits SQL directly. Saving the endpoint remains
the server-write step.
Publications are listed separately; Add publication and Edit access open the
database/credential form without keeping duplicate controls on screen.
Publication drafts participate in pending-edit tracking and keep endpoint edits
disabled until the publication is saved or cancelled.
SQL text uses the IDE's monospace font at 12px.

The existing API Client Electron flow checks default database filtering, manual
selection across refresh and combined text search, then SQL discard, separate
GET/PUT drafts, access restoration, editor focus and desktop/narrow geometry,
while preserving its server-save and imported-client synchronization checks.
Both runners require the updated endpoint-editor evidence. Validation was not
requested or run.

## RestGO connection UX: 2026-11-08

The Connection workspace now gives application configuration its own primary
card, with visible activation, instance URL, API defaults and user session
settings, and a clear Apply footer. Separate IDE-only cards group administrative
access and development login, using compact
connection states, shorter actions, an expandable sign-in form and actionable
guidance when configuration must be applied first. All three cards occupy a
single full-width column; related settings and development login fields use two
columns when space permits and stack on narrow workspaces. Refined section
headings, field spacing and type sizes preserve readability at wide and narrow
sizes. Larger, unboxed heading icons identify the three sections. The connected
administrative card places its connection and actions beside the database,
endpoint and publication counts on wide workspaces, with
responsive stacking when space is limited. Project settings and credential
storage contracts are unchanged.

Published APIs appear in one full-width column, keeping each publication's
actions, route, authentication and methods together. Publish and Unpublish have
distinct action colors, icons and endpoint-specific accessible names. The existing
API Client smoke uses three temporary fixture publications to check both action
states, their transitions and the desktop and narrow layouts before restoring
the fixture. In the published list, publication changes update the card without
a separate success banner; operation errors remain visible. Search focus now
outlines the complete search field, including its icon. Validation was not
requested or run.

Updated the existing Electron interactions, required evidence and affected
development-login tests for the visible sections, action labels and responsive card
layout. Validation was not requested or run.

## Release battery corrections: 2026-11-07

The release battery exposed nonvisual reusable IDs being resolved through the
visual mount map. The registry now opts persistent components into placement-scoped
IDs while preserving model IDs used by existing API Client bindings. Payments is
included in the Aurora RestGo session page. The Login label gap was reduced to
keep its registration card within the existing height contract.

Windows x64 validation passed with Chrome enabled: 242 files and 1,815 tests,
with no skips, plus typecheck, lint, formatting, generated-source checks and
packaging. All 15 local Electron smoke flows passed after the fixes. Update
smokes use a simulated update, and Payments uses an HTTP fixture. Hosted
six-target verification, an installed update and live payment-provider evidence
remain separate.

## Login Edit focus: 2026-11-07

Removed the Login-specific focus outline from the inner Edit input so the
component's outer focus indication remains the sole field indicator. Legacy
Login styling retains an outline on the Edit container. Updated the existing
Login Electron interaction for the focus appearance. Validation was not
requested or run.

## Login field polish: 2026-11-07

Refined the Login form using composite Edit controls with associated labels and
decorative field icons. The shared runtime projection also updates the Designer
and configuration preview while retaining the individual project Style bindings,
password visibility action and responsive field sizing. Updated the existing
Electron Login interaction for the new field structure. Validation was not
requested or run.

## About dialog link alignment: 2026-11-07

Centered the website address and icon in the About dialog card. Updated the
existing Electron smoke interaction to check its alignment. Validation was not
requested or run.

## Styles component icons: 2026-11-07

Removed the background boxes and enlarged the Styles component list icons while
keeping the row selection styling. Updated the existing Styles smoke interaction to
check the icon background. Validation was not requested or run.

## Nonvisual tray polish: 2026-11-07

The Designer tray uses the registered component icon shared with the palette,
with larger unboxed icons, compact cards, a horizontal header and visible keyboard focus. The existing
API Client Electron interaction checks icon parity. Validation was not requested
or run.

## Asaas boleto support: 2026-11-08

Expose the optional boleto due date, invoice URL and bank-slip URL returned by
RestGo as immutable, typed payment operation data. Preserve URL validation and
allow the available Asaas invoice to open during processing or overdue states.
Regenerate embedded sources and Monaco declarations, and document recovery and
the distinction between boleto issuance and financial confirmation. Source
generation includes its SDK declaration diagnostics; no separate tests, builds,
smokes or validation commands were requested or run. Live Asaas boleto issuance
and settlement remain unverified.

## Payments Inspector integration notice: 2026-11-07

The Inspector now displays the registered Payments dependency on RestGo when
the project's integration is disabled, with guidance to enable and configure it
in the RestGo sidebar. The notice remains visible across Inspector tabs and for
mixed selections. Updated the existing nonvisual Electron smoke interaction to
check the fixture's integration state. Validation was not requested or run.

## Automatic Payments workflows: 2026-11-07

Added one-call `Pay`, `Subscribe` and configured-mode `Checkout`: session
restoration, durable attempt recovery, original-key checkout creation, readiness
and explicit-action navigation are coordinated by the component. Matching
concurrent calls share the full workflow; browser/custom locks serialize the
same purchase across instances/tabs. Saved attempts are never silently replaced
after corruption, storage failure, or network uncertainty.

Default-on persistence, resume and observation settings are registry/model-owned.
Automatic resume restores/queries an existing operation without creating a charge
or redirecting; explicit Resume can recover a lost response with the original key.
Refresh, selected-subscription cancellation, history/cursor accumulation and
mode-aware confirmation coordinate observation internally. Added semantic payment,
subscription, history and state events plus typed convenience getters. Reusable
nonvisual identities now use placement-scoped runtime IDs, while model IDs remain
stable. Updated the existing language/Inspector/browser smoke contracts and the
English examples. Runtime sources/declarations are regenerated as implementation
work; tests, smokes, builds, typecheck, lint and formatting checks were not requested
or executed. Real provider/webhook evidence remains pending.

## RestGO Payments component: 2026-11-07

Implemented the session-only `RestGO.payments` gateway SDK and concrete
`WebPayments` nonvisual class for Stripe/Asaas checkout, operation queries,
pagination and subscription cancellation. Server-owned prices/credentials,
checkout preparation, financial state and database synchronization retain their
separate contracts, as recorded in [the integration plan](docs/restgo-payments-plan.md).
The component provides
typed public APIs/events, explicit navigation, serialized bounded observation,
checkpoint recovery, and auth/project-client lifecycle cleanup. Added strict
authoring-only model properties, registry/tray/Inspector/Interaction metadata,
Monaco declaration generation and compiler RestGO dependency selection. Updated
existing component enumeration fixtures and both runners' required smoke evidence
through the existing nonvisual/RestGO workflows. Added the delivered API and
TypeScript examples in [Payments](docs/payments.md). Runtime/SDK source snapshots
and declarations were regenerated as implementation work. No tests, builds,
smokes, typecheck, lint, or formatting checks were requested or run; validation
and real sandbox provider/webhook confirmation remain pending.

## v0.0.27 macOS Intel Preview timeout: 2026-11-06

Tag release run 42199526517 failed while the Icons F9 Preview was collecting
TypeScript diagnostics. The same commit's main verification passed, including
that interaction. Split diagnostic progress into options, syntactic, global and
semantic stages while retaining the complete sorted and deduplicated diagnostics.
This is instrumentation, not a demonstrated performance fix; preserve the smoke
deadline and obtain native hosted evidence before drawing further conclusions.
Local validation was not requested or run.

## macOS Intel packaging failure: 2026-11-06

For a004818, hosted validate, security, all portable jobs, and five release
builds passed. macOS Intel stopped while Forge copied packaging files with
`TypeError: fetch failed`; its log did not identify the URL or underlying cause.
No smoke diagnostics were produced. Retry the failed hosted job when authorized
and retain the exact-commit release gates; no source fix is established yet.

## Hosted formatting failure: 2026-11-06

Release and validation runs for d30c8ca stopped at Prettier on seven files.
Formatted those files and synchronized the generated runtime sources. Packaging
and Electron smokes were skipped by those jobs; the corrections have not been
validated locally or on a new hosted commit.

## Test battery corrections: 2026-11-05

Aligned the style property names with their definitions, kept Edit's essential
style shortcuts within the curated catalog limit, and updated compiler and
Electron smoke interactions for the composite Edit. The portable suite passed
1,772 tests, with 43 browser tests run separately and passed in Chrome. The
development, debugger, resources, packages, Report Builder and native viewport
Electron smokes also passed on Windows. The packaged and update smokes and other
native platforms were not verified.

## Edit icon Interaction: 2026-11-05

Added the typed OnIconClick Interaction and an accessible optional action name.
An icon with a bound handler becomes a native button with hover and keyboard
focus feedback; an unbound icon remains decorative. Updated the Edit smoke for
Interaction authoring, compiled pointer and keyboard activation, and hover.
The icon gap defaults to 4 px, and hover changes the icon color without
adding a background.
The icon is shifted up to 4 px toward its chosen edge, bounded by the field's
configured padding so it stays inside the border.
Validation was not requested or run.

## Edit icon: 2026-11-05

Added an optional decorative icon to Edit with Inspector selection and removal,
typed runtime/Monaco access, and style controls for position, size, gap and
color. Designer, compiled runtime, generated sources and existing Electron
smoke interactions were updated. Validation was not requested or run.
The default icon size is 24 px, with up to 2 px of vertical padding available
so the standard field does not clamp it to 22 px. It uses a softer gray in light mode; explicitly
configured style sizes and colors are preserved.

## Edit label: 2026-11-05

Added an optional accessible Edit label, a typed runtime property, shared
Designer/runtime rendering and label controls in Edit styles. The default
places a normal label above the field; positions, alignment, spacing, offsets,
colors and typography are configurable. Updated the existing Edit smoke for the
composite field and label. Validation was not requested or run.
The label defaults to #2e2e2e in light mode and #d4d4d4 in dark mode, including
in existing styles without an explicit label color.
The default gap between the label and field is 2 px.
The label uses fit-content height and normal line height by default; saved
explicit line heights remain available as style choices.

## Local release validation corrections: 2026-11-05

The Windows x64 release battery stopped at formatting in `docs/toast.md`; the
portable suite then reported four failures, and both standard Electron smokes
stopped when the Aurora template lacked WebToast. Added a Toast to the template,
aligned existing language and margin fixtures with its tray behavior, updated the
API Client error assertion for its diagnostic context, and corrected the Markdown
formatting. The packaged update smoke passed before these edits. These corrections
have not been validated; the complete local battery and hosted exact-commit release
gates remain necessary.

## API Client network diagnostics: 2026-11-05

Browser fetch failures in the API Client tester and runtime now include request
origins, method, credentials mode and troubleshooting guidance while retaining
the original error as the cause. Timeout, cancellation and HTTP response handling
remain separate. The existing Electron smoke includes a real blocked CORS response;
runtime sources were regenerated. Validation was not requested or run.

## Toast component: 2026-11-05

Added a tray-authored viewport Toast with Success, Alert, Danger and Notifier methods, typed states, per-state icons, duration and position, a shared four-state project style, runtime cleanup, and Inspector smoke evidence. Removed the public Show method in favor of the four state methods. Refined the Toast icon, spacing, dismissal affordance and motion, with 22px state icons and no background behind them; reserved unclipped shadow space in the viewport stack and Styles preview. The updated Styles smoke records all four states and shadow clearance. Runtime source snapshots were regenerated. Tests, typechecking, builds and Electron or browser smokes were not requested and have not been run.

## Hosted macOS Intel smoke timeout: 2026-11-04

Release verification of commit d3c7157 reached the global 240-second packaged
smoke deadline on macOS Intel while the workflow was still progressing. The
Menu and API Client designer checks passed; later browser and runtime evidence
was not reached. Preview typechecking repeatedly took several seconds, but the
original phase log did not distinguish program creation, diagnostics and
component-reference analysis. Added separate compiler progress phases to locate
the work responsible in a future hosted run without changing checks or deadlines.
This instrumentation is not a confirmed timeout fix and has not been validated.

## Windows and Linux ARM64 releases: 2026-11-04

Added native ARM64 Windows and Linux runners to both release matrices, with
architecture-specific installers, update targets, and complete six-target assembly.
Windows ARM64 updates use a temporary loopback Squirrel feed backed by the verified
ARM package; existing x64 feed URLs remain compatible. Updated release documentation
and existing release fixtures.

The requested local Windows x64 battery passed `npm run validate`, with 1,815 tests
in 242 files, browser tests enabled, and the existing two-worker limit. Added tests
for the ARM feed, package response, rejected requests, and cleanup; the focused
release and updater run passed 39 tests. All 15 Electron smoke flows passed, including
the packaged update UI fixture. The initial full suite exposed an obsolete API Client
test expectation after the empty response section was introduced; corrected it while
retaining the assertion that an HTTP error is not saved as a response schema. The
initial formatting check also found YAML syntax and formatting issues, now corrected.
Logs and smoke results are in `artifacts/arm64-test-battery/`.

The update smoke uses a simulated backend and does not install an update. Native
ARM64 builds, installers and updates and hosted exact-commit six-target verification
remain unverified; the local x64 run does not establish release readiness.

## Popup canvas presentation: 2026-11-04

Popup authoring shows a canvas-sized, theme-aware translucent backdrop and a
floating surface shadow while the Popup or a descendant is selected. The existing
Designer smoke records centered geometry, backdrop behavior and child insertion;
this change has not been validated locally.

## API Client editor UX polish: 2026-11-04

Organized the editor into request, settings, response and response-field sections,
clarified the shared Base URL and endpoint behavior, and added guidance for
discovering and selecting response fields. Improved typography, focus and compact
spacing while retaining request editing, authorization, sending and saved schema
behavior. Extended the existing Electron designer smoke with section, typography,
viewport and populated-response evidence. No validation, smoke, build or packaging
was requested or run.

## Inspector visual polish: 2026-11-04

Refined the shared Visual and Interaction Inspector presentation with more
readable 12 px labels and controls, larger editing targets, clearer section and
tab states, and keyboard focus indicators. The compact two-column layout and
component-specific editors remain shared across registry components. Extended
the existing Electron Interaction smoke and both runners' evidence requirements
to cover typography, editor size and horizontal layout. No validation, smoke,
build or packaging was requested or run.

## Release workflow feedback time: 2026-11-04

Release verification runs the unchanged portable suite on all four native runners
in parallel with the four packaging and smoke jobs. Both matrices prepare the same
release candidate and install dependencies independently. Assembly requires every
portable-test and build job to succeed, so publication retains the complete gate.
The additional jobs consume more runner capacity and may be affected by queueing.
The validate script also checks formatting before the long portable suite to report
style failures earlier. No validation was requested or run for this change; hosted
timing and complete native verification remain necessary before release readiness.

## Local test battery and corrections: 2026-11-04

The user requested the test battery and necessary corrections. The full portable
suite passed all 1,812 tests in 241 files with Chrome enabled, no skips and the
existing two-worker limit. Icon/runtime-source integrity, strict typecheck and
lint passed. Formatting found one function signature in ApiClientTesterDialog;
the repository Prettier corrected it and the full formatting check then passed.

The initial checkout was clean. Windows packaging, standard development/packaged
smokes, packaged updates and both resources flows passed. The Packages development
smoke then failed with UnknownVizError when taking its narrow-layout screenshot,
after actual registry installation and notebook geometry passed. Its screenshots
now use the existing presented-frame capture shared by Charts and Native Build,
including diagnostic and native-menu captures. Both runners require explicit
presented screenshot evidence; geometry, native interactions and deadlines remain
intact. Corrected development and rebuilt packaged Packages flows passed. All 15
Electron flows passed across this run: standard, updates, resources, Packages,
debugger, Web/PWA deploy, Native Build UI/export, viewport and ReportBuilder.
Final strict typecheck, lint, full formatting and all 16 existing runner/completion
tests passed after the smoke-only correction; the complete 1,812-test run preceded
that correction. Original failures and final results are retained under
`artifacts/test-battery-20261104/`. No installer, version change, commit, push,
tag or publication is part of this test run. Local results do not replace
exact-commit hosted platform verification.

## API Client authorization and response refresh: 2026-11-04

Added a compact Authorization tab for custom APIs: client defaults, per-request
inheritance/overrides, No auth, UTF-8 Basic Auth, Bearer Token and API Key in a
header or query parameter. Optional validated model definitions preserve existing
projects and manual headers. The editor and browser runtime share authorization
construction; typed connection/request/active-request properties and per-call
options support runtime credentials. RestGo managed modes reject custom
authorization, and conversion clears custom definitions. Credentials configured
in the editor are explicitly described as project/export data.

Successful Send responses now remove fields absent from the latest JSON sample,
including nested branches, while retaining matching node identities and edited
types. Empty/non-JSON successes clear the contract; HTTP/network failures retain
it. Saving uses the refreshed selection and generated type contract.

Updated the existing Electron API Client workflow and both runners' required
evidence for Basic Auth inheritance, real HTTP headers, save/reopen, endpoint
response refresh and compiled browser authorization. Updated the API Client guide
and synchronized embedded runtime sources and Monaco declarations. No tests,
smokes, typecheck, lint, validation, builds or packaging were requested or run.

## Hosted CI corrections for f1dc5cf: 2026-11-03

Inspected all six failed jobs in release 41738666945 and validate 41738666837.
Each stopped at the same Native Build IPC fixture: it awaited a second probe
before settling the cancelled first probe, contrary to the serialized inspection
contract introduced in f1dc5cf. All six suites reported one failure, 1,768 passes
and 43 optional skips. Security 41738666918 passed. Packaging and subsequent
smokes were skipped in these failed runs.

Updated the existing fixture to observe cancellation, assert that only the first
probe has started, settle it and verify stale-result rejection before awaiting
the replacement. The replacement must retain its live signal and return its
actual report. Production serialization, deadlines, assertions and release gates
remain intact. Original logs are retained under `artifacts/ci-f1dc5cf/`; see
`docs/ci-review-2026-11-03-f1dc5cf.md`.

No local tests, validation, builds or packaging were requested or run. This is a
local fixture correction; final-SHA hosted confirmation on all four platforms
is still required before release readiness. No commit, push, tag, version change,
installer generation or publication was performed.

## Hosted CI corrections for fc40e87: 2026-11-03

Monitored release 41733888779, validate 41733888853 and security 41733888935
through completion. Security, both quality validate commands and all four release
code/test/package stages passed. Windows and both macOS release jobs passed;
Linux packaged and development failed in Date Undo cleanup with a null tree row.
Windows development exhausted the unchanged 120-second functional deadline after
Menu, with repeated slow Rust probes and overlapping cancelled inspections.

Date cleanup now dispatches through the surviving page root, stops once its
component is removed within the existing four-command bound, and compares the
complete persisted page with the original. Both runners require that evidence.
Native inspections now await the previous cancelled process tree before starting
the latest request; superseded queued requests abort before probing. Requirements
effects follow the toolchain key rather than unrelated settings object identity.
Check again still performs a fresh inspection. No deadlines, assertions, worker
limits or release gates were relaxed. Original failed job logs are retained in
`artifacts/ci-fc40e87/`; see `docs/ci-review-2026-11-03-fc40e87.md`.

These are local corrections, not measured timing improvements or hosted proof.
No local tests, validation, builds or packaging were requested or run. The exact
corrected commit still requires native CI confirmation; no commit/push or release
publication was performed.

## Project resources smoke focus correction: 2026-11-03

Investigated both resources failures from the authorized release validation.
The packaged Unit retained `export {};` after native insertion; a focused
diagnostic run recorded an inactive page focus controller despite the Monaco
input being `activeElement`. Resources now scope Chromium focus emulation to the
workflow and restore it in `finally`, matching the existing Packages/Menu setup.
They await actual focused input and native Select All before replacing authored
text, and native field selection/value before applying an inline rename. Exact
saved Model/Unit comparisons, stable renamed IDs, duplicate-name rejection, all
resource/Preview/persistence assertions and existing deadlines remain intact.
Both runners require the more specific native-input evidence. Timeout diagnostics
include focus, selection/cursor, rename draft/error and resource identities.

Corrected development and rebuilt packaged resources flows passed, including
exact authored-file contents, F9, stable-ID rename, duplication and confirmed
deletion/persistence. Strict typecheck, lint and Windows packaging also passed.
The final development/packaged evidence strings passed, and all 11 existing
smoke-runner contract tests passed with linked temporary paths. Logs are retained
under `artifacts/resource-smoke-fixes-20261103/`. Earlier failed artifacts remain
available. This focused correction does not replace final-SHA hosted release
gates or claim a new full-suite run after the smoke-only changes.

## Full local release validation: 2026-11-03

The user requested the complete local test battery before preparing a release.
Validation uses isolated Node 26.12.1/npm 12.2.1, Chrome, the existing two-worker
limit and linked temporary paths. The first browser-enabled run passed 1,809
tests and exposed three failures: Aurora lacked WebDate, the ProgressBar fixture
expected obsolete 12px text, and the default-button typography fixture omitted
its default style binding. Added Date to the new-project form, summary and reset;
updated the existing fixtures. All four focused cases then passed.

Generated JSON now uses the repository Prettier configuration before writing or
checking, correcting the Date declaration formatting failure without changing
the declarations. Corrected `npm run validate` passed all 1,812 tests in 241 files
with no skips, generated-source checks, strict typecheck, lint, formatting and
Windows x64 packaging. The extended smoke matrix completed 15 flows: 13 passed.
Development and packaged standard, updates, packages, deploy and native-build UI
flows passed, as did debugger, native viewport and ReportBuilder flows. Both
resources flows failed: development timed out renaming a duplicated page to
ResourceRename; packaged saved the Unit with its original `export {};` still
appended to the inserted source. The retained files prove a content mismatch,
not a missing save. Those failures initially blocked local release approval;
the focused correction and verification are recorded in the entry above.
No blind reruns or deadline/evidence reductions were made.
Logs and command results are retained under
`artifacts/release-validation-20261103-190603/`. No commit, push, version change,
installer, tag or publication is authorized by this validation request. Local
Windows results cannot certify the final SHA on Linux or either macOS target.

## Customizable Edit masks: 2026-11-03

Added an opt-in Input mask Inspector section to Edit, with a pattern, letter-case
conversion and JSON custom character tokens. The bounded browser-only engine
supports Unicode rules, escaped literals, optional groups, repetitions and
alternatives. One typed WebEdit instance per element preserves configuration
through mounted/generated construction. Typing/paste, selection, separator
deletion, composition and programmatic values share the same formatter;
`rawValue`, `maskComplete` and `maskError` expose the runtime state. Existing
unmasked fields retain their defaults. JSON drafts stay outside the Project Model
until valid and committed. Registry metadata, compiler diagnostics, generated
Monaco declarations and embedded browser sources carry the same contract.

Documented the additive property format and Monaco examples. Updated the real
Electron interaction and both runners' required evidence for Inspector settings,
custom tokens, persistence and compiled native input. Source regeneration is an
implementation step. No tests, smokes, typecheck, lint, formatting checks, builds
or packaging were requested or run; runtime and rendered behavior are unverified.

## Date calendar minimum popup width: 2026-11-03

Added a 260px minimum only to the calendar popup so narrow date inputs do not
squeeze the month/year controls or overlap day cells. The input keeps its saved
width; the popup starts at the same left edge and grows to the right as needed.
Existing viewport width limits still apply on very small screens. Updated the
existing smoke geometry contract and documentation; regenerated runtime sources
and declarations. No tests, smokes, builds or validation commands were requested
or run.

## Date calendar aligned to both field edges: 2026-11-03

The user confirmed the component-owned calendar works and requested its left
edge line up with the date field as well. The popup now measures the entire
field, adopts its width and starts at its left edge, so both edges align. It
opens below the field's full height and retains viewport clamping, vertical
flipping and scroll/resize positioning. Updated both runners' required evidence
and the existing Date interaction to compare the actual open popup's left/right
edges and width with the field at the existing 1.5 px tolerance. Updated docs
and regenerated embedded sources/declarations. No tests, smokes, builds or
validation commands were requested or run; this refinement remains unverified.

## Date calendar right alignment: 2026-11-03

The user's follow-up screenshot shows the native popup still left-aligned; the
previous RTL-anchor workaround did not fix the behavior. Chromium's temporal
input implementation derives internal direction from locale, so an input `dir`
attribute is insufficient. Replaced the opaque native picker with a component-
owned calendar whose measured right edge aligns with the icon button. It uses
the Popover top layer, viewport clamping/vertical flipping and scroll/resize
repositioning, with month/year/day/keyboard navigation, Today/Clear, datetime
fields and Apply, existing limits, events, focus handling and disposal.

The public `showPicker()` and typed Date APIs stay compatible. Calendar drafts
remain transient; project formats do not change. Both Electron runners now require
the actual open popup's measured right edge, viewport containment, native Space
opening and day/time commit evidence, replacing the insufficient direction-only
assertion. Updated documentation and embedded runtime sources. No tests, smokes,
builds or validation commands were requested or run; the replacement's rendered
geometry and execution remain unverified.

## Complete Date component: 2026-11-03

Added the centrally registered `WebDate` / **Date** palette control, Inspector
date/datetime modes, three display masks, native calendar selection, optional
seconds, initial value, inclusive limits, required/read-only/disabled states,
accessibility and inherited field styles. Local ISO strings remain distinct
from displayed drafts and typed `.date` / `.datetime` (`Date | null`) accessors.
Calendar/time parsing rejects rollovers and nonexistent local date-times;
programmatic access includes validity, clear, current date/time and picker APIs.

Designer and runtime share the projection, with one instance per element to
preserve configuration through generated page/reusable construction. Added the
protected Default Date style, additive loading defaults, all theme presets,
compiler CSS ownership, generated Monaco declarations and embedded sources.
Updated existing registry-wide language fixtures and default-style count to
match the new component. Both Electron runners require a Date palette/Inspector,
persistence, native F9 typing, validity/event, geometry and Undo interaction.
See [Date](docs/date.md) for the public contract and [Project format](docs/project-format.md)
for persistence. Runtime source regeneration is an implementation step; no tests,
typecheck, lint, formatting checks, smokes, builds or packaging were requested or
run. Runtime and visual execution remain unverified. Changes remain local.

## Hosted 70dbbec Monaco smoke ownership: 2026-11-03

Tracked release `41613804410`, validate `41613804463` and security `41613804433`
at exact commit `70dbbec44d04e2bb79ce3d512cfbcabbfdc4028a`. All jobs finished:
security and release preflight passed; all six native jobs passed code checks, formatting, portable tests and
packaging before the shared Monaco smoke stopped them. Syntax evidence is now
healthy: 46 spans, four syntax classes, seven colors and all expected keywords.
The failure is the added language check returning null from the wrong DOM node.

Monaco writes native `data-mode-id` on the caller container and `data-uri` on
its child View root. The smoke now scopes to the main Code workspace, obtains
language from that view's nearest owning container, and reads resource on the
view itself. The TypeScript language assertion, original highlighting checks
and 20-second deadline remain intact. Both runners share the correction.

The [review](docs/ci-review-2026-11-03-70dbbec.md) documents the confirmed smoke
regression and source fix. Original logs/artifacts are retained under
`artifacts/ci-70dbbec/`, including all six downloaded/extracted archives.
These failed runs did not reach Login or later workflows; assembly was skipped.
The correction needs a new approved push and final-SHA hosted verification;
monitoring the original SHA does not validate local edits. No local test,
build, smoke, tag, version change or publication accompanies the source fix.

## Hosted fbd7d0e Electron corrections: 2026-11-03

Reviewed all eleven jobs in release `41569409213`, validate `41569409180` and
security `41569409165` at exact commit
`fbd7d0ee04794c4962483a47ab9aa884da6aa4f2`. All six native jobs passed code checks,
formatting, portable tests (1,769 passed, 43 skipped) and application packaging.
The previous Interaction fixture and formatting corrections passed. Security
and release preflight passed. Downloaded all six smoke artifacts and retained
original logs, models, screenshots and metadata in `artifacts/ci-fbd7d0e/`.

Five jobs failed the same Login mobile assertion: Default Edit's 14 px utility
overrode the template's 16 px floor through CSS layer ordering. WebEdit's shared
structured font-size projection now combines authored sizes with a responsive
floor set only by Login, preserving larger custom sizes, desktop typography,
theme/state behavior and saved model values. Regenerated embedded runtime
sources and updated the existing Login evidence required by both runners.

Linux packaged stopped earlier with neutral Monaco syntax tokens. CodeEditor
now enforces configuration before project-model creation, including effects
that run before the React loader's `beforeMount`. The normal App open path can
already preconfigure Monaco; this is initialization hardening, not proof of the
original Linux cause. A single eager owner registers the
TypeScript metadata and official grammar; semantic services remain lazy. Existing
smoke diagnostics include model language and editor visibility. Original
artifacts do not prove the exclusive tokenizer state; hosted confirmation is
still required. Assertions, deadlines, strictness and platform gates remain.

The [detailed review](docs/ci-review-2026-11-03-fbd7d0e.md) records each job,
artifact, cause and evidence limit. No local tests, checks, builds, packaging or
smokes were requested or run. These source corrections remain uncommitted; no
push, tag, version change, installer or publication was performed. Final-SHA
hosted verification and assembly remain required before release.

## Hosted d9207b2 validation corrections: 2026-11-02

Reviewed all eleven jobs in release `41547033292`, validate `41547033369` and
security `41547033332` for exact commit
`d9207b26d1d313bfd2014208ad01bb3a68ae5bcf`. Both security jobs and release preflight
passed. All four release targets passed generated-source, strict TypeScript and
lint checks, then stopped at formatting in `component-registry/src/registry.ts`
and `language/src/generator.ts`. Applied Prettier to those two files.

Both quality jobs reported the same single language-test failure: 1,768 tests
passed, one failed and 43 were skipped per host. The registry-wide Interaction
fixture omitted `Audit.generated`, now referenced by Data Grid's generated row
type argument. It now supplies real model-generated document declarations and
uses matching component names, preserving the exact diagnostic expectations,
all registered events, native completions and hover checks.

The [detailed review](docs/ci-review-2026-11-02-d9207b2.md) records the individual
jobs, causes, corrections and evidence limits. Six original decoded failure
logs, job metadata and empty artifact inventories are retained under
`artifacts/ci-d9207b2/`. Packaging, application smokes and assembly were not
reached in the hosted runs. No local tests or validation checks were requested
or run; source formatting was a corrective write. Changes remain local, with no
commit, push, tag, version change or publication. A corrected final SHA still
requires hosted verification.

## Typed Data Grid row field access: 2026-11-02

Data Grid cell events expose `getValue.fieldName` alongside the existing
`getValue('fieldName')` and JSON Pointer calls. Generated page and reusable
modules derive each grid's `GridNameRowValue` from its selected API operation
and response-list contract, including nested fields and nullability. Registry
metadata makes newly created and reopened handlers use that row type through
`WebDataGridCellEventDetail<TRow>`; AST edits preserve authored handler bodies
and explicit custom row types. Grids without a saved response contract retain
unknown row types. Runtime/editor declarations and embedded runtime sources
are synchronized, and existing handler-signature expectations are updated.
No tests, typecheck, lint, smokes, builds or packaging were requested or run;
Monaco and compiled execution remain unverified.

## Default style typography and alignment polish: 2026-11-02

Seeded Default styles now share Roboto at 14px/20px (Button: 15px/20px) across all four theme
presets, Designer, Styles, Preview and generated applications. Buttons center
the icon/caption group, use normal weight (400), retain 8px corners and use 22px icons,
a 6px gap and balanced padding that fits the initial 100 by 36px geometry.
Fields receive explicit matching typography/padding; labels and checkboxes use
regular weight, checkbox controls have stable size/margins, Label alignment
uses the full caption width, and progress/chart text uses the readable baseline.
The IDE interface now loads bundled Roboto directly; the `ide` font choice and
new Styles typography values follow that default. Authored code keeps its
existing monospaced editor font. Saved project typography remains project-owned.

Updated bundled example defaults, existing model/browser expectations, and the
real Electron template/button interactions and evidence required by both smoke
runners. Runtime source snapshots are regenerated for the shared CSS/font
projection. No tests, smokes, typecheck, lint, checks, builds or packaging were
requested or run. Rendered appearance and geometry remain unverified.

## Project Settings discard confirmation polish: 2026-11-02

Refined the confirmation with consistent 24 px horizontal spacing, a compact
title, muted description, and an inset action footer using existing theme
surfaces. Buttons retain their labels and behavior, with a visible keyboard
focus ring. The shared Electron smoke now requires inset actions, minimum button
height and no horizontal overflow; both runners retain the existing draft
protection evidence. Validation was not requested and was not run; rendered
appearance remains unverified.

## Hosted 7e5d5fa RestGO readiness race: 2026-11-02

Reviewed all jobs of validate `41453460002`, security `41453459874` and release
`41453459804` at exact commit `7e5d5fa7a9f80143febc7c71675a55a0cf195800`.
Validate/security passed. Linux and both macOS release jobs passed, including
Intel's four Charts presented screenshots and complete packaged/update workflows.
Only Windows release failed, after Charts and Menu succeeded: API Client waited
for an enabled development-login fieldset. Its timeout evidence described only
the already-closed API Client dialog, so it did not distinguish a missing login
form, disabled integration, pending status or an unexpected saved session.

Found a concrete readiness defect in the smoke: integration setup returned
success after calling `.click()` without checking the checkbox result, and
control helpers read only the own `disabled` property. A disabled fieldset can
disable descendants whose own `disabled` is false; Chromium ignores their clicks.
Also, a disabled Apply button could represent pending work instead of an applied
configuration. This explains a possible skipped activation without proving the
exclusive original runtime state, which the old diagnostics did not capture.

API Client and the companion RestGO settings flow now respect effective
`:disabled` state, await edited values/checked state, and require settled
configuration with the enabled flag and expected instance URL projected from
the Project Model before continuing. Both runners require the new development
connection evidence while retaining login, renewal, synchronization, credential
isolation and logout requirements. Timeouts now report RestGO workspace, model
projection, draft, busy and development-form states without input credentials.
No deadlines, retries, security settings or product behavior were changed.

Original logs, Windows screenshots/project and a detailed report are preserved
under `artifacts/ci-7e5d5fa/`. No local tests, checks, builds or smokes were
requested or run. Source edits were formatted as part of the correction; no
commit, push, tag, version change or publication was performed. A native hosted
run of the corrected commit remains necessary before claiming this race solved
in execution or the release ready.

## Hosted bcae7aa follow-up: 2026-11-02

Monitoring validate `41447975967`, release verification `41447975955` and security
`41447975951` for the exact pushed commit `bcae7aab0680eee834f870a52f3d5c74d774d170`.
All three workflows have now finished. Security passed. All four release
platforms passed strict types and lint, then failed `format:check` on the call
in `native-build-smoke.ts`, before portable tests, packaging or Electron smokes.
Both quality jobs passed 203 test files / 1,769 tests, with 38 files / 43 tests
skipped, then failed the same formatting gate. Assemble/publication were skipped
and the release run produced no artifacts. Applied the repository's Prettier
formatting to that file without changing behavior or capture budgets. The six
original job logs and final report are retained under `artifacts/ci-bcae7aa/`.
These runs do not confirm the native screenshot correction because no Electron
smoke was reached.

No local validation, commit, push, tag or publication was requested or performed
for this follow-up. Formatting the identified source is the corrective edit;
the hosted result still refers to the uncorrected commit until a new push.

## macOS Intel v0.0.22 screenshot failure: 2026-11-02

Investigated tagged release run `41443336802` at `e5c54af`. Windows, Linux and
macOS ARM64 passed; Intel passed portable tests and packaging, then stopped in
Charts with Electron's `UnknownVizError` during screenshot readback. Later smoke
requirements were never reached, and assemble/publication were skipped. Original
failure diagnostics are retained locally under `artifacts/ci-v0.0.22/`.

Extracted Native Build's existing presented-frame capture into a shared smoke
helper and applied it to Data Grid/Charts. Observe a temporary pixel and its
removal in real compositor frames, then save the delivered image directly;
DOM animation-frame callbacks alone cannot establish presentation readiness.
Keep hidden offscreen rendering, geometry/focus/scroll assertions, empty-image
failures and existing native budgets. Both runners require presented Charts
screenshots and preserve cached PNG evidence on failure. No retries or relaxed
functional requirements were added. The original log does not isolate why Viz
failed, so this change still needs native Intel confirmation.

No tests, builds, formatting checks or smokes were requested or run for this
correction. No commit, push, tag, version change or publication was performed.

## Release-candidate validation: 2026-11-02

Full local validation and corrective work were explicitly requested. Preserve the
existing uncommitted Packages, Login, routing, compiler and editor work. Use the
repository's Node 26.12.1/NPM 12.2.1 toolchain, Chrome-enabled portable tests and
the existing two-worker configuration. Execute validate and real development,
packaged and updater smokes; include the scoped Packages workflows affected by
the latest UI edits. Record failures, corrections and final evidence under
`artifacts/release-readiness-2026-11-02/`. Execution is in progress; no passing
result or cross-platform release readiness is implied. Tags, publication and
version changes remain outside this local validation task.

The initial Chrome-enabled portable run reported 1,795 passing and 17 failing
tests. Corrected canonical-path handling in compiler package boundaries and
Monaco declaration snapshots, restored the missing public Label wrap helper
declarations, and updated existing Login/style/navigation/color fixtures for the
current product contract. All 115 tests in the nine affected files passed on the
linked-temp rerun. The complete corrected validation and Electron evidence are
still in progress.

The complete validate then passed all 1,812 tests with no skips, formatting,
strict checks and Windows x64 packaging. Real Electron execution exposed stale
Label/Page-root selectors and Login fixture preconditions: inspect visuals by
stable ID outside the selection overlay, toggle the root through its actual tree
row, seed/restore missing default styles only in the isolated legacy fixture,
and use an anonymous memory-only client for visual geometry independently of the
existing authentication HTTP fixture. Measure the visible email input and await
its real CSS size transitions before checking mobile touch sizing. Preserve all
deadlines and requirements; retain computed-style/geometry diagnostics on failure.
The final complete `npm run validate` after these corrections passed 241 files /
1,812 tests with Chrome enabled and zero skips, plus strict types, lint, icons,
generated-source checks, formatting and Windows x64 packaging. All eleven smoke
flows passed: development/packaged standard, packaged updater, development/packaged
Packages, debugger, project resources, Web/PWA deploy, Native Build UI/export,
native viewport and ReportBuilder Electron. Production audit found zero
vulnerabilities. Logs, original failure diagnostics and the result matrix are in
`artifacts/release-readiness-2026-11-02/REPORT.md`. No commit, push, tag, version
increment, installer or published release was produced. These working-tree
Windows results do not replace final-SHA hosted validate/security and all four
native release platforms; actual Tauri WebViews and installed updates remain
outside this local evidence.

## Compact Packages dialog for notebooks: 2026-11-02

Preserved the Packages panel design while bounding the dialog to 940 by 600 px
and the available viewport. Reduced header/footer padding, field spacing, card
padding and log height. The body now uses a bounded flex layout; package lists
scroll inside their panels instead of increasing the dialog's natural height.
Header and footer remain outside the scrolling body. Narrow screens keep stacked
panels and body scrolling for access to all controls.

Updated the existing real Electron smoke and both runners' required evidence for
1366x768 and 1280x720 notebook geometry, visible actions and list scrolling,
retaining the narrow-screen assertions. Validation was not requested and was not
run for this change.

## Packages dialog visual polish: 2026-11-02

Separated manual installation, installed dependencies and registry search into
clear, theme-aware surfaces. Added compact section icons/counts and useful empty
states, balanced field widths, consistent controls and spacing, and a quieter
operation-log disclosure. Restore is aligned to the left of the footer; Close
remains on the right. Narrow layouts stack the panels and keep actions reachable.

Updated the existing development/packaged smoke interactions and required
evidence for the new empty-state panels and narrow geometry. Validation was not
requested for this visual change and was not run; the earlier NPM implementation
results below do not validate this new presentation.

## Project Packages / NPM: 2026-11-01

Implemented project-owned manifest/lockfile persistence, controlled
external NPM operations with lifecycle scripts disabled, Project Packages dialog
and Explorer actions, installed declaration snapshots for the existing Monaco
TypeScript service, and isolated esbuild/typecheck resolution shared by Preview,
Debug and publishing. Existing dirty-worktree features are preserved. Declaration
navigation uses a lazy read-only Monaco viewer. Existing embedded vendor names
are explicitly reserved to prevent installing an alternative version that would
be shadowed by the compiler's retained built-in aliases.

The user explicitly requested integration/regression tests and development and
packaged IDE evidence. Real NPM installation, restore, update/removal, cancellation,
isolation and real axios/dayjs browser HTTP execution have passed focused tests.
The final consolidated suite passed 25 files / 269 tests with no failures or
skips. Root typecheck, zero-warning lint, runtime-source check and Windows x64
portable packaging passed. The real development and packaged Electron workflows
both passed installation/search, Explorer versions, desktop/narrow geometry,
native menu contrast, typed Monaco completion/hover/diagnostics and read-only
definitions, Unit/Page F9, Debug breakpoints/value inspection, static Web/PWA,
reopening, missing dependencies, locked restore, update/removal and unresolved
imports. Captures and logs are in `artifacts/npm-packages-20261101/REPORT.md`.
Actual native Tauri execution, other operating systems and hosted exact-commit
release verification remain unexecuted; no installer or release was produced.

## Login responsive height default: 2026-11-01

New Login placements default to responsive fit-content height. Registry creation
now honors the registered Responsive width/height property defaults, so the
Inspector and persisted layout agree without IDE type-specific insertion logic.
Existing placements retain their authored sizing. Validation was not requested
and was not run.

## Login submit button alignment: 2026-11-01

The primary Login action uses fit-content width and is horizontally centered
as a whole inside its panel. Inline important width, maximum width, align-self
and horizontal margins keep linked Style utilities from stretching or moving
the button. Caption alignment continues to follow the linked Button Style.
The existing smoke checks the button's centered position and content-sized width.
Other Buttons remain unchanged.
Shared runtime CSS covers Designer, configuration preview and generated apps.
Runtime sources regenerated; validation was not requested and was not run.

## Preview entry scaffold recovery: 2026-11-01

Added a shared TypeScript AST migration for a partially renamed entry scaffold:
`pages/index.ts` can still export its former page class even though the model
already names the entry `index`. Opening and saving now reconcile an unambiguous
exported class with its matching generated-base import, including an already
renamed `indexGenerated` base. Preview compilation applies the same migration to
its in-memory source graph. Current classes, custom exports and ambiguous
scaffolds are left for normal TypeScript diagnostics; authored methods/comments
are preserved. Existing legacy source-key and breakpoint migration remains in
place. No project format change is required.

Code review only. Tests, typecheck, lint, builds and Electron smokes were not
requested or run. The reported Ubuntu project has not been inspected or executed,
so confirmation against that exact source and platform remains pending.

## Login internal project Style bindings: 2026-10-31

Replaced the Login Appearance editors with a Styles tab that links every internal
container, label, field, checkbox, action and feedback message to a compatible
project Style or None. Save materializes stable IDs through the existing Designer
command; preview and Inspector use the same style library. Selected Styles own
paint, typography and interaction states, retaining compact structural defaults
and 20 px panel padding unless the selected Style explicitly overrides them.

Added Registry-owned embedded-style metadata, generic catalogue projection and
retention in the compiler, and a shared Designer style context. Runtime classes
apply the normal utility classes and retain compatible catalogues for authored
configuration changes. Project validation rejects missing/incompatible IDs;
deleting a removable Style clears its internal bindings atomically. Saved Login
configurations without bindings retain legacy paint until their modal is saved.
No project/configuration version bump is needed. Updated the real Electron smoke
selectors and required evidence for type filtering, None, persistence and F9.
Popup configuration previews include the same styled child host and close action
as the runtime; embedded style retention also covers retained menu definitions.

Runtime sources and Monaco declarations regenerated. Tests, browser/Electron
smokes, typecheck, lint, formatting checks, builds and packaging were not requested
and were not run. Visual/runtime verification remains pending.

## Login panel padding: 2026-10-31

Set the default Login panel padding to 20 px on all four sides in desktop and
mobile. Updated the complete previous compact preset while preserving custom
spacing combinations, and removed the narrow-container padding cap. Existing
Electron geometry assertions now require the same 20 px padding in both views.
Runtime sources/declarations regenerated. Validation was not requested or run.

## Login account recovery: 2026-10-31

Added compact email-request and new-password forms to the Login component,
using the RestGo SDK's anonymous password-reset endpoints. Recovery has its own
configuration tab, localized editable texts, enablement, automatic-link control
and optional return URL. Registry events and the typed runtime/Monaco API cover
request acceptance, reset completion and programmatic view/link handling.

An internal browser broker captures and cleans reset links before the router
constructs authored pages, restores Hash route context, preserves other queries
and delivers only to an eligible placement. Tokens stay outside project data,
DOM, storage and event payloads and are discarded on hiding/view/configuration
changes, completion or disposal. Resets validate confirmation, retain server
error feedback and return to login without creating a session. Older projects
receive recovery defaults within existing format/configuration versions.

Updated the Aurora example, documentation, generated runtime/declarations and
existing Electron UI/HTTP-fixture smoke interactions and required evidence.
Validation was not requested and was not run; real SMTP delivery and a deployed
RestGo instance have not been exercised.

## Preview authentication investigation: 2026-10-31

Inspected the last-opened project's Connection settings: RestGo and session
persistence are enabled with local storage. Its current project/backend/storage
scope has no encrypted Preview credential file. That observation alone does not
identify a storage failure or establish whether a backend rejected a session.

Focused isolated Electron reproductions using the actual Preview server and
runtime/SDK restored a fixture login after revoking and republishing the Preview,
including a localhost parent and a separate loopback Preview origin. The Debug
Preview path omits the persistent session adapter and creates a fresh in-memory
Electron partition on every execution. Reproducing that lifecycle lost the login
on the second execution, confirming a debugger persistence defect. The reported
normal F9 failure remains unconfirmed against the live backend. No application
code was changed; no full suite, packaging or live credential login was run.

## Compact Login forms: 2026-10-31

Reduced the default template to 14 px typography, 16 px padding, 8 px gaps and
36 px desktop inputs/buttons. Remember and password visibility share a single
row, headings/actions have tighter spacing and cards fit their content. New
placements use 420 by 400 px; the configuration modal retains its wide preview
and reduces to 620 px height. Narrow/touch layouts preserve 44 px controls and
16 px input type. Only the complete original spacing preset is normalized to
the compact defaults; independently customized combinations remain unchanged.
Updated the Aurora example, protected default style, documentation and existing
Electron smoke interactions/evidence. Runtime sources and declarations were
regenerated. Validation was not requested and was not run.

## Login Aurora defaults: 2026-10-31

Replaced the template's flat default paint with Aurora-style surface/input
gradients, gradient borders, a primary-to-accent button, elevation and hover/focus
feedback. Gradient endpoints, heading and focus colors use project theme roles
and remain editable. Legacy customized base colors receive matching solid end
colors unless endpoints were explicitly saved, preserving authored choices.
The additive optional settings retain configuration version 1 and project format
v2. Removed inherited IDE modal padding from the embedded Login form so its
projection matches runtime spacing. Updated docs and the existing Electron smoke
appearance/evidence contract. Embedded sources and declarations regenerated;
validation was not requested and was not run.

## Wider Login configuration preview: 2026-10-31

Balanced the desktop modal columns equally, expanding Preview from 360 px to
approximately 520 px within the existing modal width. Removed the preview's
percentage width compensation to keep its scaled surface within the available
area. Narrow-window stacking is retained. Updated the existing smoke geometry
contract to require the wider column and no horizontal canvas overflow.
Validation was not requested and was not run.

## Compact Login configurator: 2026-10-31

Polished only the Login modal: reduced its desktop footprint to 1040 by 680 px,
compacted the header, tabs and footer, adopted the shared modal close control,
and arranged settings in two columns. The preview has its own scroll area and
an editor-only visual scale; saved Login appearance and runtime controls remain
unchanged. Dedicated container rules preserve a scrollable stacked layout in
narrow windows. Updated the existing Login Electron smoke geometry/evidence
contract. Validation was not requested and was not run.

## Configurable Login template: 2026-10-31

Added Authentication > Login with a Registry-owned configurator and a concrete
typed WebLogin runtime composed from Panel, Label, Edit, Button and CheckBox.
The agreed first-version scope is email/password login and registration only,
with customization through the modal. Panel/Popup presentation, fields, English
and Portuguese texts, theme-aware colors, typography, spacing, remember behavior,
optional post-registration login and post-login hiding are saved in a version-1
configuration inside project format v2. Existing projects receive the additive
protected default Login style without replacing authored styles.

Designer, configuration previews, Monaco, compiled Preview and generated browser
sources share the contract. Runtime/authored constructors retain one instance per
physical placement; subscriptions, native dialog state and passwords are disposed
with it. RestGo startup restoration is awaited, registration remains anonymous by
default and event payloads exclude credentials/tokens. Added the template to Aurora
and updated the actual Electron UI/HTTP-fixture smoke interactions and evidence
requirements in both runners. Documentation records configuration and API behavior.

Required runtime sources and declarations regenerated. Tests, Electron/browser
smokes, typecheck, lint, formatting checks, builds and packaging were not requested
and were not run. Runtime and visual verification remain pending.

## Label Inspector color: 2026-10-31

Removed the redundant Color editor from Label through Registry Inspector metadata;
text color remains configured through Style. Retained the legacy property metadata
for existing project compatibility. Updated the existing Electron Label selection
evidence to require the Color field to be absent. Validation was not requested
and was not run.

## Implicit Page Inspector property edits: 2026-10-31

Property changes now target the active document root when the selection is empty,
matching the Page properties displayed by the Inspector. This fixes ignored
Browser title edits and other root properties in that state, including root
rename and dimension handling. Existing explicit selections remain the targets.
The existing Page title Electron smoke now deselects the root before editing and
saving the title, retaining its persistence and compiled F9 assertions.
Validation was not requested and was not run.

## Label text wrapping: 2026-10-31

Added Registry-owned Text wrap options: none, word, break-word and character.
The saved property is projected in Designer and browser runtime, with a typed
WebLabel API and Monaco declarations. Auto Size retains the configured width
when wrapping and fits the runtime height. Legacy labels without textWrap keep
their style-driven whitespace behavior. Embedded runtime sources regenerated.
Validation was not requested and was not run.

## Typed page navigation parameters: 2026-10-31

Implemented page-owned scalar input declarations with required/default settings,
a Registry-driven Inspector editor, persistence and Designer undo/redo. The
shared generated navigation map supplies destination-aware `Navigate` inputs to
Monaco and compilation. Each page receives an immutable concrete `params` type;
bare `params.id` and explicit `this.params.id` share the existing AST/symbol-based
instance contract, including lexical shadowing and repeating-row isolation.

The router accepts new query values, serializes typed navigation inputs for
History/Hash and new-window URLs, validates before programmatic activation and
installs the context before authored construction and lifecycle events.
Same-page changes retain the instance and emit OnParametersChanged. Explicit
values replace previous queries by default; merge/preserve are explicit options,
and legacy calls without values retain their previous behavior. Updated the real
Page Inspector Electron smoke interactions and required evidence in both runners.
Documentation describes the additive page-format-v2 field and public API.

Reviewed the model, runtime, compiler, Monaco and Inspector wiring and regenerated
embedded runtime sources with npm run runtime:sources. Legacy Hash calls retain
the original location of their query, while explicit inputs use the route query.
The mutable context helpers remain internal to the runtime. Tests,
browser/Electron smokes, typecheck, lint, formatting checks, builds and packaging
were not requested and have not been run. Runtime/UI verification remains pending.

## Release corrections and template verification: 2026-10-30

Added the missing API-bound Charts example to the editable Aurora Data page,
including a typed point-selection handler and tutorial documentation. Preserved
the template's all-components guard. Browser fixtures now load both WOFF/WOFF2
fonts and serve extracted Designer CSS. Report Builder color helpers emit the
final native change before changing selection, and the style workflow expects
the protected Default Charts style. Resource smoke readiness checks the selected
document tab instead of requiring a new unit's name inside its empty source.
Formatted the affected files and regenerated runtime sources/declarations.

Focused browser checks passed for the eight former bundling failures and both
Report Builder cases. Added explicit template coverage: both templates serialize
in all four themes, compile and navigate through every page in real Chromium,
using Preview and exported output. Aurora loads all five bundled chart points
and executes its typed point handler through native browser input. Template
verification passed, with screenshots retained under
artifacts/release-fixes-20261030-200934/templates. Complete npm run validate passed:
1,763 tests in 230 files, no failures or skips, strict TypeScript, lint, generated
sources, formatting and Windows x64 packaging. All 13 Electron variants passed,
including standard development/packaged Charts workflows and both resource
workflows. Final evidence is in artifacts/release-fixes-20261030-200934/REPORT.md.
Local Windows validation is complete; exact-SHA hosted verification on all four
required platforms remains necessary before a release tag. No installer, version
change, commit, push, tag or publication was performed.

## Full local release-candidate validation: 2026-10-30

Executed the requested complete local matrix on the existing Charts/color-input
working tree over 28d08ad170fd44dc115cf0d203945b5c4a1f30df, using isolated Node
26.12.1/npm 12.2.1 and Chrome. Icons, generated sources, strict TypeScript, lint and
Windows x64 packaging passed. Portable tests completed with 1,750 passed,
11 failed and no skips across 229 files. Eight browser cases failed fixture
bundling after Charts introduced font CSS; two Report Builder cases failed color
assertions; one IDE case expected the previous default-style count. Formatting
failed in 15 files. Nine of 13 Electron variants passed. Both standard smokes
stopped because Aurora lacks registered WebCharts; both resource smokes timed out
waiting for ResourceHelpers inside an editor containing export {};. Later standard
workflows were not reached. Original diagnostics and projects are retained;
details and command logs are in
artifacts/release-validation-20261030-195549/REPORT.md. No product/test corrections,
installer, version change, commit, push, tag or publication were performed. Release
remains blocked pending corrections, complete local revalidation and exact-SHA
hosted verification on all four required native platforms.

## Charts preview stays visible while editing: 2026-10-30

Bounded the Charts dialog body to the available viewport and gave configuration
controls their own scroll area. Scrolling the fields leaves the preview in place;
on narrow windows the preview occupies a separate row above the scrollable fields.
Header and Save/Cancel remain visible. Updated existing Electron smoke geometry
interactions and required evidence to cover preview position after scrolling the
controls at desktop/narrow widths and in both themes. Validation was not requested
or run; rendered geometry verification remains pending.

## Shared native color picker responsiveness: 2026-10-30

Centralized native color inputs across Inspector, Styles, Themes, Menu, Charts,
project settings and Report Builder. Continuous native input stays local to the
picker; editor/model updates receive the latest color after 120 ms of inactivity,
or immediately on native change/blur. This avoids rerendering whole editors and
rebuilding previews for each drag sample. External values still synchronize;
unmounting cancels pending work and selection-scoped fields remount on identity
changes. Theme swatches remain immediate, and PWA fields retain accessible inline
validation. Updated existing Electron/browser fixture color interactions to emit
the final native change, including required Charts smoke evidence. No validation
commands were requested or run; native drag responsiveness remains unverified.

## Charts typography and title icon: 2026-10-30

Added independent general/legend font selectors, general/title/subtitle/legend
text colors with inheritance resets, and the existing searchable Lucide picker
for an optional title icon. The shared SVG projection applies these choices in
Designer, the live editor preview and generated applications. Older chart
configurations retain inherited appearance through additive optional/defaulted
fields in schema version 1. The compiler includes selected font faces/licenses;
design-time previews load local font families. Updated the existing Charts smoke
interactions and required evidence for colors/fonts, title icon and save/cancel.
No tests, smokes, typecheck, lint, formatting checks, builds or packaging were
requested or run. Regenerated runtime sources and Monaco declarations with
npm run runtime:sources. Runtime/visual verification remains pending.

## Data Grid and Charts component icons: 2026-10-30

Updated the central registry icons: Data Grid uses the Lucide table glyph with
visible rows and columns; Charts uses combined columns and a trend line. Shared
component rendering applies both icons consistently in the palette and element
tree. Updated the existing Electron palette interactions and required development
and packaged smoke evidence for these glyphs. Validation was not requested or run.

## Charts component: 2026-10-30

Implemented a first-class WebCharts component across the Project Model,
Registry, Designer, browser runtime, compiler and Monaco. The confirmed limit
is five independent API-bound series, with multiple response rows per series.
The editor covers eight chart types, schema-driven label/numeric-value bindings,
presentation controls and transactional Save/Cancel. Typed point-click events
carry label, value and stable series identity. Shared SVG rendering covers missing
categories, negative values, duplicate-label occurrences, keyboard activation,
accessible data tables and extreme finite measurements. Added the protected,
theme-linked Default Charts style and chart/client clipboard reference remapping.
Generated runtime sources and public declarations with npm run runtime:sources;
reusable instances own their subscriptions. Updated existing component/style
fixtures and the real development/packaged smoke interactions and required
evidence for the Charts editor, source limit, save/reopen/cancel and screenshots.
These smoke changes have not been executed. No tests, smokes, typecheck, lint,
formatting checks, builds or packaging were requested or run. No commit, push,
tag, version change or publication was performed.

## Hosted lint correction: 2026-10-30

Inspected all six failed jobs for 9eb7de75ca9c287b14979d6cf7df020b7c1476fe:
release 41054552210 (four platforms) and validate 41054552244 (Windows/Linux).
Every job stopped at the same two no-useless-assignment errors in menu-smoke.ts.
The diagnostic variables were initialized before a loop that always overwrites
both before any read. Removed only those dead initializers and declared explicit
number types; the loop assigns them before evaluating timeout evidence. Retained
strict types, lint rules, smoke deadlines, assertions and compiler changes.

Both runs contain zero artifacts: lint failed before packaging and smoke
execution. This is a new diagnostic-code regression, not evidence of another
macOS Preview timeout. Security passed; icons, generated sources and typecheck
passed before lint in the failed jobs. Saved each failed job's original log and
run/artifact metadata under artifacts/ci-9eb7de7/. No local validation was
requested or run. The original Intel timing correction remains unconfirmed until
the updated commit reaches and passes the native smoke. No commit, push, tag,
installer or publication was performed.

## Tagged release Menu compilation follow-up: 2026-10-30

Release 41047683011 for v0.0.19 / 74fb1ed58f66785378373ebfe317da507534eab9
failed only on macOS Intel in the packaged Menu Interaction F9 smoke. Preflight,
code checks, portable tests and packaging passed; Windows, Linux and macOS ARM
completed their build jobs. Assembly/publication were skipped. The same SHA's
earlier branch release verification 41044475333 and both branch/tag validate and
security runs passed; these do not override the failing tagged smoke.

The failing Preview took 11,007 ms against the unchanged 10-second Menu wait:
typecheck 5,509 ms, bundle build 1,559 ms and observed bundle-output interval
3,260 ms. Its later timeout evidence already contained the published Preview URL.
The successful Intel branch run completed this F9 in 3,751 ms. The logs establish
a timing failure, not an exclusive native scheduler or bundle-output root cause.

Removed the compiler's unnecessary whole-Program invalidation when root files
change. Adding the smoke page/reusable had discarded the previous parser graph;
compatible builds now reuse exact-content SourceFiles while TypeScript reconciles
the current roots, resolves imports and computes strict diagnostics again. The
cache still retains only the latest Program and clears the old host capture.
Menu timeout diagnostics now separate the last poll's result/start/end from the
later evidence timestamp, without changing waits, assertions or required markers.
Retained the original diagnostic archive/project under artifacts/ci-74fb1ed/.
No local validation was requested or run. The correction's native timing and
full success require hosted verification of the updated commit; no commit, push,
tag, version change, installer or publication was performed.

## Hosted Actions follow-up: 2026-10-30

Tracking commit 068dfe86caed5729de79fba55a05a1d80c7aaa15. Security passed;
release verification 41037777200 passed Windows x64, Linux x64, macOS ARM64 and
macOS Intel, including packaged/update smokes, distributables and final assembly;
publication was skipped. Intel portable tests passed after 15m26s.
Validate 41037777128 passed Linux but
failed the Windows packaged smoke: compilation completed in 1,733 ms, then the
Preview navigation failed with Chromium -176 ERR_NO_BUFFER_SPACE. The later
empty-title assertion is secondary to the failed navigation.

Added a Windows startup mitigation for upstream Chromium issue 572515601:
disable TcpPortRandomizationWin before app readiness, preserve other disabled
features, and use the OS default port allocator for ordinary IDE and smoke
sessions. This matches the upstream loopback failure report; hosted logs alone
do not establish the exclusive Winsock cause or prove the mitigation. Load-failure
logs now identify the URL and main/child frame. Retained the original failed
artifact under artifacts/ci-068dfe8/. No local validation was requested or run;
no commit, push, tag, version change, installer or publication was performed.

## Local release-candidate validation: 2026-10-30

The authorized full validation first passed icons, generated sources, strict
TypeScript, lint and 1,720 portable tests (41 browser-dependent skips), then found
15 formatting issues. Formatted those files and regenerated sources. Enabled the
installed Chrome for all 1,761 tests; five browser failures exposed stale Apply
changes/Panel-radius/Monaco-position fixtures and resize handles covering a small
component's center at reduced zoom. Updated the fixtures to the current product
contract and bounded resize hit areas to leave the center draggable; all five
focused native browser cases now pass without relaxed assertions or timeouts.
Final npm run validate passed all 1,761 tests in 229 files with no skipped tests,
plus icons, embedded sources, strict TypeScript, lint, formatting and Windows x64
application packaging. Development, packaged and packaged-update Electron smokes
passed, including the Menu account controls and compiled runtime workflows.
Evidence is retained under artifacts/validation-2026-10-30/. The related RestGo
backend passed go test -count=1 ./... and go vet ./...; its race check cannot start
with CGO disabled and no C compiler. These are local Windows results only: the
exact-commit four-platform hosted release gates remain required. No installer,
version change, commit, tag or publication was performed.

## Persistent project-isolated Preview authentication: 2026-10-29

F9 publications with RestGO persistence/local storage now receive a temporary,
publication-scoped storage capability. SDK credential metadata is validated and
saved atomically with OS encryption under the WebRAD profile, keyed by canonical
project root, project ID, backend URL and storage key. Browser-only storage
adapters restore it before SDK session initialization, persist token rotations
synchronously, notify sibling frames without publishing credentials to browser
storage, and remove the saved entry on logout. Preview ports remain ephemeral;
Stop/rebuild/window close revoke access, including pending writes, while retaining
the encrypted session. Session/memory/disabled modes keep their existing behavior.
When secure OS encryption is unavailable, only isolated main-process memory is
used and a PREVIEW warning is emitted. Added the typed SDK storage-adapter contract
and updated architecture/SDK docs and generated sources. Previous port-scoped
browser sessions require one fresh login; no credentials are migrated across
projects or placed in project/export files. No tests, smokes, typecheck, lint,
builds, packaging or restart validation were requested or run.

## Automatic RestGO email confirmation on any page: 2026-10-29

The shared RestGO runtime now captures email_confirmation_token in query strings,
plain fragments or hash-route parameters before page construction. It strips the
token without navigation, rejects conflicting duplicate values and confirms once
per token without requiring a Menu, authored handler or authenticated session.
Hash routing preserves remaining route parameters. Native runtime messages report
success/failure using document locale; successful confirmation refreshes an existing
SDK identity without signing in the link owner. Listeners are disposed when the
integration is reconfigured. The sibling RestGo handler now updates existing session
email-confirmation snapshots after its successful database update. Updated runtime
and account-flow docs and regenerated embedded sources. No tests, smokes, typecheck,
lint, builds or deployment were requested or run.

## Configurable account email-link destinations: 2026-10-29

Added Email confirmation URL and Password reset URL beside enabled user settings.
Optional user.emailConfirmationUrl/passwordResetUrl persist absolute HTTP(S)
destinations without credentials; blank/missing values use the RestGo server
defaults. Runtime passes the reset URL to resetPasswordForEmail, the confirmation
URL to resendEmailConfirmation, and emailConfirmationUrl to profile updates so
automatic confirmation after an email change uses the same destination. Extended
the SDK and sibling RestGo self-service handlers to accept these optional values,
reusing existing link builders and fragment-token semantics. Omitted/empty resend
bodies remain compatible. Updated docs in both repositories and the existing
Menu smoke interactions/evidence for editing and retaining destinations. Runtime
and Monaco sources regenerated. No tests, smokes, typecheck, lint, builds or
deployment were requested or run.

## Compact account editor and footer feedback: 2026-10-29

Reduced the account dialog to 520px with a compact header/segmented tabs, smaller
photo toolbar, inline email-verification badge and collapsed account metadata.
Removed redundant opening/synchronization copy. Email-change guidance is shown
only when needed. Form-associated primary buttons live beside Close in a fixed,
padded footer; only the body scrolls. Save profile reflects actual draft changes.
Status/error/success feedback now belongs to the footer and is hidden when idle,
fixing the unpadded message shown against the dialog edge. Mobile keeps 44px action
targets, 16px inputs, safe areas and a full-height shell. English/Portuguese copy
and generated runtime sources are synchronized. Existing Menu smoke option/icon
contracts remain unchanged; no account-popup runtime or visual validation was
requested or run. No tests, smokes, typecheck, lint, builds or deployment ran.

## Menu user settings language: 2026-10-29

Added **User settings language** beside enabled user settings in Brand & user,
with English and Portuguese choices. Optional user.settingsLanguage persists en
or pt-BR in the shared configuration, defaulting legacy/new Menus to English.
Localized account-editor copy, buttons, photo flow, account states, feedback,
validation and SDK error messages, plus the icon accessible label and dialog lang.
User identity/content remains unchanged. Public types, Monaco and generated runtime
sources are synchronized. Updated the existing Menu smoke interactions and runner
evidence for both language choices. No tests, smokes, typecheck, lint or builds
were requested or run.

## Menu profile icon-only interaction: 2026-10-29

The profile photo/name/description now render as informational content. Only the
separate accessible settings icon is clickable and keyboard-focusable. It opens
the built-in account editor when enabled, or raises the existing OnUserClick for
authored actions otherwise. Removed the profile-wide hover and pointer cursor.
Updated the existing Menu smoke contract and documentation; regenerated runtime
sources. No tests, smokes, typecheck, lint or builds were requested or run.

## Account photo picker polish and permission diagnosis: 2026-10-29

Replaced the native file-picker chrome with a themed, keyboard-accessible Choose
photo button, upload icon and truncated filename with a full-name tooltip. The
native input remains hidden and continues to feed the existing photo preview/save
flow. Legacy backend 403 administrator-permission errors now explain that the
account operation is unavailable on the server, rather than implying the user
needs administrative privileges. Source inspection confirms the error originates
in RestGo's administrative authorization middleware; local /auth/profile dispatch
already precedes that middleware. Focused unauthenticated GET requests to
https://api.atentor.com/auth/profile and /auth/profile/email-confirmation both
returned 401, whereas the new handlers reject GET with 405 before authentication.
Together with the reported authenticated 403, this shows the published instance
is not serving the new self-service dispatch (outdated backend or proxy routing).
GET /auth/session returned the expected 401 control response. No credentials or
account writes were used. Local Docker is unavailable. No backend deployment,
builds, test suites or visual smokes were run.

## Menu current-account settings: 2026-10-29

Added opt-in user.settings and the Menu configuration option **Enable user settings**.
It enables the visible RestGO-bound profile and opens a separate native account
dialog with Profile/Security tabs, mobile full-screen layout, keyboard/focus support,
photo preview/save/removal, profile/email/password editing, confirmation/reset email
requests and logout. Account ID/activation/verification are readonly. Credential
changes require the current password and revoke all sessions. Runtime subscriptions,
photo object URLs, drafts and pending requests are disposed with the editor/Menu.
Public typed openUserSettings/closeUserSettings and SDK updateUser/resendEmailConfirmation
are included in generated sources and Monaco declarations. Added the corresponding
JWT-only self-service endpoints in the sibling RestGo repository; deployment of that
backend is required. Updated existing Menu smoke interactions and runner evidence.
No tests, smokes, typecheck, lint, builds, packaging or deployment were requested/run.

## Remove custom page Route path: 2026-10-29

Removed Route path from the Page registry/Inspector and creation defaults.
Compiler routes, HTML metadata and runtime projections now use lowercase page
names, with mandatory /index and /404. Project normalization removes obsolete
root props.routePath values while preserving IDs and page content. Readonly
runtime this.routePath continues to report the actual automatic route. Updated
existing routing fixtures, documentation and Electron Inspector evidence.
Regenerated runtime sources. No tests, smokes, typecheck, lint or builds were
requested or run.

## Menu RestGO current-user binding: 2026-10-29

Added **Brand & user > User profile > Bind to current RestGO user**. The optional
`user.bindToCurrentUser` flag defaults to false for legacy and new configurations.
Runtime uses the project SDK snapshot/auth notifications to project the user's
name, email, session photo and online status, hiding the profile without a session.
Subscriptions are released on unbinding/disposal. Manual values remain saved and
serve as Designer/configuration-preview samples; session identity is never persisted.
The public typed Menu configuration and generated runtime/declarations include the
flag. Updated the existing Electron Menu workflow and required runner evidence for
the checkbox and manual-field disabling. Runtime sources were regenerated; tests,
smokes, typecheck, lint and builds were not requested or run.

## Release validation repairs and hosted verification: 2026-10-29

The requested commit/push and GitHub Actions follow-up includes the accumulated
template, theme, HTML tutorial and Menu changes below. Updated existing tests to
use Apply changes, keyboard-accessible palette titles, the current project-folder
hint, issue-count control and Monaco cursor metadata. The runtime completion
contract excludes design-only Menu definition selection/actions. The Inspector
margin case now supplies a new authoritative value after its simulated draft
edits, exercising the intended external-model update.

Preview startup smoke now expects the route synchronization script injected by
publication. Styles smoke scopes the selected style to its library and compares
the Roboto face, size and weight across themes while compiler CSS can update the
fallback stack. Failure diagnostics include computed typography. A real isolated
Electron probe confirmed that Enter key transitions alone do not insert a newline
into a textarea; the list-editing smoke now includes the native character event.
Another isolated Electron probe confirmed that sandboxed inline HTML rejects
`WebFrameMain.executeJavaScript`. HTML smoke reads the owned iframe through the
DevTools DOM/CSS protocol, locating its target from the parent DOM node
and cleaning up its sessions. Script permissions and same-origin isolation stay
unchanged; content, computed CSS, geometry and screenshot requirements remain.
The HTML declaration generator uses the repository Prettier configuration, so
generated-source integrity and formatting checks agree. Applied required
repository formatting and regenerated embedded runtime sources. All existing
smoke requirements, deadlines, sandboxing and worker limits remain intact.

Hosted verification of the final commit is required before release readiness.
No publication or tag creation is included in this verification request.

The next development smoke reached shared Menu compilation and exposed a real
generator error: static `WebMenu.fromElement` calls were classified as type-only
imports. The AST import classifier now retains value imports for static member
access, alongside constructor and extends references. Strict typecheck passed
after this repair. Earlier smoke failures and focused test logs remain retained.

The complete local portable rerun passed 1,720 tests with 41 skipped and one
remaining stale Scale input selector. Updated it to the numeric draft editor's
`spinbutton` role; the focused style integration workflow then passed. Hosted
verification must use the resulting follow-up commit rather than the first push.

The HTML document inspector now refreshes child-target availability after reading
the owner node, handling initial srcdoc mounting within the unchanged readiness
budget. An isolated Electron probe exercised five publications with the empty
sandbox retained; the complete development smoke then passed, including native
shared Menu persistence/Interaction and the final renderer workflow evidence.

Hosted quality on Linux passed the complete validation but timed out locating the
initial sandboxed HTML document in development smoke. The HTML inspector now
uses the debugger frame tree to resolve in-process documents rather than relying
on the Electron child-frame URL/process projection, and retains the last owner,
target/tree or evaluation result in timeout diagnostics. Both isolated-process
and same-process local probes retain the empty sandbox. Hosted confirmation of
this Linux follow-up remained required; no deadline or assertion was removed.

Commit `593202f` subsequently passed security and complete release verification
on Windows x64 and both macOS architectures. Linux packaged smoke and both
development quality smokes failed because the isolated execution context returned
no matching heading, despite finding the iframe. Replaced execution-context
evaluation with native DevTools DOM text, computed CSS and box-model inspection,
covering both embedded and out-of-process documents. Local probes confirmed the
same heading, text, colors, four padding edges, nonzero geometry and empty sandbox
in both process arrangements. Fresh hosted verification is required for this
follow-up; exact content, isolation, screenshot and timing requirements remain.
The complete local development smoke, strict typecheck and focused main-process
lint passed with the native DOM/CSS inspection in place.

The next hosted Linux release job exposed a process-fixture heartbeat race after
pipe closure. Its regression now observes the owned descendant's Linux kernel
exit/zombie state before comparing heartbeat samples, within the existing shared
two-second cleanup budget. It still requires closed output, a stopped descendant,
unchanged subsequent heartbeat, a live unrelated process and the original total
duration bound. No production termination deadline changed. All five focused
process-deadline tests passed locally; native Linux execution remains required.

For `f609daa`, complete Windows quality and macOS ARM release verification passed.
Linux development smoke passed; its subsequent packaged smoke read the previous
`<p>HTML content</p>` document while the iframe already held the new srcdoc. The
DOM inspector now prioritizes a live child target over an owner's potentially
stale embedded document during process transitions. Node IDs invalidated by a
document navigation return to the original readiness loop with diagnostics;
unrelated protocol failures still propagate. A real content-replacement probe
and strict typecheck passed locally. This follow-up and the Linux process-fixture
repair require a fresh exact-SHA hosted run.

`f4090a0` passed the Linux process fixture, but native DOM inspection confirmed
that the current child target itself retained default HTML after its srcdoc
attribute changed. The runtime setter now replaces inline srcdoc directly,
without removing it first and scheduling a competing fallback navigation. When
switching to HTTPS embeds, it sets the destination before removing srcdoc's
precedence. Permissions are restricted before either source change; inline
documents keep an empty sandbox and remote embeds retain their existing token
allowlist. Regenerated embedded runtime sources and documented replacement
semantics. Final native confirmation remains required.

`d926370` passed complete non-publishing release verification on Windows x64,
Linux x64 and both macOS architectures, including assembly. Security passed.
Quality still failed HTML inspection in Windows development and Linux packaged
smoke: the owned child document retained default content after the source
attribute changed. The shared React projection now keys the iframe by its HTML
source, giving a changed source a fresh browsing context instead of allowing an
older navigation to commit over it. Its empty sandbox is present at creation;
stable model IDs, selection and geometry remain projected from the same node.
Native smoke assertions, required evidence and deadlines remain unchanged.
This follow-up still requires exact-SHA hosted verification.
Local strict typecheck, focused lint/formatting and all 19 shared component-view
tests passed. The complete development smoke, host package build, packaged smoke
and packaged update smoke also passed with the fresh-context projection.

## Local release-candidate validation: 2026-10-29

Executed the full requested local Windows candidate sequence against the dirty
checkout based on `545a40897cf7968b0313eca624e5d97399e88bc1`. Fixed strict
style-length narrowing in the project-chooser smoke, Menu callback dependencies,
RestGO pending-change callback dependencies, and control-character validation
without disabling lint rules. Icons, generated sources, strict typecheck and lint
then passed. Portable tests finished with 1,710 passed, 11 failed and 41 skipped
across 229 files (189 passed, four failed and 36 skipped). Failures cover seven
App integration cases, two RestGO event-focus fixtures, Menu metadata/completion
parity and the Inspector margin projection. Separate formatting validation found
56 files requiring formatting; these were not mass-rewritten.

Packaging completed, but development, packaged and packaged-update smokes all
stopped at the Preview HTTP HTML comparison: publication now injects the route
notification script while the expected HTML only injects the base element.
Their later UI/update interactions did not run. Logs are retained in
`artifacts-release-{validation,validation-lint-failure,format,build,development,packaged,updates}.log`;
original smoke logs, metadata and fixture projects are under `artifacts/smoke/`.
The host uses Node 24.19.0/npm 12.2.0, below the declared Node 26.12.1/npm 12.2.1
requirements. This candidate is blocked; no installer, tag or publication was
created. No final-SHA four-platform hosted verification was performed.

## Menu user action icon: 2026-10-29

Replaced the profile row's double chevron with Lucide `user-round-cog`, conveying
user settings. The shared runtime updates the modal preview, Designer, compiled
Preview and exported applications. Existing Menu SVG geometry smoke interactions
continue to cover this icon. Validation was not requested and was not run.

## Menu mobile icon position: 2026-10-29

Added **Behavior & layout → Mobile icon position** to the dedicated Menu dialog,
with Left/Right choices and a live mobile preview. The saved `mobileIconPosition`
configuration controls the shared runtime hamburger placement in Designer,
compiled Preview and browser exports. Missing values default to Left. Updated
the existing Electron smoke interactions and required development/packaged
evidence for the modal preview, persistence and compiled mobile geometry.
Validation was not requested and was not run.

This file tracks current implementation scope, unresolved work, and relevant
verification records. Detailed contracts belong in the [documentation index](docs/README.md).
Superseded per-edit notes and early milestone tables remain available in Git
history. Historical passing results do not certify the current checkout.

## Shared button polish across themes: 2026-10-29

Reviewed Aurora, Prism and WebRAD against the Flat refinements. Moved medium
button text (500) and 27px icons into the shared Default Button metadata, keeping
Roboto and existing alignment. Updated the bundled example style libraries.
Aurora's gradients and adaptive text remain; Prism Light now brightens violet
and coral on hover. WebRAD keeps neutral IDE fills and uses its existing editable
Selection color when pressed, separating that state from hover.

No corner radii or Flat colors changed. Existing saved/custom user styles remain
project-owned. Updated existing model expectations and Electron smoke definitions
and required evidence for every template/theme presentation, Prism hover, WebRAD
pressed state and rendered medium-weight Designer/Preview button text. Tests,
smokes, typecheck, lint, formatting checks, builds and packaging were not
requested or run.

## Card and button corners: 2026-10-29

Panel cards and buttons now use 8px corners across both project templates and
all four Light/Dark presets, including Data Grid cell buttons. Prism and WebRAD
retain their other control appearances. Updated the materialized examples, the
tutorial's embedded HTML card, creation card previews and picker card shells.
Existing user projects keep their saved/custom styles.

Updated existing model expectations and Electron smoke definitions/evidence for
all template/theme radii and rendered 8px Designer/Preview buttons. Tests, smokes,
typecheck, lint, formatting checks, builds and packaging were not requested or run.

## Template button alignment: 2026-10-29

Default Button now seeds `justifyContent: 'start'` and `textAlign: 'left'`, with
the icon before the caption. Both project templates and all four theme presets
inherit the same editable style metadata. The bundled Aurora Workspace and Hello
WebRAD examples use the same alignment. Icon/text spacing and vertical centering
remain unchanged, and existing user projects retain their saved style choices.

Updated the existing default-style expectation and Electron smoke definitions
for all template/theme combinations and rendered Designer/Preview alignment
parity. Both smoke runners require the updated evidence. Tests, smokes, typecheck,
lint, formatting checks, builds and packaging were not requested or run.

## Flat theme palette and corners: 2026-10-29

Flat uses near-white Light surfaces and neutral graphite Dark surfaces, with
balanced blue accents and coordinated text, borders and scrollbars. Blue button
fills share the same normal, hover and active colors in Light and Dark, with
hover lighter than normal. Primary and accent buttons use white text in both modes.
Flat button text uses Roboto Medium (500) for a slightly lighter weight, with
27px icons in both modes.
Turquoise accents and status colors retain their vivid palette. New Flat projects
materialize solid Default styles with 8px card/button corners, including Data Grid
cell buttons, and 6px corners on other controls.
Both creation previews reflect the palette and radius. Saved projects keep their
authored colors and styles.

Updated existing Electron chooser smoke definitions and both runners' evidence
requirements for white/graphite surfaces, softer blue, brighter hover, preview
radius and materialized style radii.
No tests, smokes, typecheck, lint, formatting checks, builds or packaging were
requested or run.

## Project template polish and HTML example: 2026-10-29

Fixed Examples & Tutorial creation failing its complete-component catalogue
guard after HTML was registered. Media now includes a local, editable HTML/CSS
card with a typed WebHtml instance. Updated the materialized example and its
generated Media declarations while preserving existing component IDs and
authored sources.

The creation dialog keeps the project name, location hint and actions visible
while options scroll. Compact template previews follow the selected theme;
radio labels/descriptions are explicit, and creation errors no longer mark a
valid project name as invalid or expose Electron's transport prefix. The Blank
project default and independent Light/Dark theme choices remain available.

Updated the existing Electron chooser smoke and both runners' required evidence
for template construction, HTML content, theme-aware previews and visible
creation actions after scrolling. These are definitions, not passing results.
Source generation for the materialized example completed; tests, smokes,
typecheck, lint, formatting checks, builds and packaging were not requested or run.

Documentation: [Project format](docs/project-format.md),
[Tutorial guide](examples/aurora-workspace/README.md).

## IDE UX improvements: 2026-10-29

Implemented the 19 findings from the approved static UX review: pending RestGo
and Settings drafts, truthful Apply/Save feedback, ListBox/numeric drafts,
transactional multiple-selection events, Settings validation navigation, Menu
subtree undo, nonintrusive live Problems, inline Explorer rename/search feedback,
keyboard trees/tabs/dividers/palette insertion, Preview error recovery/live route,
build result attribution, inherited style values, zoom-independent resize targets
and actionable welcome controls.

Native pending-editor IPC is separate from project dirtiness, including local
Inspector field drafts. Save/Preview confirm the focused field without stealing
focus, and invalid numeric input prevents the action with an inline error.
Preview reporting is injected only into IDE publications with origin/source/payload checks;
generated exports and the project format are unchanged. Updated existing smoke
interactions and evidence requirements are definitions, not execution results.
No tests, smokes, typecheck, lint, formatting commands, builds or packaging were
requested or run. Source/diff review also corrected contextual reusable events,
mixed-value cancellation, overlapping resize targets, asset keyboard navigation
and background project updates that could otherwise dismiss exclusive Preview.

Documentation: [IDE editing and navigation](docs/ide-workflows.md).

## Application menu cleanup: 2026-10-28

Removed the unused, empty Component section from the native application menu.
The existing Electron shell smoke now asserts its absence, with required
evidence in both development and packaged runners. Validation was not requested
or run.

## IDE status bar removal: 2026-10-28

Removed the IDE footer status bar, its component and obsolete component tests,
styles and theme tokens. The workbench now occupies the released height.
Existing toolbar save feedback and Problems navigation remain available.
Electron smoke cursor/selection checks now observe Monaco DOM metadata populated
from its editor model; rendered caret and source assertions remain intact.
Both smoke runners require evidence of the absent footer and full-height layout.
Tests, smokes, typecheck, lint, formatting checks, builds and packaging were not
requested or run.

## Reusable creation dialog cleanup: 2026-10-28

Removed Responsive menu from the reusable-component creation choices. Its
internal factory remains available to the existing Aurora project template;
saved reusable Menus keep their runtime support. The dialog creates a blank
composition directly and hides Template while only one public choice exists.
New shared Menus continue to come from the component palette or Menus folder.

Updated the existing Menu Electron workflow to assert the obsolete chooser is
absent and compose its reusable through the normal Menu palette. Both runners
retain their required reusable and native Menu evidence. No tests, smokes,
typecheck, lint, formatting checks, builds or packaging were requested or run.

## Native shared Menu definitions: 2026-10-28

Menu palette insertion now creates or reuses a project-level definition without
requiring a reusable component. Definitions live in the Explorer's Menus folder,
own a WebMenu root and authored `menus/Name.ts`, and are referenced by stable ID
from ordinary WebMenu placements. The Inspector selects, creates, duplicates and
opens shared definitions. Configuration and style resolve from the definition;
placement layout, visibility, page handlers and runtime state remain independent.
Shared configuration dialogs identify their definition and placement count.

Generated page/reusable members use the concrete authored Menu class, including
custom methods, through the existing implicit-this language contract. Runtime
factories construct each physical class once, initialize the saved placement
before its authored constructor, and bind internal handlers before page handlers
without replacing either or losing synchronous cancellation. Nested reusable and
repeating-row placements receive the same factory contract and disposal path.

Persistence includes Menu documents and owned generated/authored files in the
existing atomic save, rename/archive, save-as and reopen lifecycle. Invalid links,
duplicate identities, destinations, styles and theme colors are rejected. Linked
placements do not persist configuration copies. Existing local Menus and authored
reusable Menu compositions remain unchanged. Shared edits use the definition's
document history; changing the definition of a placement is undoable locally.

Updated the existing Electron Menu workflow and required evidence to cover native
palette drag, shared persistence, typed internal/page handlers, cancellation and
independent state in two placements alongside the legacy reusable interactions.
`npm.cmd run runtime:sources` completed successfully. Tests, smokes, typecheck,
lint, formatting checks, builds and packaging were not requested or run.

Documentation: [Menu](docs/menu.md), [Project format](docs/project-format.md).

## Panel, Group and HTML aspect ratios: 2026-10-28

Added Registry-backed `aspectRatio` choices `none`, `1:1`, `4:3`, `3:4`, `16:9`
and `9:16` for Panel, Group and HTML. Missing/initial values mean free sizing.
The Project Model validates the optional property without a format migration.
Typed runtime classes, Monaco declarations and embedded sources share the
`WebAspectRatio` contract. Video Player keeps its existing narrower public enum.

Extended the existing shared layout projection to the additional presets,
floating Panel anchors and fit-content containers. Width drives height while a
ratio is active; saved vertical rules remain intact. The Designer disables
height editors and offers only available horizontal resize handles. Floating
resize commits retain the free height. Root surfaces keep their existing owner
sizing contract. Documentation: [Aspect ratios](docs/aspect-ratio.md).

Updated the existing HTML Electron workflow and development/packaged required
evidence for Panel/Group/HTML ratio selection, free restoration, saved heights,
resize handles and compiled geometry after runtime width changes. This updates
smoke definitions only. No tests, smokes, typecheck, lint, formatting checks,
builds or packaging were requested or run; source regeneration is recorded
separately from verification.

## HTML component: 2026-10-28

Added the Registry-backed Standard > HTML visual component (`WebHtml`) for HTML
fragments and complete documents. The Inspector uses generic `multiline` string
metadata to preserve authored markup, whitespace and CSS in `props.html`; the
accessible frame name is `props.title`. Existing project serialization and
history commands remain the source of truth without a format version change.

Designer and browser runtime share script-disabled, opaque-origin `srcdoc`
rendering for inline markup. Standalone cross-origin HTTPS iframe snippets are
projected directly as external frames, preserving their media permissions,
referrer policy and actual remote origin for YouTube-style embeds. IDE/Preview
CSP permit HTTPS frames; Preview delegates media permissions. Raw markup never
receives script/same-origin sandbox tokens. Designer frames are inert for canvas
gestures; runtime enabled state controls interaction. Outer styles remain
separate from embedded CSS.

The public runtime class exposes `html`, `title`, `clear()` and `onLoad`, with
generated declarations and embedded runtime sources for Monaco, page/reusable
instances, compiled Preview and exports. The frame has no access to IDE IPC.

Updated the Electron workflow and development/packaged evidence requirements for
real HTML palette insertion, multiline editing, saved markup, Designer rendering,
CSS isolation, compiled F9 sandbox and geometry. The same flow now retains a
separate HTTPS embed fixture and requires direct
source, saved markup, sandbox, media permissions and referrer-policy evidence in
Designer/F9 without relying on provider connectivity or claiming actual playback.
No tests, smokes, typecheck, lint, formatting checks, builds or packaging were
requested or run. See [HTML](docs/html.md) for the public contract and limitations.

## Responsive Preview viewports: 2026-10-28

The exclusive Preview toolbar now offers Desktop (available width), Tablet
(768 px), and Mobile (390 px), reusing the Designer viewport widths. Switching
resizes the existing application iframe without rebuilding or reloading it.
Fixed widths center in the available space and remain exact through horizontal
scrolling when the IDE window is narrower. Compact icon controls retain their
accessible labels; Stop remains visible. Each Preview session starts at Desktop,
independently of Designer UI state and without changing the Project Model.

Updated the existing Electron Preview workflow to click the real controls and
assert selected state, iframe geometry, browser media queries, and preserved
application document/form state before returning to Desktop and clicking Stop.
Development and packaged runners require this viewport evidence. No tests,
smokes, typecheck, lint, formatting checks, builds, or packaging were requested
or run. Runtime code and persisted formats are unchanged.

## Isolate IDE compilation after 71c9f3d: 2026-10-27

[Release 40592211180](https://github.com/Atentor/WebRad/actions/runs/40592211180)
passed Windows, Linux and macOS ARM64; quality/security passed. Intel again failed,
this time on horizontal Menu F9. Bitmap delivery was stopped, but native bundling
remained pending for 15,700 ms after 2,909 ms of preparation. The mitigation is
insufficient and has been removed. Do not claim the offscreen hypothesis was the
exclusive proven cause. Original log is retained under
`artifacts/github-actions-71c9f3d-20261027/`.

Move the IDE's compiler execution into one owned utility process with a separate
V8 heap/event loop. Preview, Debug, Deploy, Native frontend generation, live styles
and smoke fixture compilation use typed request/result/progress contracts and a
sequential queue. Preserve the public Node compiler API, strict diagnostics,
source caches, native dependencies, resource environment and browser-only output.
Main keeps trust/root checks, Save, destination grants and Preview publication.
Phase logs identify actual compiler PID/CPU/heap/RSS. Outstanding work rejects on
child crash; shutdown rejects pending calls and terminates the child. Failed calls
are never retried. Forge builds the separate entry in development and packaging.

Existing IPC test mocks now target the service adapter, preserving their original
assertions; no test cases were added. Native sampling includes the owned esbuild
parent when it differs from the browser. The existing functional deadlines, frame
and screenshot evidence, two Vitest workers, sandbox and release gates remain.
No local validation was requested or run. Further authorized exact-SHA hosted
verification is required before claiming this architectural repair is confirmed.

## Offscreen bitmap allocation during hidden compilation: 2026-10-27

Exact commit `07ae25530435792f60d7bb63453537989ba2751c` again failed only on
Intel in [release 40589301580](https://github.com/Atentor/WebRad/actions/runs/40589301580).
Quality/security and the other three platform builds passed. This failure was
the initial page-title F9, before Menu, after typecheck and runtime preparation.
The bundle remained pending for 26,464 ms. The owned process snapshot showed
main CPU at 79.2%, software compositor CPU at 82%, main RSS about 1.5 GiB, and
sleeping esbuild at 0%. Native sampling produced no usable thread stacks; it
does not prove an exclusive native deadlock. Original logs/samples are retained
under `artifacts/github-actions-07ae255-20261027/`.

Review of Electron 45's `OffScreenRenderWidgetHostView::OnPaint` and
`WebContents::OnPaint` found full-frame bitmap copying and NativeImage creation
on every offscreen paint, even without a JavaScript paint listener. NativeImage
reports that pixel memory to V8, triggering GC pressure in the same isolate as
strict TypeScript and the esbuild plugin bridge. This is a concrete unnecessary
allocation path compatible with the observed CPU/RSS spikes, not a claim that
the failed native report identified the exclusive cause.

Hidden smoke windows now stop unused paint-event bitmap delivery. Electron's
SetPainting changes the consumer's active state, separately from compositor
frame scheduling; keep offscreen rendering and background timer settings.
Real capturePage screenshots, geometry, Monaco cursor/input/frame evidence,
Preview, and all deadlines remain required. Normal IDE windows are unchanged.
V8 profiling is now opt-in via `WEBRAD_SMOKE_CPU_PROFILE=1`, so final hosted
verification exercises the correction without an active CPU profiler.
No local validation was requested or run. Native final-commit CI is pending.

## Keep slow-success evidence: 9b11a9a, 2026-10-27

Exact commit `9b11a9a98717bfbf0bc314daf6f74836bf6a0ffd` passed all four
platform builds in [release 40587121234](https://github.com/Atentor/WebRad/actions/runs/40587121234),
including Intel's complete Menu/reusable F9 and update smoke. Quality and security
passed. Intel's reusable bundle still took 4,339 ms, with 3,446 ms of main CPU,
heap dropping from 405 to 218 MiB and RSS rising to 1,813 MiB. A diagnostic-only
change and one green run do not establish a permanent compiler correction.

Successful runners previously removed the profiles/native samples with their
temporary directories. Preserve existing macOS measurements on success too,
without preserving browser profiles, projects or changing functional results.
Upload them under a separate `compiler-diagnostics-*` artifact, outside assembly's
`release-*-*` pattern. Include the packaged main source map to interpret minified
CPU frames. Existing failure artifacts remain intact. Another authorized hosted
execution is needed to retrieve these measurements; no local validation ran.

## macOS Intel diagnostic follow-up: 7067bd3, 2026-10-27

The authorized hosted run passed Windows, Linux, macOS ARM64, quality and
security. [Release 40545084526](https://github.com/Atentor/WebRad/actions/runs/40545084526)
failed only on Intel (`122333553598`) during the initial Menu F9. At sampling,
Electron was runnable at 63.9% CPU with 1,578,196 KiB RSS; esbuild was sleeping
at 0.0% CPU with 51,936 KiB RSS. This snapshot does not prove a Go deadlock.
The original log/project and process listing are retained under
`artifacts/github-actions-7067bd3-20261027/`.

Both native samples exceeded the diagnostic subprocess cap before report output.
Keep the one-second sample, capture symbols before target exit (`-mayDie`), and
allow bounded report generation to finish after the original functional result.
This changes only diagnostic finalization, never build or assertion deadlines.
For the automated Intel Menu workflow, also record a local V8 CPU profile into
`native-diagnostics/menu-main.cpuprofile` in finally, including functional failure.
No inspector port is exposed, and profiling errors preserve the original result.
Native evidence is still required before a source correction can be certified.
No local validation was requested or run; further hosted execution is authorized.

## macOS Intel stall: failed workaround and native stack collection, 2026-10-27

Inspected exact commit `47ccce061978ad1d97609219a31a1c2ec547546d` and the supplied
log. [Validate 40538022323](https://github.com/Atentor/WebRad/actions/runs/40538022323)
and [security 40538022385](https://github.com/Atentor/WebRad/actions/runs/40538022385)
passed. [Release 40538022322](https://github.com/Atentor/WebRad/actions/runs/40538022322)
passed Windows, Linux, and macOS ARM64; Intel job `122308647922` again failed.
It stopped at the initial Menu F9, before reusable Interaction, so the recurring
bundle-phase failure is not exclusive to the reusable fixture.

The failed bundle began at 16:25:27.689 UTC after 2,421 ms of strict typecheck and
74 ms of preparation. It remained pending at 16:25:40.864 UTC, with Saved and
disabled Run. Earlier in the same process, a completed bundle took 8,380 ms and
6,623 ms of main-process CPU while the JS heap fell from 409 MiB to 205 MiB.
That is compatible with significant JavaScript/GC work; the existing brackets
cannot identify an exclusive native Go deadlock. Both preceding mitigations
failed to establish a resolution. Removed the ineffective single-P override.

Prepared evidence collection before changing the execution model again:

- The parent smoke runner observes compiler progress. After three seconds in a
  bundle phase on macOS it collects only the owned process tree, its CPU/RSS,
  and one-second native samples of Electron and esbuild. It remains independent
  of the Electron event loop, does not inspect unrelated processes or command
  arguments, and does not retry builds or change the functional deadlines.
- Process listing and sampling have bounded subprocess timeouts. Sampling errors
  are retained as diagnostics without replacing the original result. Finalization
  waits for an already-started capture before preserving/removing its directory.
- Both real runners retain `native-diagnostics/` in failure artifacts. Existing
  isolated-runner fixtures copy the new helper; no test cases were added.

The original full job log is under `artifacts/github-actions-47ccce0-20261027/`.
This change prepares a diagnostic run; it is not a proven correction of the stall.
The user subsequently authorized committing/pushing this diagnostic change and
executing the GitHub CI workflows. Native Intel stack evidence is still required;
the authorized hosted run will determine the next correction. No local test/build
matrix has been run as part of this diagnostic change.

## Native esbuild workaround for repeated macOS Intel stalls: 2026-10-27

Inspected exact commit `41b6f2a8c6e521064549155b49d1eb7c9b8b569a`:
[validate 40532064142](https://github.com/Atentor/WebRad/actions/runs/40532064142)
and [security 40532064211](https://github.com/Atentor/WebRad/actions/runs/40532064211)
passed. [Release verification 40532063982](https://github.com/Atentor/WebRad/actions/runs/40532063982)
again passed Windows x64, Linux x64, and macOS ARM64. macOS Intel job
`122287405778` failed at the same reusable Menu F9. The macOS activity guard was
active and released on failure, so it did not resolve the observed stall.

The last compilation completed strict typecheck in 2,447 ms and prepared the
runtime in 55 ms. Native bundling started at 15:49:26.315 UTC with main-process
heap 407/452 MiB and RSS 1,116 MiB. No bundle completion arrived before the
15:49:37.417 UTC timeout; Saved was present, Run was disabled, and Preview was
still building. The preceding bundle phase took 463 ms. Reviewing the retained
project found no source-graph explosion, unresolved public imports, or concurrent
F9 builds.

Read-only inspection of the official `@esbuild/darwin-x64@0.28.2` executable
confirmed embedded Go `1.26.5`. Upstream [Go issue 81759](https://github.com/golang/go/issues/81759)
documents a Go 1.26 scheduler/GC race with blocking pipe syscalls; its reproducer
avoids the race with `GOMAXPROCS=1`. The esbuild service uses blocking stdin/stdout
pipes and awaits host replies, matching that class of failure. This is stronger
evidence than the earlier power-management hypothesis, although the failed job
has no native Go stack proving the exact race.

Applied `GOMAXPROCS=1` only around the synchronous call that starts esbuild on
Darwin x64. The pinned JavaScript API spawns its native service before returning
the build Promise; the host environment is restored in `finally` before any
await, including synchronous errors. Only the native service inherits the limit.
This preserves esbuild 0.28.2 and its security fixes, all original strict checks,
browser output, smoke deadlines, and Vitest worker scheduling. Native Go bundling
on Intel uses one execution slot until an official fixed binary can replace the
workaround; the other platforms retain their existing behavior.

Original job log, failure archive/project, upstream binary metadata, and diagnosis
are retained under `artifacts/github-actions-41b6f2a-20261027/`. No local tests,
validation checks, builds, packaging, workflow reruns, commits, or pushes were
requested or executed. Confirmation on the final hosted Intel commit is pending;
remove the workaround only after verifying an updated native toolchain there.

## Remaining macOS Intel smoke stall for e1c5294: 2026-10-27

Inspected exact commit `e1c5294081dbd3a251246184c03607364ef44a8d`:
[validate 40526361466](https://github.com/Atentor/WebRad/actions/runs/40526361466)
and [security 40526361348](https://github.com/Atentor/WebRad/actions/runs/40526361348)
passed. [Release verification 40526361351](https://github.com/Atentor/WebRad/actions/runs/40526361351)
passed Windows x64, Linux x64, and macOS ARM64, including their packaged/update
smokes and distributables. Only macOS Intel job `122267090601` failed; assembly
and publication were skipped. This confirms the preceding focus/Explorer fixes
on those completed workflows without certifying the pending local edits.

The Intel job passed strict checks, tests, packaging, desktop/mobile Menu focus,
and horizontal flyouts. Its reusable Interaction F9 began at 15:20:46.893 UTC;
typecheck took 3,538 ms, module loading 1 ms, and runtime selection 37 ms.
`bundle-build` began at 15:20:50.718 UTC and did not complete before the smoke
reported the still-building Preview at 15:21:13.253 UTC. Its previous native
bundle took 915 ms. The original log proves a stall in this phase, but cannot
distinguish native service latency, scheduling, or main-process work/GC.

Applied a conservative environment mitigation and diagnostic improvements:

- Hold `prevent-app-suspension` only during automated hidden macOS smokes; release
  it before every explicit exit and on normal quit. Offscreen rendering addresses
  the renderer; the main/native work also needs an active power assertion. Apple
  documents hidden apps without IOKit assertions as App Nap candidates. This
  prevents that known throttling mechanism; App Nap is not a proven exclusive
  cause of this failure, and hosted Intel confirmation remains pending.
- Prepare the selected runtime adapter AST during `bundle-selection`, before
  entering the native esbuild RPC. Plugin source callbacks now return prepared
  text rather than running that synchronous transform inside `bundle-build`.
- Log main-process CPU, heap, and RSS with phase timings when diagnostic logging
  is enabled. Preserve Save, Run-disabled, and iframe URL in Menu timeout evidence.
  No authored source or credentials are included in these measurements.

Original full job log and failure project/archive are retained under
`artifacts/github-actions-e1c5294-20261027/`. No tests, validation checks, builds,
packaging, workflow reruns, commits, or pushes were requested or executed locally.
Assertions, deadlines, worker limits, renderer isolation, and release gates are
unchanged. These edits are not yet verified on the hosted macOS Intel runner.

## GitHub Actions focus and Explorer corrections for 0de22b8: 2026-10-27

Inspected all six failed jobs on `0de22b8c834a18e4bdf536fe64ac8e264be36ef8`:
[validate 40521416402](https://github.com/Atentor/WebRad/actions/runs/40521416402)
and [release 40521416036](https://github.com/Atentor/WebRad/actions/runs/40521416036).
All six passed strict code checks, formatting, portable tests (1,725 passed,
41 optional skips per suite), and packaging. Security `40521416216` passed.
The macOS Intel job also completed: its packaged smoke reached the same Explorer
cleanup failure as Windows, Linux, and macOS ARM. Assembly and update smokes did
not run after the failure.

Implemented the two causes shared by those jobs:

- Development Preview is a separate renderer. Enabling its focus emulation after
  focusing the iframe made `document.hasFocus()` true while input `:focus` and
  `:focus-visible` stayed false. Transfer focus to the real Stop control, activate
  the child target, then transfer back to the iframe. Await the browser's focused
  frame at each transfer within one existing 10-second readiness budget, including
  the mobile pass. Retain all original focus, outline, geometry, blur, native input,
  isolation, and required-evidence assertions.
- All four packaged jobs passed desktop/mobile Menu focus, horizontal flyouts,
  and reusable Interaction before cleanup could not select `index`. Positional
  descendant `span:last-child` queries depend on icon markup and the `entry` badge.
  Expose stable model IDs and a dedicated direct name span in Explorer rows; use
  one shared lookup contract for Menu, page-title, resource duplication/deletion,
  and the return from Styles. Prefer known IDs and assert the selected row.

Reviewed subsequent API Client and Popup navigation and current compiler reuse
without finding another established defect. Original job logs, diagnostic
excerpts, and downloaded failure projects are retained under
`artifacts/github-actions-0de22b8-20261027/`.

Implementation remains local. No tests, validation checks, builds, packaging,
workflow reruns, commits, or pushes were requested or executed. Hosted results
above describe the original commit, not these edits; successful final-commit
Windows/Linux/macOS and quality/security verification remains required.

## GitHub Actions formatting correction for 6060e02: 2026-10-27

Inspected all six failed jobs for `6060e02352af3f2849af970cc3829816436cc2f5`:
[validate 40499384581](https://github.com/Atentor/WebRad/actions/runs/40499384581)
and [release 40499384267](https://github.com/Atentor/WebRad/actions/runs/40499384267).
Every job stopped on the same Prettier finding in
`packages/compiler/src/runtime-selection.ts`. Security `40499384381` passed.
Both quality jobs passed code checks and 1,725 tests with 41 optional skips before
formatting failed. The four release builds stopped at formatting before their
portable tests and packaging; no job reached the earlier Electron smoke failures.

Applied Prettier in write mode to that single source file, correcting only the
line wrapping of `previousAdapterSelection`. The edit command exited successfully;
no local validation check, test, build, packaging, or smoke was run. The source
change preserves behavior. Changes remain local without commit, push, or workflow
rerun. Hosted confirmation of formatting and the earlier smoke fixes is pending.
Diagnostic excerpts are retained in `artifacts/github-actions-6060e02-20261027/`.

## GitHub Actions follow-up for 1525042: 2026-10-27

Inspected all six failed jobs and retained their diagnostic archives for
`1525042fc4fe31221b6e4100d9f9fd2c1bfe1749`:
[validate 40494300442](https://github.com/Atentor/WebRad/actions/runs/40494300442)
and [release 40494300430](https://github.com/Atentor/WebRad/actions/runs/40494300430).
Code checks, portable tests (1,725 passed, 41 optional skips per suite), and
packaging passed; security `40494300395` passed. Windows, Linux, and macOS ARM
packaged smokes passed the previous desktop/mobile search focus assertions.

Implemented locally:

- Apply focus emulation to the exact Preview child target when it owns another
  renderer process, using an owned flattened debugger session. Development logs
  still showed an unfocused Preview after activating only the IDE target. Keep
  real focus/pseudo-class assertions and reset/detach surviving child sessions.
- Open Project Explorer before looking up project rows, selecting documents,
  dragging reusable placements, and cleanup. Design selects Builder and unmounts
  those rows; the three packaged jobs waited for a row in an unmounted Explorer.
  Return to Builder explicitly when selecting the internal Menu in its tree.
  Include Explorer rows and dialog fields in timeout diagnostics.
- Restrict implicit TypeScript globals to browser libraries instead of discovering
  the IDE/runner's ancestor `@types` packages. Preserve strict checking and explicit
  imports/declarations. Reuse exact-content runtime export metadata and one adapter
  transformation without caching programs or diagnostics.
- Split bundle progress into module loading, runtime selection, esbuild, and output.
  macOS Intel spent 10,949 ms in typecheck and remained in bundle for 15,086 ms
  before the first title smoke failed while Preview was still building. The log
  does not identify the exclusive bundle subphase; speed improvement requires
  hosted measurement. Preserve the 20-second assertion deadline and real F9.

Original archives, retained projects, logs, and diagnosis are under
`artifacts/github-actions-1525042-20261027/`. No local validation was requested or
executed during implementation. These changes were subsequently committed as
`6060e02`; the follow-up above records the formatting blocker. Hosted confirmation
of the smoke corrections and timing improvement remains pending.

## GitHub Actions corrections for ba9be66: 2026-10-27

Inspected all six failed jobs for `ba9be66b35b0f45beabfebed92b8dea4ad246012`:
[validate 40490523051](https://github.com/Atentor/WebRad/actions/runs/40490523051)
and [release 40490523032](https://github.com/Atentor/WebRad/actions/runs/40490523032).
Both complete quality jobs and all four platform builds passed their code checks,
portable tests (1,725 passed, 41 optional skips), and application packaging before
the Electron smokes failed. Security run `40490523125` passed. Release assembly,
installer generation, and subsequent update checks were skipped after the failure.

Implemented locally in the existing Menu smoke:

- Activate Chromium's page focus lifecycle through the owned CDP session while
  the workflow runs, then reset it during cleanup. In both development jobs the
  hidden offscreen document lacked focus despite its stored active input.
- Require no visible inner outline through `outline-style: none`, retaining the
  raw computed width as diagnostic evidence. All four packaged jobs had real
  focus and correct geometry but Chromium reported `3px` for the invisible outline.
- Preserve actual document/input focus and CSS pseudo-class assertions, the outer
  2 px ring and offset, inner offset/shadow checks, 0.5 px geometry tolerance,
  desktop/mobile interactions, blur cleanup, and existing deadlines/evidence.

All six original diagnostic archives, retained projects, and smoke logs are saved
under `artifacts/github-actions-ba9be66-20261027/`. No local validation was requested
or executed for this correction. These changes were subsequently committed as
`1525042`; follow-up hosted results and corrections are recorded above.

## Full test suite: 2026-10-27

Passed locally after the user's explicit request to run all tests:

- Ran the complete root `npm run test:portable` suite with Node 26.12.1,
  npm 12.2.1, Chrome enabled, linked temporary paths, the existing two-worker
  limit, and unchanged real event-loop scheduling.
- Result: **230 test files passed; 1,766 tests passed; zero failures, skips, or
  todo cases**. This includes 42 browser cases in 37 files and all 51 App
  integration cases. Vitest duration was 331.47 seconds; process exit code was 0.
- Snapshot: HEAD `d19ebaffd744008fecf18edd7cd886fd1162e0f8` with the pending
  documentation/cleanup edits. This is local Windows evidence for that working
  tree, not hosted certification of the commit or later changes.
- Report, raw log, machine-readable results, and execution metadata are retained
  under `artifacts/test-run-20261027-0724/`.
- No test or product source was changed. Electron application smokes, typecheck,
  lint, formatting/integrity checks, builds, packaging, and hosted platform
  verification were outside this test-suite run and were not executed.

## Documentation and cleanup: 2026-10-27

Implemented locally:

- Maintain repository documentation and examples in English, including README,
  contribution/security guidance, API Client, RestGo, uploads/media, reports,
  floating Panels, releases, and the Aurora example. Preserve real API identifiers.
- Remove third-party product comparisons from workspace descriptions and describe
  the current WebRAD interface directly.
- Add docs/README.md for navigation. Consolidate repeated SDK guidance, replace
  superseded delivery chronology with this plan, and move the one-time public
  history migration guidance into docs/releases.md.
- Remove 13 obsolete scratch helpers after tracking/reference inspection.
  Preserve third-party notices, project examples, recovery backups, diagnostic
  logs, screenshots, and existing release-failure evidence.
- The initial documentation task ran no validation. A later explicit request ran
  the complete test suite recorded above; other checks/builds were not included.

## Implemented product scope

| Area                  | Contract and documentation                                                                                                                                                 |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project ownership     | Versioned Project Model, stable IDs, transactional save, undo/redo, separate authored/generated files; [project format](docs/project-format.md).                           |
| Designer              | Registry-based components, shared selection/tree/Inspector, responsive geometry, insertion/reparent feedback; [architecture](docs/architecture.md).                        |
| Typed programming     | Real runtime classes, bare/this component references, lexical shadowing, isolated reusable placements, Monaco/compiled parity; [component model](docs/component-model.md). |
| Compilation           | Strict TypeScript, browser bundles, assets, styles, Preview, Web/PWA export; [compiler](docs/compiler.md).                                                                 |
| Routing               | Protected editable index/404 pages, `/index` and `/404`, History/Hash routing and host fallback; [routing](docs/browser-routing.md).                                       |
| Styling               | Aurora/Prism/Flat/WebRAD presets, Light/Dark/System, semantic/custom colors, saved choices and typography; [themes](docs/themes.md), [fonts](docs/fonts.md).               |
| Data/services         | Typed API Client, imported endpoint synchronization, RestGo auth/storage/video and IDE-only administration; [API Client](docs/api-client.md), [SDK](docs/restgo-sdk.md).   |
| Components            | Visual controls, containers, Menu, Icons, Data Grid, Repeating Group, Timer, uploads, Video Player, Report Builder; [component guides](docs/README.md#components).         |
| Examples              | Hello WebRAD and 13-page Aurora Workspace with local assets, shared reusables, nonvisual services, and real account flows; [Aurora](examples/aurora-workspace/README.md).  |
| Desktop distribution  | Electron sandbox, integrity, exact-SHA release gates, platform installers/updater; [releases](docs/releases.md).                                                           |
| Generated native apps | Tauri project/settings/tool inspection/build process/CI export; experimental pending real artifact/WebView certification; [Native Build](docs/native-build.md).            |

Implementation availability does not mean all later changes have passed the
required verification. The recent records below identify remaining evidence gaps.

## Recent implementation and verification gaps

### Menu search smoke diagnostics: 2026-10-27

Inspected all six failed jobs and downloaded all six diagnostic artifacts for
`d62b462`: release `40480883287`, validate `40480883364`. Hosted suites passed
1,725 tests with 41 optional skips per job, confirming the previous Designer/
formatting fixes. Complete Windows/Linux quality checks and all four platform
packages passed; security `40480883415` passed. Development smokes stopped at Menu
search focus. Packaged jobs stopped in the same desktop phase but lost the
originating exception, so their exclusive failed predicate remains unproven.

Local correction focuses the newly compiled iframe before desktop/mobile checks,
records focus/style/viewport/rectangles, and serializes message/stack inside the
frame before crossing Electron. Non-Error values retain diagnostic detail. Both
runners require focused-iframe evidence. All outline/margin/geometry assertions,
0.5 px tolerance, and existing deadlines remain intact. Hosted confirmation of
this correction and later smoke stages remains pending. No local validation,
commit, push, or rerun accompanied this correction.

### Designer drag compatibility: 2026-10-27

Commit `6cc0253` failed the same four Designer drag cases in validate `40439807910`;
all release platforms in `40439807928` stopped at DesignerSurface formatting.
Security `40439807867` passed. The local fix gates cross-container target resolution
on the optional onReparentComponents callback so hosts without structural editing
retain ordinary movement constraints. The affected source was formatted. No local
validation was requested. The later d62b462 hosted suites confirmed those fixes,
while the Menu smoke failures above still blocked release.

### Preview and release-review corrections: 2026-10-26

Implemented exclusive Preview from compilation through execution, with a compact
bar showing only the page path and a visible red Stop action. The authoring shell
stays mounted with stable geometry but is hidden/inert. Stop restores workspace/
focus, ignores late results, and remains available during compilation/errors.
Native IDE commands and F12 cannot return to editing. Native menus are hidden
through a trusted-main-frame boolean preload capability and restored after Stop,
renderer startup, or crash. Debugging retains its separate lifecycle.

F9 now accepts clean Save normalization in the same project context, captures
revision after Save, and preserves invalidation for edits/project replacement/Stop.
Reusable Menu event relaying is private in menu-events.ts, avoiding an accidental
public export absent from Monaco. Tag preflight/publication now enforce latest
eligible exact-SHA validate/security results in addition to four-platform release
verification. Runtime sources and existing fixtures were updated. See the
[historical review](docs/release-review-2026-10-26.md).

Requested Windows validation on 2026-10-26 completed 230 files/1,766 tests:
**1,764 passed, 2 failed, zero skips**. Failures were a dark/50% Panel drop insertion
and a reusable insertion callback expectation missing the before-component argument.
Nine of 13 Electron variants passed; development/packaged standard and resources
failed Stop restoration. The composite predicate did not isolate the cause.
Typecheck found two unknown x/y spread errors in preview-workspace-smoke.ts;
formatting found six files. Icons, embedded sources, lint, and Windows packaging
passed. All 51 App integration tests and release/publication suites passed.
Evidence: `artifacts/test-run-2026-10-26-full/REPORT.md`, machine-readable results,
and four retained diagnostic projects/logs. No installer/publication was produced.
Do not treat this failed historical run as current checkout approval.

### Designer insertion and reparenting: 2026-10-26

Implemented destination outlines, dashed component footprints, row/column insertion
lines, and nonvisual tray feedback using shared creation geometry and undoable
commands. The final accent is amber-yellow `#fbbf24`; transient feedback clears on
cancel/drop/context changes. Removed the floating coordinates card and native drag
thumbnail. Reparenting chooses the deepest compatible container, preserves absolute
position, rejects cycles, and records parent/child order through history. Existing
smoke interactions/evidence were updated; implementation alone ran no validation.

### Menu runtime and themes: 2026-10-25/26

Implemented theme-aware defaults and live Light/Dark switching, preserving explicit
saved choices. New menus show the accessible icon action opposite the brand;
legacy missing settings retain their previous disabled fallback. The runtime keeps
SVG sizing/collapse rules even when no standalone Icons component is used.

Reusable Menu placements expose nine typed Interaction events with concrete
placement senders and original detail types, preserving internal-before-placement
ordering, synchronous cancellation, isolation, and disposal. Event-only search
submits on Enter, including unchanged/empty text; typing/clearing updates searchText
without submission/filtering. Composition/repeating Enter is suppressed. Filter mode
remains live. Search focus draws a full-field outer ring without an inner outline.
Existing runtime sources, documentation, and smoke expectations were synchronized;
subsequent hosted focus evidence remains pending as described above.

### Themes, source compilation, and persistence: 2026-10-25

Implemented project Light/Dark semantic and custom colors, initial Light/Dark/System,
optional remembered choice, theme-aware Designer/Styles previews, sparse style
overrides, and browser-only WebTheme/Theme. Unified colors under Styles → Themes;
legacy palette IDs survive as aliases, references remain stable on rename/reorder,
and in-use adaptive colors cannot be removed. Saved custom styles/fonts and prior
choices remain project-owned. All presets retain Roboto/base typography across
Light/Dark unless explicitly overridden.

For f41d4fc (`40195347739`/`40195347759`), local corrections release the compiler's
previous Program capture, wait for real Panel scroll layout, and retry only bounded
Windows sharing errors during atomic Save while retaining rollback. Existing
heap, worker, geometry, and deadline limits remain unchanged. Original diagnostics:
`artifacts/ci-40195347739/`. No local validation accompanied those corrections.

A separate explicitly requested 2026-10-25 Windows review passed all 1,766 portable
tests with Chrome/zero skips, final typecheck/lint/generated-source checks,
packaging, and development/packaged/updater smokes. An initial formatting stop
was fixed and checked separately; no single later complete validate run was claimed.
Evidence: `artifacts/release-readiness-2026-10-25/`. This predates subsequent edits
and does not replace exact-SHA hosted verification.

### Aurora Workspace and project workflow: 2026-10-24/25

The 13-page example now uses shared AuroraMenu and FeatureCard reusables, all 25
registered component types, Default styles, local JSON/media, nonvisual API/Timer/
upload/report examples, and real RestGo registration/login/recovery/profile/session
flows. Passwords/tokens are not displayed or persisted in page models. The account
SDK edits avatars only; general profile fields remain read-only. Mandatory index/
404 pages, typed page identity, routes, chooser, shared sidebar, progress formats,
Roboto defaults, and current palette controls are documented in their guides.

Project Explorer supports search, collapse, duplicate, and confirmed deletion;
Help → Documentation opens the fixed external guide URL. Authored TypeScript
migrations/duplication use AST edits with stable IDs and protected generated files.
Materialized example repair backups and diagnostic evidence were retained. Many
individual changes were delivered without validation; use the dated execution
records above rather than assuming every implementation note is a passing check.

## Remaining work

- Verify the final corrected commit through validate, security, all four release
  platforms, assemble, and required Electron/updater evidence before tagging.
  Inspect original failures rather than merely rerunning jobs.
- Keep unresolved historical failures visible until matching final-code evidence
  demonstrates correction. The current documentation task does not resolve them.
- Obtain real Tauri artifacts and execution on representative desktop/mobile
  WebViews, with RestGo/CORS/CSP, signing, installation, and store-flow evidence.
  Prerequisite checks, generation fixtures, and Electron smokes cannot certify them.
- Configure macOS Developer ID/notarization for native automatic IDE updates;
  unsigned builds retain manual replacement.
- Continue onboarding/user evaluation and realistic application feedback. Recovery
  drafts and new native capabilities remain future work unless explicitly scoped.
- Maintain remote branch/security settings and third-party redistribution notices;
  versioned workflows alone do not configure GitHub protections.

## Persistent engineering decisions

- Project Model format v2 owns state, responsive rules, styles, references, and
  stable IDs. React/DOM are projections. Ephemeral selection, viewport, searches,
  and panel state do not become an alternate project store.
- Designer interactions remain in packages/designer. Browser runtime is independent
  of Designer, Electron, and Node. Registry metadata owns component-specific
  behavior, events, capabilities, Inspector presentation, and style dependencies.
- Every visual/nonvisual component has a concrete typed runtime class. Public API,
  Monaco declarations, generated sources, and compiler instances stay aligned.
  Bare and this-qualified access retain lexical shadowing and reusable isolation.
- Authored TypeScript stays separate from generated files. Source edits use the
  TypeScript AST; malformed/unowned files are not overwritten. Saves serialize
  per root, write atomically, retain rollback/trash, and commit the manifest last.
- Browser API Client traffic respects CORS and authentication; arbitrary requests
  are not proxied through Electron. Administrative/development credentials stay
  main-process-local and use OS encryption only when secure storage is available.
- Renderer sandboxing, context isolation, narrow validated preload IPC, strict
  TypeScript, generated-source/icon checks, integrity, and release permissions
  remain mandatory. Runtime source regeneration is implementation work; validation
  execution still requires explicit user request.
- TypeScript 7 is the strict CLI toolchain; TypeScript 6 remains the embedded JS
  compiler/AST/Monaco API. Use root npm workspace scripts and portable Node paths.
  Keep two workers and real event-loop turns; do not conceal failures with limits.
- Official releases require new stable lowercase tags on the approved exact SHA.
  Local release aliases make and creates WebRAD-Dev Setup.exe without publishing.
  Commits, pushes, tags, version changes, installers, and publication require
  their respective authorization.
- Remove files only after tracking/reference inspection. Keep supported features,
  licenses, useful diagnostics, and recovery material. Write maintained guides and
  documentation examples in English.
