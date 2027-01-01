# WebRAD architecture

## Unsaved document indicators

Project Controller retains the normalized model and authored sources from load or
the last accepted successful save as an ephemeral baseline. It compares documents
by stable ID, using each document's own model and authored source; models, units
and assets use their corresponding resource content. Equality ignores object key
insertion order. The Styles document compares the style catalog and theme settings.
The controller publishes document dirty IDs independently of the project's global
dirty flag, which also covers project-level edits and deletion. Explorer uses all
dirty IDs, including closed documents; the editor workspace and view dots share the same
state. RestGo's pending editor state remains separate. New/renamed documents are
marked, restoring saved content clears its dot, and only accepted successful saves
or loading/closing a project reset the baseline. This state is not persisted and
does not change the Project Model format.

The controller indexes documents by stable ID and source path. A source edit
updates the dirty status of its own document and preserves the dirty set when
membership is unchanged. Monaco derives model URIs from the source catalog and
reuses them across text edits. It synchronizes changed model content in place,
preserving the editor's view and undo state. Package import discovery reuses the
last parsed import list for each source path and runs only with project dependencies.

The workbench generates the TypeScript declarations for authored sources when opening Code.
Geometry edits preserve the live stylesheet input when its contents are equal.
Marquee and flow reorder previews update their overlays without requesting a new
component layout measurement. Button hover updates the affected component branch.

## IDE window chrome

The main toolbar has been removed. The workbench fills the area directly below
the title bar without an empty toolbar grid row. Commands remain in application
menus and keyboard shortcuts; Preview remains first in the activity bar. The
editor workspace exposes the active document label, stable ID and dirty state;
the shell exposes save/pending state and diagnostic count as data attributes for
existing Electron interactions, without adding another visible status row.

The renderer projects a 32px title bar above the workbench and Preview. Electron
uses a hidden native title bar with native Window Controls Overlay on Windows and
Linux; CSS reserves the overlay geometry. macOS reserves the traffic lights and
retains the system menu. Only the title bar background is draggable; application
menu buttons opt out. The main process owns the menu commands. Windows and Linux
render dropdowns with the IDE font and theme. The isolated bridge lists entries
by menu label and activates a validated, visible, enabled item by index.
The native row stays hidden on these platforms. The shared shortcut catalog provides
menu hints, renderer dispatch and the Preferences editor. Configurable
commands use renderer capture or focused control handlers to avoid double
dispatch and allow recording. The isolated Preview surface forwards only
the applicable stop, pause and restart commands to its owning IDE.

The main process reads `shortcuts.json` from the Electron user data directory.
Version 1 stores a numeric `version` and an `overrides` object keyed by command
ID. An empty string disables an assignment. Missing keys inherit defaults.
The typed commands bridge accepts only trusted renderer requests. The main
process checks command IDs, combinations and uniqueness before atomically
replacing the profile file and refreshing the menu. Invalid profile data
falls back to defaults. Project files and generated applications are unchanged.

The typed chrome bridge validates the trusted main frame, menu label, finite popup
coordinates within the content bounds and the theme enum. It exposes no arbitrary
window operation. Preview removes menu headings; the native window controls remain
available. Window chrome and theme are IDE state, outside the Project Model.

## IDE font preferences

The trusted commands bridge loads and saves `fonts.json` under Electron's
user data directory. Version 1 contains `version` and a `fonts` object with
`general` and `editor` entries. Each stores a family, a numeric weight and a
nullable pixel size. The editor also stores a ligatures flag. A null size
keeps the theme or editor default. The main process validates the profile
and replaces it atomically. Missing or invalid profiles use the defaults.

Before mounting the workbench, the renderer reads the profile once and loads
the selected UI and editor faces in parallel. The initial React state uses
that profile, and a layout effect sets the workbench CSS variables before
the first paint. Default and explicit Roboto use the bundled `Roboto Variable`
face. The Designer later registers `Roboto` for project content in the same
document, so the shell must keep its separate family name. A renderer-only
PostCSS plugin offsets pixel font sizes from the 12 px interface baseline.
The editor context supplies Monaco options independently. Project styles,
runtime output and the Project Model have no dependency on the IDE profile.

## Codex authoring

Account quota reads use a narrow usage IPC operation and validated app-server
rate-limit snapshots. Sparse quota notifications trigger canonical refetches;
unknown window durations are not reinterpreted as five-hour or weekly limits.
The renderer polls only while the panel has a connected account and labels stale
or unavailable data. Generation progress uses request-scoped, throttled protocol
events and a renderer elapsed timer, without forwarding reasoning contents or
partially decoded proposal JSON. No persistent project format changes are made.

The Component Registry separates public component properties from persisted
internal properties through `getComponentInternalProperties`. Compiler Registry
validation consumes both contracts. Internal paint precedence metadata accepts
only a unique list of supported paint property names on visual components;
unknown fields and malformed metadata still produce diagnostics. Internal
properties are absent from Inspector/runtime authoring metadata and are omitted
from the active document properties sent to Codex. The existing saved property
bag and format version do not change.

The IDE's Codex integration uses an owned stdio app-server process, an isolated
Codex profile and a typed preload bridge. Main-process IPC validates the trusted
main frame, opened project capability, request shape, model and effort catalog.
Ephemeral proposal threads have no execution environments or project filesystem
access; the host rejects unexpected tool/approval requests. The browser sign-in
URL is restricted to supported OpenAI authentication hosts.

Terra and Sol are selected from the app-server's actual model catalog, with the
reasoning levels advertised for each model. Saved selections are never silently
replaced. Connection changes, login and generation are serialized per window;
cancelled discovery cannot revive a superseded connection. Protocol, stream and
process failures reject pending requests and dispose the owned server.

The context builder derives a bounded projection from the current in-memory
snapshot and the user's request. Component names and captions identify likely
targets. The projection includes layout context keyed by stable component ID
and can include a small source excerpt or outline for code requests. Subsequent
turns on the same document can send individual JSON Patch operations. The
authenticated local MCP serves paged component, source, style and Registry
lookups from the same snapshot. AST ranges sanitize recognizable source
literals without modifying authored files. Environment values and asset bodies
are excluded.

For visual requests, main measures the visible Designer surface, captures the
relevant rectangle and attaches the image with its geometry. An acknowledged
image fingerprint belongs to one provider thread and is invalidated on context
compaction. A receipt for a successful draft review belongs to one turn and
resolves to the reviewed edits in memory. The renderer retains optional
per-request token and image counts in its existing versioned conversation
history through the main-process storage bridge.

Codex returns a bounded structured operation plan. A shared pure projection
resolves component definitions, layout aliases, properties, events and styles
from existing metadata, maintaining component IDs. `@webrad/language` edits only
explicitly named class methods through the TypeScript AST. No model-supplied
source file or project replacement is accepted. The compiler's type-only entry
point checks the candidate with the same Registry, source graph, concrete
instance scopes and strict diagnostics as Preview, in a separate owned utility
process. Proposed bindings are compared with Registry-generated event signatures
in a type-only virtual source; those signatures never reach authored files.
Assistant methods receive additional type/DOM policy diagnostics.

Preparation and compiler failures are retained as blocked review proposals
rather than escaping as unhandled operation errors. A separate validated
`review` preload operation reruns the same local preparation and type review
without a provider call. Reviews own a cancellable utility process and a
two-minute deadline. These checks do not execute application code or establish
runtime correctness.

Proposal value decoding follows each property's Registry type. Textual values
accept literal strings as well as the original JSON-string encoding; numbers,
booleans, arrays and structured configurations still require JSON text. No
JavaScript evaluation or coercion is used. Structured parse errors identify the
component/property or style, and decoded values retain the normal Registry and
model validation path. This keeps the existing operation wire format compatible.

The renderer rejects stale revisions before committing. One Designer command
retains changed node records, metadata, authored source and newly created styles
as reversible deltas. Project Controller commits these together through the
normal validated model/save contract. Undo checks for later source edits and
external style references before removing assistant-owned styles. Preferences
and Codex-managed authentication are IDE data; no project format or browser
runtime dependency is added. See [Codex](codex.md).

## Incremental compiler diagnostics

The compiler utility process retains one compatible TypeScript semantic builder
between compilations. Every virtual source, installed declaration and TypeScript
library receives a SHA-256 version from its current content. The host still
resolves imports against the current graph and filesystem on each compilation.
TypeScript invalidates changed files and affected dependents; requesting semantic
diagnostics without a file argument processes every affected file and returns
diagnostics for the complete program, including unchanged files with errors.

Compiler options, current directory, authorized package root and TypeScript
library location define compatibility. A different environment discards the
previous builder. Construction releases the previous host capture to avoid
retaining a chain of programs. Component-reference analysis, lowering and
instance-initialization diagnostics are recomputed for every current scope.
Strictness, diagnostic sorting/deduplication, package boundaries and emitted
browser sources retain their existing contracts. See the
[TypeScript builder API](https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API#writing-an-incremental-program-watcher).

## Component projections

The CRUD Toolbar keeps placement, button presentation, source references and
request mappings in the component's format-v2 properties. Imported RestGo
operations carry the browser contract produced by the API Client importer.
The runtime mounts one toolbar per physical placement and generated page and
reusable classes reuse that typed instance. Record position, page cache and
draft exist only on that instance. Runtime layout owns top docking through the
same viewport layer used by other floating placements. See [CRUD Toolbar](crud-toolbar.md).

WebEdit stores its optional `label` in the component properties and projects it
to a native label associated with its internal input. Edit styles own label
placement, alignment, gap, offsets, colors, typography, padding and corners; the
label is positioned outside the field bounds, so authors must reserve room in
their layouts. Label height fits its content and its default line height is
normal; authored line heights remain configurable. Empty labels remain hidden and preserve existing projects' field
geometry. The runtime class exposes the same text as `Edit1.label`.
For a mounted Edit, `element` is now the field container; the native input is its
child. Legacy wrappers constructed directly from an input remain supported, but
need a container to display a label.

WebEdit also accepts an optional `icon` from the Button icon catalogue. Its
Inspector property and typed `Edit1.icon` API use the same saved value; an empty
string removes it. The Edit style controls its left/right position, size, gap and
color. The icon moves up to 4 px toward its selected edge, limited by the field's
padding, without changing the configured gap between icon and text. Without an
`OnIconClick` handler, it is decorative and does not intercept pointer events.
Binding the event or setting `onIconClick` turns it
into a native button with pointer, keyboard, hover and focus behavior. The
optional `iconAccessibleLabel` supplies its action name; otherwise it uses the
icon and field names. The icon shares the field's content space with the native
input. Direct input-only wrappers require a container to display it.

`WebDate` is a registry-owned masked date/date-time field with a browser-only
runtime class. Designer projection and runtime mounting share `configureWebDate`
and the same DOM/CSS, parser and mask. Canonical local ISO values are separate
from transient display drafts and typed `Date | null` accessors. A WeakMap keeps
authored and mounted wrappers on one instance per element; reusable placements
remain isolated. The existing declaration/source synchronizer emits its Monaco
API and embedded browser sources. See [Date](date.md).

Its calendar is an internal browser-only `DateCalendar` popup, positioned from
the full field and popup rectangles. It matches the field width with a 260px
popup-only minimum, keeping the left edges aligned for narrow fields. Popover
top-layer rendering avoids ancestor clipping; scroll/viewport handlers update
the position and disposal removes the popup and listeners. Calendar drafts do
not change the component value or dispatch public events until committed.

## Project package dependencies

The optional version-1 `project.packages` field stores direct NPM dependencies
and the complete portable lockfile. The main process projects that state into a
project-owned root manifest and lockfile; `node_modules` is a restorable local
artifact. Ownership checks prevent package operations from modifying the IDE's
manifest or an unrelated repository. Project save, Save As and reopening keep the
same model contract without requiring a project-format migration.

The typed `packages` preload bridge exposes fixed status, search, operation,
cancel and declaration-snapshot methods. Main-process IPC validates the trusted
IDE main frame, active project capability, request shape and package identity.
Project and window operation guards serialize conflicting saves, builds and NPM
mutations. Only a discovered external Node executable and NPM CLI are spawned,
with an argument array, no shell, redacted logs and disabled lifecycle scripts.
Project application code receives none of these APIs.

The package controller supplies the last saved document revision when saving
before a dependency change. The main process compares the canonical model and
authored sources, the saved package graph and its npm files. A per-root lock
serializes operations. npm prepares a full dependency tree under a temporary
project directory. A separate compiler process checks proposed extension
updates against the same user sources and compares errors with the active tree.
Activation rechecks the disk state, switches directories by rename and commits
the manifest, generated sources and npm files. Failed activation attempts to
restore the previous tree and retains the backup if that recovery fails.
The renderer merges the committed packages into the current model. Any edits
made while npm was running remain unsaved and visible in the editor.

The main process keeps one prior graph per project window. A revert request
names a package and version. It can use only the saved graph for that window,
root and project ID with an unchanged current graph and publisher. A successful
revert consumes the snapshot. Switching projects or closing the window clears it.

`CompileProjectOptions.packageRoot` supplies the authorized project root to the
existing compiler utility process. TypeScript and esbuild resolve external
packages only under its `node_modules`; internal virtual modules retain their
existing plugins and namespaces. Preview, Debug, deploy and Tauri compilation all
pass the same root. Browser builds reject Node native modules and bundle
compatible dependencies, CSS and supported static assets.

Monaco retains its existing TypeScript worker and language service. Main-process
snapshots contain package metadata and the reachable declaration graph, with
bounded caching and invalidation. The worker presents that snapshot as an
isolated virtual `node_modules` filesystem and delegates module resolution to
TypeScript. Package metadata is never parsed as authored TypeScript. No second
completion engine, renderer filesystem access or runtime Node bridge is added.
See [Packages / NPM](packages.md).

### Component extensions

The store consumes public npm metadata and selected local archives through the
typed packages bridge. Only the main process holds the selected archive bytes.
The renderer requests installation with an opaque window-bound token. An
installed local archive becomes part of the versioned project for restoration.
Reopening checks local files against the saved component definitions before
offering a locked restore. Update discovery runs when the user opens the store.

The store, Monaco and browser compiler share the installed-file inspector from
`@webrad/compiler/component-packages`. New snapshots pin the package metadata,
manifest, declared browser modules and types by SHA-256. Monaco checks the bytes
before reusing cached declarations and excludes only invalid extensions. Builds
report affected component instances and direct imports. The saved metadata
remains available to the Designer during recovery.

`webrad.kind` currently accepts `components`. The original manifest path implies
the same kind. The manifest schema describes the stored data and the extension
API version identifies the runtime contract. Neither depends on the IDE build
number. Keep support for older APIs when evolving the registry, declaration
generator and compiler. Each page or reusable placement owns its nonvisual
instances and disposes them when released. Third-party IDE activation would
require a separate kind and an explicit capability contract.

The authoring bridge scopes each editor to a user-selected folder and a fixed
set of files. The compiler utility process checks the TypeScript sources and
the generated manifest contract against the bundled SDK. The example runs in
a separate browser session without a preload bridge. Export produces an npm
archive, and installation is a separate project operation. See
[Component packages](component-packages.md) and [Authoring](extension-authoring.md).

The same narrow authoring bridge supports GitHub App device authorization.
Only the main process holds user access tokens and constructs GitHub requests.
It resolves the signed-in account and the app installation against immutable
personal repository IDs. Linked folders require a matching owner, repository
and npm name. Sync uses an expected Git head and a single commit of the fixed
source files. A native confirmation precedes each remote write operation.
An authorized owner can repair a linked local copy when the remote files are
malformed. Opening a remote copy, syncing or publishing requires valid content.

For releases, the main process checks the npm binding, compares the installed
workflow to its bundled template and dispatches a commit and archive digest.
GitHub Actions authenticates to npm with Trusted Publishing. The renderer never
receives a publishing credential. The extension catalog stays public and
independent of the author's sign-in. Project metadata pins the declared
publisher for future version changes. Badges require independent review of
the registry scope, exact package and GitHub user and repository identities.

Monaco syntax setup precedes model creation in both the project workspace and
package-definition viewer. Project synchronization can run before the React
editor loader reaches `beforeMount`, so each model-creation boundary calls the
same idempotent setup. TypeScript metadata, its official Monarch grammar and
language configuration have one eager registration; semantic TypeScript
services and workers activate lazily. No private Monaco API or renderer-global
model handle is required.

`WebLogin` is a centrally registered authentication template composed from real
Panel, Label, Edit, Button and CheckBox runtime objects. The versioned configuration
lives in the Project Model; its modal commits through Designer commands/history.
Designer and configuration previews use the same DOM/CSS projection with network
access disabled. Runtime mounting and generated authored scopes share a concrete
instance per element through an internal WeakMap. Each instance owns its form,
native Popup, focus handling, credential clearing and session subscription; only
the project RestGo client/session is shared. Public declarations are generated
from TypeScript alongside the embedded runtime sources. See [Login](login.md).

Composite controls can declare `embeddedStyles` metadata in the Component
Registry: a saved binding-property path and typed element slots. Login uses that
contract for its per-element Style selectors. The Designer reads the Inspector's
same project style library through a shared context; the compiler retains the
compatible styles and resolves their normal utility classes into runtime-only
catalogue metadata. Runtime Login controls apply the classes to their concrete
elements, preserving native hover/focus/active/disabled and theme behavior. The
Project Model validates Login's stable style IDs and clears references on style
deletion. Legacy paint data remains separate from the new binding mode.

Structured WebEdit font-size utilities combine the authored size with the
optional `--wr-edit-min-font-size` CSS floor. Login sets that floor to 16 px in
narrow containers and on coarse-pointer devices. The later utilities layer
therefore preserves the responsive minimum while retaining larger authored
sizes, theme overrides and interaction states. Outside those Login conditions,
the floor defaults to zero and the authored size remains effective. Designer,
configuration previews and compiled browser output share this projection; saved
Style values and the project format do not change.

Account recovery uses the SDK's anonymous request/confirm endpoints. An internal
browser-only recovery broker starts from `configureRestGo` before the page router,
removes reset secrets from the URL, restores Hash route context and holds a token
only in memory until one eligible Login placement claims it. Component IDs isolate
default return links; custom return destinations select an eligible page instance.
Authored code can explicitly claim links without reading the token. Each Login
owns its claimed secret, password confirmation, inline feedback and cancellation;
completion never authenticates. Recovery settings/texts are additive model data,
while tokens remain outside serialization, DOM attributes, storage and events.

The main process owns RestGO authentication persistence for Preview and Debug.
F9 and F5 derive the same session scope from the parsed project. Debug restarts
reuse the scope settings and issue a fresh publication capability. A publication
may inject a browser-only RestGO storage adapter backed by an OS-encrypted file
in the WebRAD profile, scoped to canonical project root, project ID, server and
storage key. It uses a short-lived capability on the existing ephemeral loopback
server, accepts only bounded SDK session metadata, and is revoked with the
publication. The SDK still restores/validates identity and coordinates refresh;
the main process does not proxy application API requests. Session/memory modes
and ordinary browser exports keep their existing storage behavior. Without secure
OS encryption, Preview sessions are isolated in main-process memory. See
[Preview session persistence](restgo-sdk.md#preview-session-persistence).

Application themes are project-owned data, separate from IDE appearance.
`settings.themes` holds semantic and custom Light/Dark colors and initial/persistence
options; component styles may add sparse `themeOverrides`. Project Model
validation owns reference integrity and legacy defaults. Designer and Styles
project a scoped `data-webrad-theme`, while the compiler emits both static CSS
palettes and merged style-state variants. A self-contained HTML-head initializer
and the browser-only `WebTheme` service share the startup contract, including
system preference and per-project remembered choice. The service changes CSS
state without remounting pages or components. Public declarations are emitted
from the actual runtime source for Monaco. See [Application themes](themes.md).

Responsive Menu uses Registry metadata, a browser-only configuration parser and
runtime class, shared DOM/CSS, and a Designer-owned transactional editor. The
router handles navigation and announces active routes; each placement disposes
its own listeners, drawer and transient state. Reusable templates live in the
Registry and create ordinary definitions with optional initial TypeScript source,
preserving authored files and instance-scoped Monaco contracts. See [Menu](menu.md).

Component Registry property metadata may provide a pure `runtimeValue(value)` projection. The language generator applies it when emitting nonvisual constructor options, preserving the authoritative saved value. API Client uses this hook to remove `restGoSource` bookkeeping from browser runtime options. Catalog synchronization runs in the Designer: it reconciles imported requests, executes property commands through each document's history, and commits the resulting pages/reusables to the Project Model without editing authored TypeScript. Endpoint save/catalog refresh callbacks carry project and instance context so late results cannot update another project or connection.

Desktop updates are isolated in main-process release metadata, network, installer adapters and a serialized update service, with a narrow trusted-frame IPC/preload contract and a renderer state projection. The updater reads public release assets from the source repository, Atentor/WebRad; no release token is shipped. The workflow takes its destination from github.repository and publishes with the built-in GITHUB_TOKEN, granting Contents write only to the publish job. Windows preserves Squirrel; ARM64 updates use a temporary loopback feed serving the verified architecture-specific package. Signed macOS uses architecture-specific static Squirrel feeds, and package-owned Linux installs use the system package manager through polkit. Unsigned macOS builds explicitly offer manual download. Project saving and a main-process unsaved-window guard precede installation. The tag workflow publishes only after all six platform/architecture jobs pass and artifact integrity is checked. See [releases.md](releases.md) for configuration, versioned update-manifest format and external prerequisites. Exported browser applications never include this desktop capability.

Desktop document requests arrive in the main process through the launch
arguments, Electron's second-instance event, or Finder's `open-file` event.
Startup restoration first consumes any pending `.wrproj` request. For an active
workspace, the renderer receives the request identifier and runs the same
project-replacement guard used by Open Project. The authorized file path stays
in the main process and goes through the existing project loader and session
grants after acceptance.

Deploy has a dedicated typed preload capability rather than extending renderer filesystem access. The main process validates every request, requires the trusted IDE frame and current opened project, and binds native directory selections to that project's identity and root. Main-owned directory capabilities persist separately from the Project Model. A destination copied from another machine requires a native selection. Filesystem roots, home/project ancestors, source folders and symbolic links are rejected.

The compiler builds an in-memory deployment artifact containing text and binary files. The main process stages it beside the validated destination, emits request-correlated progress for each actual file, and publishes by directory replacement with rollback. Existing destinations must be empty or belong to the same project with unmodified generated contents; unknown files are preserved by refusing replacement. The ownership manifest also allows obsolete generated files to disappear on the next deployment.

Deployment and Preview use the same single browser bundle: `assets/app.js` (a classic IIFE script) and `assets/app.css`. Pages, reusable elements, Models, Units and optional vendor implementations are bundled into that application script instead of exported as separate files or chunks. Compiler reachability, tree shaking and an AST projection of the central runtime registry remove unused code and optional media dependencies; authoring still has the full typed runtime contract. Build/F9 and Debug Preview retain their isolated in-memory script and source-map contracts. Generated code never imports Electron or Node.

PWA generation is a compiler-only concern. Raster icon generation runs in Node through packaged Sharp; browser output has no image-processing dependency. The classic registration helper resolves the worker relative to its own script URL and only runs on secure HTTP(S), so a local file can render the application without attempting PWA installation. The generated worker uses a content revision and application scope for its cache, waits for old clients before normal updates, and caches only the explicit static artifact set. It never caches authentication/API data. Manifest identity, colors and display settings originate in the Project Model; Preview does not install workers into the IDE's shared preview origin.

Styles > Themes is the single project color manager. `settings.themes.customColors` stores named `{ id, name, light, dark }` entries with stable identities; equal values represent a fixed color. The renderer projects semantic roles and custom entries through `ProjectThemeContext` and one shared picker. Custom links use bounded `var(--wr-theme-custom-<id>)` references in existing string color properties and gradient endpoints. Native inputs resolve the current value while preserving identity; literal edits unlink the field. Restore Aurora changes semantic roles and preserves custom colors.

The shared color editor exposes opacity inside the native color picker and persists literal colors as `#RRGGBB` or `#RRGGBBAA`; themes, style values, gradients and scrollbar colors accept both forms. The IDE window explicitly enables Chromium's experimental `InputTypeColorEnhancements` feature for alpha-enabled inputs; other native color inputs remain opaque. Inspector edits to instance background, text or border colors record their names in `props.webradPaintOverrides`. The Designer and browser runtime apply those explicit instance colors over the shared style, suppressing the style's background image for an overridden background; older components without that list keep their existing style precedence. Color and override changes share one undoable command.

The Project Model migrates old `settings.colorPalette` entries into Themes and drops the old property from canonical saves. Legacy `var(--wr-palette-<id>)` links remain CSS aliases, preserving authored source. Reference validation covers themes, styles, pages, reusables and scrollbars. Removing a fixed custom entry detaches links at its last value; theme-specific fields use their corresponding value. Removing an adaptive color still linked from a shared field is rejected without changing the project. Designer/style previews and the compiler emit the same variables as ordinary browser CSS, without a Designer/Electron dependency in the runtime. Invalid legacy string-array palettes remain rejected.

The About dialog identifies WebRAD as Powered by Atentor and highlights its website and documentation. Its `links.open(target)` preload API accepts only the typed `atentor` and `webrad` targets. The main process validates the trusted IDE main frame and exactly one allowed target before calling Electron `shell.openExternal` with the corresponding fixed HTTPS address (`https://atentor.com` or `https://webrad.atentor.com`). The renderer has no arbitrary URL-opening or Electron capability; browser-launch failures remain visible in the dialog.

## Direction

Windows installation branding is owned by the Electron main process. For Squirrel installations only, `installation-icon.ts` copies the packaged `resources/Icon.ico` to the installation root's `app.ico` and sets the current user's WebRAD uninstall entry `DisplayIcon` to that local path. It runs during installation, updates, and normal startup to repair older Electron icons, and skips development, portable applications, other platforms, uninstall, and obsolete-version hooks. Forge uses `scripts/windows-installer.nuspectemplate` to omit the legacy `iconUrl` metadata so installation never downloads the Electron icon. Branding failures are logged as `IDE` warnings without blocking application startup.

WebRAD is a desktop IDE built with Electron, React, and web tooling, while projects produced by it are normal browser applications. The versioned Project Model owns all persistent state. The Designer, Object Inspector, Explorer, language services, generator, compiler, and Preview are projections or consumers of that model.

API Client authoring exposes concrete request objects directly as `Client.RequestName.parameter` and `Client.RequestName.execute()`, alongside the `Requests` catalog and active `Operation`/`Request` flow. The client itself exposes `parameter` for its active request and `execute()` overloads for active or named execution. The generated `WebApiClientInstance` type maps configured names to real `WebApiRequest` objects; runtime getters share their stable-ID request cache and follow configuration renames/removals. Client members, object/prototype names and `then` remain protected; conflicting request names use the `Requests` namespace. Browser-only settings accessors validate changes against the component's runtime configuration, maintain stable operation IDs and isolate values by request/instance; they do not modify saved project state. Generated instance types carry output schemas, body/query input names and types, and header names in the page/reusable contract, so native Monaco completion and diagnostics work through both direct and `this` references. API Client ambient declarations are emitted from its TypeScript sources into `api-client-typings.generated.json` by `runtime:sources`; the same check covers browser source snapshots and declaration drift. No runtime dependency on the Designer, Electron or Node is introduced.

The uppercase `Parameter` and `Execute` compatibility members are removed from API clients and request objects. Monaco consumes their canonical runtime declarations directly, without filtering duplicate names. Other user-defined types retain their own members and normal lexical scoping.

```text
Electron main -> typed preload bridge -> React renderer
                                        |-> project model
                                        |-> designer
                                        |-> Monaco/language
                                        `-> compiler preview result

project model -> generated source -> esbuild -> browser-only output
             `-> reusable styles -> Tailwind/PostCSS -> static app.css
             `-> reusable definitions -> runtime instance expansion
```

## Package boundaries

Editor drafts are tracked separately from Project Model dirtiness. A narrow,
trusted-main-frame lifecycle IPC reports whether an editor has pending changes;
the native close and update guards consider both states without treating a
project save as a remote endpoint save. Draft state remains temporary and does
not change the persistent project format. See [IDE workflows](ide-workflows.md).

The native Preview surface tracks main-frame navigations within its own
publication. It sends the application route to the IDE with the active
session identifier. The application has no access to the preload bridge.

Native shared Menu definitions are Project Model documents in `menus`, separate
from reusable visual compositions. A definition has a WebMenu root; placements
reference it by stable ID. Designer and compiler projections resolve its shared
configuration/style without persisting copies on placements. Each definition
generates a WebMenu subclass plus a separate authored class. Route-scoped runtime
factories construct each physical Menu and initialize it from the saved model
before authored constructor logic runs. Generated page/reusable code retrieves
that concrete instance, preserving custom member types and per-placement state.
Shared event bindings run before containing-document bindings on the same
cancelable event; lifecycle disposal releases both. Existing reusable Menu
compositions retain their original classes and expansion contract.

The IDE invokes the public compiler API through an owned Electron utility process
and typed message ports. Preview, Debug, Deploy, Native frontend compilation and
live styles run there in sequence, retaining only the compiler's existing bounded
caches. The main process validates renderer requests, grants filesystem roots,
saves projects, publishes Preview and writes granted deployments. Compiler CPU,
heap and RSS diagnostics identify that process. Outstanding requests reject on
child exit; shutdown terminates the service and no failed build is retried.
Forge builds the service entry for development and packaging. This is an IDE
execution boundary: the compiler package remains a Node API and generated
applications remain ordinary browser output with no Electron dependency.
The smoke harness compiles its independent RestGO, API Client and Popup fixture
projects sequentially in one separate, lazily created compiler utility process.
This process reuses the latest compatible graph and compiler initialization across
fixtures without replacing the open project's incremental graph. It reads current
source inputs and runs complete diagnostics for every request. Child exit clears
the fixture service reference and rejects pending requests; the next request can
create a replacement. Shutdown terminates it alongside the live compiler and any
short-lived Codex review processes. Hidden smoke windows retain their offscreen
compositor at 30 fps, including animation frames and presented-frame captures.

The compiler retains at most its latest TypeScript Program to reuse parsed
SourceFiles in compatible repeated builds. Reuse requires the same current
directory, TypeScript library location and compiler options, plus
identical file content and parse settings. Every build rereads current inputs,
resolves previously recorded imports against its current host, and collects strict
diagnostics and component-reference lowering again. Module-resolution caches exist
only for that request, with separate embedded/project-package options. The host
compares current resolution identities with the preceding snapshot, including
failed resolutions; a newly installed module, removed package or changed export
invalidates its importer. Triple-slash reference files are invalidated conservatively.
Files with no imports retain an empty snapshot. Only current-program file entries
are retained, and snapshots contain strings, not prior syntax trees or Programs.

Root, generated wrapper and `.d.ts` changes are reconciled by TypeScript's builder,
which invalidates affected source/dependency diagnostics. The IDE neither marks
every module resolution invalid unconditionally nor discards the semantic builder
because a generated contract changed. This supersedes earlier blanket-reset rules.
Every build collects diagnostics for the complete current program; build outputs
are never accepted from an earlier build.
The host's temporary reference to the previous Program is cleared in `finally`
immediately after constructing the new Program. Retaining that closure would
link every generation to its predecessor and make the latest-program cache
retain the entire build history. An incompatible previous Program is released
before parsing the next graph.

`CompileProjectOptions.onProgress` optionally reports compiler phase names.
The main process uses this during Electron smokes to record elapsed time for
project saving, compilation phases and Preview publication. Phase logs contain
no authored source, credential values or new renderer IPC capabilities.

Project file writes use a temporary sibling and atomic rename. On Windows,
`EPERM`, `EACCES` and `EBUSY` during the rename use at most five nonblocking
backoffs totaling 620ms, accommodating transient file sharing locks. Other
errors propagate immediately; persistent locks still fail the save and use
the existing transaction rollback. The destination is never deleted first.
Saving compares each artifact with the bytes already read for rollback and skips
identical files. A changed manifest is still committed after its artifacts. Preview
and Debug compile the snapshot already saved by the workbench after the main process
checks that its project ID and root belong to the calling window. Build callers
without an accepted save still go through project persistence before compilation.

- `packages/project-model`: versioned models, validation, serialization, naming, and immutable update operations.
- `packages/component-registry`: component metadata and registry behavior without React dependencies.
- `packages/components`: React projection of the browser-safe visual contract exported by the runtime.
- `packages/designer`: selection, commands/history, geometry, overlays, and design-time interaction. It may depend on the model and registry, never vice versa.
- `packages/language`: generated declarations and TypeScript AST transformations. User source is preserved.
- `packages/runtime`: browser-only component API, shared visual projection/CSS (including the browser-dialog `WebPopup`), DOM-less nonvisual services, and global working helpers.
- `packages/compiler`: UI-independent validation/generation/build pipeline.
- `packages/native-build`: Node-side Tauri 2 project generation, prerequisite checks, explicit process execution/cancellation and artifact validation, consuming compiler files without importing the compiler. Its contracts are browser-safe; the implementation runs only in Electron main or a suitable build host.
- `apps/ide`: Electron main/preload/renderer. Main owns filesystem, dialogs, processes, and project operations; renderer has no Node access.

Packages are created only when they contain working behavior.

## Native application builds

The IDE remains Electron. `settings.nativeApplication` is an additive format-v2 Project Model record for application metadata, desktop/mobile preferences, build selection, exact network origins and signing references. Build Application projects saved settings and lets users select the export platform (including Web/PWA) and parent folder for the next build. Starting the operation commits the choices to the same Project Model used by Project Settings. The dialog and main process share the project folder naming rules. Main validates filesystem access and the final path. Existing projects materialize defaults during normal model parsing.

Native Build reuses `compileProject(..., { target: 'native', write: false })`, preserving the ordinary browser runtime, typed instances, authored events, navigation and assets. This target omits PWA registration and workers. The Tauri frontend is local compiler output; no Electron dependency, Designer code or administrative IDE bridge is exported. The compiler never imports Tauri.

The main process validates the trusted IDE frame, opened project, full model/settings and output-directory capability. It saves and compiles the current sources, forwards request-correlated progress and cancellation, and runs the official Tauri CLI in an isolated intermediate workspace. Processes use explicit arguments rather than a renderer-supplied shell command. Native caches belong to the main process; final results use new output subdirectories and require valid artifacts. Open/copy-result IPC accepts only artifacts from that project's completed request.

The separate `nativeBuild.inspect` preload method accepts validated settings for the active project and returns a prerequisite report without saving or compiling. Main cancels superseded inspections and revalidates the sender/project after tool discovery. Renderer discards stale reports when the target changes; manual refresh and the build's own preflight update the same checklist. Tool availability is distinct from native artifact or execution validation.

Generated Tauri capabilities grant no native command permissions by default, disable the global Tauri object and unrestricted filesystem asset protocol, and apply a restrictive CSP. Explicit HTTP(S)/WS(S) origins plus statically discovered RestGO/API Client origins control network resources. Server CORS remains independently enforced by the WebView. Signing settings contain certificate-store/keychain identities and environment variable names, never private credentials. The standalone CI export belongs to the user's application repository and is unrelated to the IDE release/updater workflow.

Native WebView, installation, signing and store behavior require native-platform evidence; passing the compiler/process tests alone does not establish compatibility. See [Native Build](native-build.md) for the implementation, prerequisites and validation limits.

The main process configures `WEBRAD_TAILWIND_BASE_PATH` to the repository root in development and `resources/app.asar` in packaged applications. Both Designer CSS and generated application CSS resolve Tailwind imports from this base, independently of the executable's working directory. Forge copies the PostCSS/Tailwind dependency tree into the archive and unpacks native modules. The packaged smoke launches with the executable directory as its working directory to cover installed-app resolution.

## Security boundary

The registered [HTML component](html.md) renders authored markup in an opaque-origin
`srcdoc` iframe with an empty sandbox. A standalone cross-origin HTTPS iframe
instead becomes the component's direct browser frame, preserving the remote
origin and referrer needed by embedded players. Only these external documents
receive sandbox script, same-origin and presentation tokens; inline markup stays
script-disabled. Designer and Preview CSP allow HTTPS frames. The native
Preview hosts the application directly. The Designer keeps HTML frames inert
for canvas gestures. IPC still accepts only the trusted IDE main frame at its
exact renderer URL.

The RestGo activity opens a project-scoped administration workspace with connection settings, endpoint editing and a published API catalog. The RestGo workspace exclusively edits runtime connection settings in `ProjectSettings.restGo`; the administrative credential is separate main-process state and optional OS-encrypted local profile data. The `restgoAdmin` preload capability accepts only typed catalog, endpoint and publication actions, validates every input with strict schemas and reuses the trusted IDE main-frame check. It builds fixed RestGo management routes, limits response size, applies request timeouts and refuses redirects. Catalog projection excludes database passwords. Preview and generated applications have no access to this capability or credential.

`@webrad/designer` imports published API descriptors into the existing versioned API Client configuration. Component creation and configuration use registry metadata and Designer commands, retaining undo/history, stable IDs and instance typing. The additive `restgo-api-token` and `restgo-public` connection values share the fixed URL/path validation of `restgo-session`. Their browser runtime uses only the application token or anonymous access respectively; session mode retains its JWT-only behavior. Generated runtime sources and Monaco declarations mirror these browser APIs. Server endpoint/publication changes are immediate remote mutations, distinct from the project's local command history.

The browser window uses context isolation, sandboxing, and no Node integration. The preload exposes capability-shaped methods such as `project.open`, `project.save`, `files.read`, and `styles.compile`; it never exposes raw `ipcRenderer`. The style capability accepts only validated project style records and returns CSS for live design-time projection; Tailwind and PostCSS run in the owned compiler process. The main process validates every payload, binds filesystem capabilities to the originating main frame and exact renderer URL, rejects path traversal through links, and revokes roots when a project or window closes. Top-level navigation, redirects, browser-window popups, webviews, and web/device permission requests are denied by default. This does not prevent a generated application from using its own in-document native `<dialog>` through `WebPopup`.

Preview content is served from memory on a dedicated loopback HTTP server with an ephemeral port, unguessable publication tokens, Host validation and a restrictive CSP. Both modes use a sandboxed WebContentsView without a preload or Node integration. The main process accepts IDE IPC only from the trusted IDE main frame. Applications use browser fetch directly. The application origin supports CORS, Web Locks and browser storage.

Both modes pass activated external HTTP and HTTPS links to the system browser. The main process checks the initiating frame, live publication and destination. External download links use the native application session to follow attachment redirects. Blob downloads retain Chromium handling. Only report Blobs from live publications may open sandboxed report windows.

The packaged IDE also serves only its bundled renderer assets from a separate token-protected loopback HTTP server, instead of `file://`, so API Client tests have a valid HTTP Origin. Static routes validate the Host, decode and constrain paths to the renderer root, reject symlink escapes, and disallow embedding the renderer through `frame-ancestors 'none'`. Development continues to use Vite's HTTP origin. Both local servers close when the IDE quits; neither listens on external interfaces or adds filesystem/network IPC capabilities. Preview storage belongs to the local origin for the current IDE run; deployed applications retain their own hosting origin and normal persistence.

## Startup project restoration

The main process records the last successfully created, opened, or saved project's absolute manifest path in `last-project.json` under Electron's `userData` directory. This application preference has its own versioned format: `{ "formatVersion": 1, "projectFilePath": "<absolute .wrproj path>" }`. It stores only the location; the project files remain the authoritative saved state. Atomic, serialized writes protect the preference from partial writes, and preference failures do not fail project operations. A save completing for a superseded project does not replace the active project's recorded path.

At renderer startup, `ProjectController.restoreLastProject()` invokes the narrow, argument-free `project.restore()` preload capability. The main process validates the trusted renderer, reads and validates the preference, loads the project through the ordinary project-file validator, and grants filesystem access only after a successful load. Missing, invalid, or unavailable preferences or projects return no session so manual creation and opening remain available. Automated smoke runs use an isolated preference directory beside the temporary project fixture and verify restoration after renderer reload without reading or overwriting the user's preference.

The controller caches the restore promise for React StrictMode and ignores a restored session superseded by manual project operations. A restored session activates the usual entry page and starts clean, using saved project files and authored source. Closing a project releases its filesystem capability while retaining its last-opened preference for the next application launch. This application preference does not change the version 2 Project Model or generated browser applications.

## Preview window menu

The Preview modal hides the native IDE menu throughout compilation and
execution. A narrow `lifecycle.setPreviewMode(boolean)` preload method updates
the menu in main through an IPC handler restricted to the trusted IDE main frame
and exactly one boolean argument. Windows/Linux detach the window menu so Alt
cannot reveal it; macOS temporarily clears the application menu. Leaving Preview
restores the original menu, as does renderer startup or a renderer crash. The
Preview bar and Stop control remain available. Existing Electron smoke checks
require the native menu to be absent in Preview and restored after Stop.

## Designer model

The IDE workspace has an activity rail, a Builder/Responsive sidebar, a central canvas, and a full-height Inspector directly below the window title bar. Project Explorer opens documents. Design and Code switch the central authoring view and display document dirty indicators. The upper activity bar contains Preview, Project Explorer, Styles, RestGo and Extensions. The lower group contains the optional update indicator, Codex, Project Settings and Output. Output starts collapsed and opens below the editor for build diagnostics. The Design canvas fills the available editor area. Application menus and shortcuts provide project, history, build and debugger commands. The former main toolbar is absent.

Pages and reusable definitions list **Nonvisual Components** in the left sidebar alongside **Builder** and **Responsive**. Project Explorer opens from the activity bar. The right Inspector keeps **Visual** and **Interaction** available while the list stays open. Search the list by instance name or component type, then press Enter to select the first result. Use Up, Down, Home or End to move the selection. The list stays sorted by instance name. The sliders button selects one component and opens its properties. Double-click runs its registered designer action or opens its default event when available. Switch to Builder to browse the Element Tree.

Preview, F9 and View > Preview save and compile the current application in a centered modal. F5 uses the same dialog and 42 px toolbar for debugging. The authoring shell stays visible behind a dim backdrop and becomes inert while the dialog is open. This keeps Monaco, Designer geometry, selection, document and panel sizes intact. Stop restores the editor. F9 also accepts Stop during compilation and ignores late results. The IDE waits for compilation to finish before starting another build. Diagnostics in the dialog link to Problems and to source locations when available.

Desktop fills the space between the resize handles. Tablet (768 px) and Mobile (390 px) share the Designer presets. Side handles resize the centered viewport symmetrically. The lower edge and corners adjust height from a fixed top edge. The width and height fields accept pixel values on Enter or blur. Escape cancels a drag or uncommitted edit. Up and Down adjust by one pixel, or ten with Shift. A ResizeObserver reports viewport dimensions. The modal scrolls on either axis to preserve explicit dimensions larger than the available space. Swapping dimensions and resizing preserve the running document and its form state. The address bar shows the current route and can copy it. Preview dimensions are independent of the Designer preset and stay out of the Project Model.

F9 and F5 use the same native Preview surface and browser partition. A hash of the canonical project directory and project ID names an in-memory Electron partition. Cookies, localStorage and IndexedDB follow browser origin and scope rules within that partition. Each launch creates a fresh document and sessionStorage. Project data stays separate from the IDE and other projects. The RestGO local persistence adapter can retain application credentials across IDE restarts.

The trusted renderer sends measured bounds through `debugger.setPreviewBounds`. The main process checks the window, publication or debugger session, dimensions and scroll offsets. F9 loads at the first measured size. F5 also attaches CDP and installs breakpoints before navigation. A pause hides the native view and reveals the editor. Continue restores the running target. Stop, project changes and IDE teardown release the view and revoke the publication.

The debug state advertises `previewBoundsVersion` 2 when the main process supports vertical clipping. During renderer hot reload, an older main process can remain active. Without that capability the renderer sends the original horizontal bounds only. The main process accepts both strict payloads. The original format uses the visible height and a zero vertical offset. Version 2 requires both `viewportHeight` and `scrollTop`.

Preview preparation tracks its project ID and root while saving. A clean revision produced by pruning empty handlers in that same Save is accepted as part of the run; the build captures its revision after Save completes. Revision invalidation reads the current Project Controller snapshot so a delayed React effect cannot discard that accepted revision. Authored edits, project replacement and Stop still invalidate the pending Preview, and later build results cannot reopen it.

Reusable Menu event relaying lives in the internal runtime module `menu-events.ts`. It retains per-element bindings and disposal without exporting a relay helper through `@webrad/runtime` or its public Menu subpath; Monaco and authored code use the registered typed Menu events.

Builder shows the active document's element hierarchy above the component palette. The tree follows the root node and each node's `children` order. The tree, canvas and Inspector share the same ordered stable-ID selection, including explicit root selection. Selecting a component on the canvas opens Builder, reveals collapsed ancestors, clears a search that hides the primary selection and scrolls the tree to that item while preserving keyboard focus. **Locate selected element** also moves keyboard focus to that row.

Tree search accepts words from the instance name and registered type. The count includes direct matches only. Ancestors stay visible to show the path. In the palette, search by caption, type or category. Each search has its own temporary expansion state. Escape in the search field clears the query and restores the previous scroll position. If the selection changed during the search, the tree brings the new selection into view.

Enter in tree search reveals and selects the first match. Enter in component search focuses the first visible result. Use Up, Down, Home and End to navigate components, then press Enter to insert. The **+** button and double-click use the same insertion command. Dragging still places the component at the drop location.

Drag the divider between the two lists or use Up and Down to adjust their relative heights. Shift increases the step from 10 to 40 pixels. Enter or double-click restores an even split. The ratio lives in the current workbench and leaves the canvas dimensions unchanged. The Builder and Responsive tabs support Left, Right, Home and End. Responsive shows the root's sizing and container settings. **Edit page layout** selects the root, opens Visual and focuses the registered layout control. Automatically laid out roots expose their settings instead.

Responsive provides Default, Tablet (768 px), and Mobile (390 px) preview widths. Default honors the page's own Width and Height when the page root uses fixed item sizing (the default, Delphi-style), so the Designer scroll host shows scrollbars when the surface exceeds the window. A stretch root uses the available logical width of the scroll host, excluding padding and the reserved scrollbar gutter. Window and dock resizing can change that width. Zoom scales the visible frame while preserving the logical width and responsive breakpoints. Content-sized pages retain their model-owned fit-content behavior. The viewport preset, zoom, sidebar navigation, searches, and collapsed UI sections are ephemeral authoring state; they are not written to the Project Model or browser storage. Responsive layout properties edited in the Inspector remain persisted model properties. The Visual and Interaction Inspector tabs expose registered property and event metadata, with independently collapsible categories. All property edits, including names, continue through model commands and preserve component IDs. This workspace refactor does not change the version 2 persisted format or introduce a separate runtime layout model.

Workbench divider drags coalesce pointer movement into one React layout update per animation frame and apply the actual release coordinates synchronously to pending UI state. The frame of a stretch page uses the scroll host width multiplied by the current scale. The inner page uses the unscaled width so browser layout can follow the dock without rebuilding the Designer component tree on every move. During a dock drag, the workbench's transient resize marker suspends responsive-width state updates, fit-content scans (including reusable placements) and selection geometry measurements. The selection overlay is hidden while an input shield retains the resize cursor over embedded content. The local `webrad:workbench-resize-end` event schedules final measurements after the dock state commits, including when `ResizeObserver` is unavailable. Native cancellation, lost capture, window blur, hidden documents and shell/panel teardown release capture and pending frames. Keyboard sizing, sidebar/canvas limits, explicit viewport widths and content-sized root behavior remain available; none of these transient dock dimensions are persisted in the Project Model.

Pointer resizing preserves the existing editor focus instead of focusing the divider. Gesture completion removes any focus still on that divider, while keyboard-only navigation retains native focus and arrow-key sizing. Window capture listeners handle release/cancellation outside the divider; a movement with no held buttons also clears a gesture whose release was missed outside the window.

The page surface renders real component DOM from the same browser-safe property projection and CSS used by the generated runtime. Both project the version 2 `ComponentNode.layout` contract while retaining `bounds` for fixed-layout fallback. A separate design overlay owns hit testing, selection handles, marquee selection, drag, and resize. Pure geometry services calculate deltas, snapping, bounds, and multi-selection transforms. Pointer movement may use transient UI state; a command commits the model once at operation completion.

`useDesignerPointerInteraction` owns the synchronous pointer transaction separately from its animation-frame projection. Completion uses the actual release coordinates, including when React has not painted the last movement. A three-screen-pixel threshold distinguishes selection clicks from drag/reorder/resize. Escape, lost capture, window blur, hidden documents, and changes to the editing context cancel without writing model commands. Parent/child selections move only their top-level selected ancestors, and preview geometry uses the same parent constraints as committed commands. `tests/designer-interactions.browser.test.ts` exercises native Chromium gestures, focus, cancellation, nested selection and undo/redo at 50%, 100% and 150% zoom in both IDE themes.

Authored child hosts carry ephemeral `data-designer-parent-id` metadata, including empty Registry-owned containers. The browser-only `designer-host-geometry.ts` measures that host's content origin, borders, scrolling and available dimensions at the current zoom. Drops, drag, keyboard movement and resize use these measurements and the projected selection size, including intrinsic sizing and margins. The workbench persists the already-constrained movement delta rather than constraining it again against saved fallback dimensions; reusable definition internals remain encapsulated. Resize handles appear only for axes whose visible dimensions are controlled by bounds. Flow containers expose trailing edges for those axes; automatic sizing and anchored layouts use Inspector layout controls rather than gestures that would write invisible changes.

Cross-container drag targets are enabled only when the Designer host supplies `onReparentComponents` to persist the structural command. Without that callback, both preview and pointerup retain the existing parent and margin constraints and commit through `onMoveComponents`; the Designer must not preview a structural drop that its host cannot save.

Designer history compares each immutable model projection with its current command state once and reuses that result until either changes. Opening an already-bound event is navigation and creates no additional history entry. Native edit commands resolve against the visible workspace and current focus through `workbench-commands.ts`; modal dialogs block both menu commands and F9/F12 shortcuts. The document's Design/Code tabs sit above the central editor. Unmodified F12 toggles these views for pages and reusable components in the window capture phase, including while Monaco is focused; modified F12 combinations remain available to the editor. Source-only documents and assets keep the Code control, with Design disabled and no F12 toggle. Styles and RestGo omit this navigation. All workspaces return from the Preview modal through Stop.

Designer commands apply the Project Model's canonical projection with the current
page/reusable context before entering history. Automatic layout changes retain
component and document-metadata inverse deltas alongside the original command,
so Undo restores both the authored property and its derived geometry. Model-owned
normalization therefore does not erase the command stack after insertion,
configuration or a save. History does not store whole-document snapshots; actual
external changes still reset the affected document's history.

`WEBRAD_PROJECT_CSS` in `@webrad/runtime/visual` defines the shared 16 px project typography and control colors. The Designer canvas and Styles samples opt in through `wr-project-surface`; generated Preview and application documents use the same class on the body, including floating reusable layers. Page roots also establish these defaults. The IDE's typography and light/dark control variables remain outside this project scope. Shared defaults are in Tailwind's components layer so project utilities, explicit typography, and inherited container styles keep precedence. The real Chromium regression in `tests/style-parity.browser.test.ts` compares Designer DOM with a compiled Preview across IDE themes, viewport presets, and zoom; run it with `WEBRAD_BROWSER_PATH` set to a Chrome, Chromium, or Edge executable.

Reusable styles remain project-level model records with stable IDs. The Styles workspace edits their Tailwind candidate groups, the Inspector offers only styles whose registered target type matches the selected visual component, and the Designer injects debounced CSS compiled through the narrow preload capability. Browser DOM ownership is independent of the component's Designer presentation: `WebPopup` is visual and style-compatible. Selecting it in Nonvisual Components opens its centered floating surface when Design is visible. Generated runtime nodes contain only the resolved static class names, so applications have no dependency on the Project Model or Tailwind compiler. The button-only `Icon` style group keeps content mode and icon placement base-only, while icon color and explicit width/height can vary by interaction state; the individual icon remains an instance property. The Data Grid's base-only `Data Grid Button` group has an equivalent, namespaced content and icon presentation for every embedded button, scoped to its stable cell-button markup so it does not alter the grid root. A browser-safe expanded local SVG catalogue is shared by the IDE, React component projection, generated DOM runtime, and Monaco declarations, so no generated application depends on the Electron renderer or an icon network request. The Inspector presents that catalogue through an accessible visual modal gallery with in-place ID/label search rather than a textual icon dropdown.

`ProjectSettings.scrollbar` is a separate global application-style record rather than a component style or IDE theme preference. Its validated Aurora-default colors, borders, radii, and vertical/horizontal dimensions are compiled into `assets/app.css`; Preview renders that same compiled artifact, so it and a generated build agree without the Designer changing its own chrome scrollbars. The compiler emits the complete WebKit pseudo-element projection, while Firefox progressively receives its supported `scrollbar-color` and closest native thickness. Browser-specific geometry remains browser-owned rather than becoming another mutable Designer state.

DOM-less nonvisual nodes remain children of the page in the Project Model but are projected into a dedicated design-time tray instead of the canvas. Generated classes construct their typed runtime service instances directly from registered properties, immutable IDs, and user-facing names, while the compiler removes those nodes from the page DOM model. Nonvisual runtime objects therefore retain the same identity contract without pretending to own a DOM element: `id` remains stable and `name` reflects the current Project Model name.

`WebFileDownload` uses browser XHR measurements to expose a numeric percentage
and passes the received Blob to the browser's download manager. Each generated
page or reusable instance owns its transfer and aborts it on disposal. The
same browser implementation runs in Preview and exported applications. See
[File Download](file-download.md).

`WebPopup` is different: it has `visual: true`, `designerPresentation: "tray"`, and owns visual children. The tray keeps its launcher out of page canvas layout and geometry, but selecting the Popup projects a centered floating editor for the Popup itself and its descendants. That editor uses the ordinary drop, selection, resize, event/code, style, and responsive-container interactions; `layout.container` belongs to the Popup's one inner child host. The Popup is a pure container: it has no caption/message properties or generated header shell, and its compatible `styleId` resolves onto the native-dialog root by the ordinary visual-style pipeline. The Popup window has no persisted page position or layout-item rules, only its width and height. The compiler preserves the normal visual hierarchy in the browser DOM model. Its runtime control wraps a native `<dialog>` element and enters the browser top layer when shown modally. It is therefore a visual runtime container with a tray-based design-time entry point, not a DOM-less service.

Component IDs are immutable. Names are validated TypeScript identifiers unique within a page. Version 2 removes page-level `layoutMode`: each component persists a container mode (`fixed`, `align-to-parent`, `row`, or `column`) plus item sizing, constraints, anchors, and insets. `bounds` remains the deterministic geometry fallback for fixed-size axes. In a fixed container, `stretch` preserves the component's `x`/`y` as its leading offset and uses the matching trailing inset; `fit-content` preserves that leading offset and grows around rendered content rather than shrinking descendants. The shared browser projection uses intrinsic sizing for flow content and observes fixed/anchored child envelopes for dynamic growth, with min/max constraints applied only as bounds. An in-flow reusable definition receives the same intrinsic bootstrapping only until a placement maximum applies; an explicit maximum always caps the definition root as well. The Designer keeps derived sizes local to each physical reusable placement, allowing nested instances of the same template to remain independent. These derived dimensions stay in the projection, never in the model. Runtime and Designer implementations must derive their layout from this shared Project Model contract rather than retaining independent layout state.

While the Popup editor is open, its own floating layer stays interactive and
the page content and its floating components become inert. Canvas selection
and drop targets are limited to the Popup subtree. The Designer places its
close button outside the zoomed page so the button keeps its on-screen size.
Clicking it or pressing Escape on the canvas selects the page root and
restores canvas focus and interaction. This control belongs to the editable
Designer workspace only and adds no nodes to the project or generated page.

Palette and reusable drags share transient insertion feedback. The Designer
highlights the destination container and projects a dashed
component footprint for fixed placement. The footprint and the actual creation
command use `projectInsertionBounds` from `@webrad/designer` for grid snapping
and clamping against the measured child host, including zoom and scroll offsets.
Registered automatic layouts retain the destination contour instead of an
incorrect fixed-size footprint. Row and Column containers show an insertion
line; dropping creates the component at the indicated sibling
index in one `AddComponentCommand`, preserving ordinary undo/redo.

`useDesignerDropFeedback` batches feedback to animation frames and invalidates it
when the document or viewport changes. Leaving the target clears its decoration;
Escape, drag end, drop, blur, and document hiding clear the gesture and disarm
palette insertion. Native protected dragover data is resolved from the current
internal drag descriptor; drop reads the real DataTransfer payload again. None
of this hover state is persisted. The information card and the native snapshot
of the dragged palette/Explorer item are suppressed; destination names and placement
details remain available to assistive technology. Footprint text and borders retain
readable screen sizes across zoom levels and use IDE theme colors. Tray-authored components
highlight the Nonvisual Components tab content, and self-referencing reusable drops receive an
invalid-state hint. The existing Electron Menu smoke checks palette footprint,
reusable parent feedback, pre-drop immutability and cancellation, with required
evidence in both smoke runners. These changes introduce no Project Model format change.

## Reusable visual components

Reusable Components follow the same model-first boundary. The project manifest owns a `reusableElements` collection of page-shaped definitions, each with a `WebPanel` root; they are not routes. Each definition has deterministic generated and authored TypeScript companions under `reusables/`, just as pages do under `pages/`. The Registry supplies one visual, childless `WebReusableElement` wrapper type. A wrapper is placed in a page or another definition through its `reusableElementId` property, while the definition remains the sole owner of its child hierarchy. The Designer renders that reference in place, opens the definition with Design, Code, and Preview views, and exposes draggable definitions through Project Explorer. No IDE view reconstructs a reusable by copying its children into the placement node.

The aggregate validator resolves every reference across pages and definitions, requires globally unambiguous page/reusable IDs and portable names, rejects recursive definition graphs, and blocks definition removal while references remain. This validation lives in `packages/project-model`; the Designer, compiler, and runtime consume only validated aggregates. Legacy v2 manifests without the additive collection normalize to `[]` before becoming the canonical in-memory model.

At runtime, `mountPage()` expands definitions after compilation and before DOM construction. The immutable IDs in a definition are template identities only. Each placement gets a physical runtime ID scoped by its own instance ID, including nested placements, so component maps, DOM attributes, and mutable browser objects are isolated even when one definition is mounted repeatedly. The runtime never persists those clones back into the Project Model.

Instance geometry belongs to the `WebReusableElement` wrapper, not the definition. In-flow instances use the normal shared responsive-layout projection. A wrapper with `placement: "floating"` instead projects as a fixed viewport overlay with its own horizontal/vertical viewport anchors, bounds offsets, and z-index; it leaves the shared definition and its layout untouched. The runtime hosts floating instance DOM in a page-owned sibling overlay layer outside the styled page tree, so transforms or clipping on a panel cannot turn the fixed placement into a parent-relative element. The definition root fills the wrapper, which preserves its visual composition at every placement size.

Every physical reusable placement receives its own authored class instance after the page mounts. Its generated class exposes the definition's visual controls (including a tray-authored `WebPopup`), creates any DOM-less nonvisual services, and binds persisted events exactly as a page-generated class does. Event handlers and instance fields are therefore isolated per placement. `this.name` continues to identify the reusable definition root, while readonly `this.pageName` identifies the containing page for inline, nested, and floating placements. Generated code receives an explicit template-to-physical component-ID map, rather than relying on the scoped-ID string format, so an unusual ID collision cannot bind a handler to the wrong element. Definition children remain encapsulated: a host page can address only the wrapper, while the reusable's own authored class addresses its descendants.

Reusable Menu placements expose their internal Menu interactions through the
Registry's contextual `eventsForNode` metadata. Inspector authoring and compiler
event validation resolve the same metadata against the saved reusable definition.
The runtime associates each internal Menu with its physical placement host and
dispatches each interaction locally before relaying the same cancelable event to
that host. Page handlers receive a typed `WebReusableElement` sender and the
original Menu detail type. This keeps internal-before-placement invocation
independent of construction/listener order, preserves cancellation before
automatic navigation, and avoids bubbling Menu events into unrelated controls.
The mounted placement releases the relay with its layout bindings.

## Internal page navigation

The compiler registers every project page, its runtime visual model, and its authored class in one browser-side `WebPageRouter`. An event handler navigates inside the application with `Navigate('PageName')` or the stable page ID. When the destination exactly matches a registered project page, the generated bootstrap swaps the mounted page without reloading the browser: it emits `OnHide`, removes the previous page and its floating layer, disposes generated bindings, mounts the target, and invokes its normal `OnCreate`/`OnShow` lifecycle. Page-local runtime state is therefore recreated on each route activation.

The canonical internal URL uses History routing over HTTP/HTTPS, with Hash routing available for static hosts and file delivery. Direct links and browser back/forward events resolve through the same router: an empty initial URL opens the mandatory `index` page, while an unmatched URL redirects to the mandatory `404` page at `/404` (or `#/404` in Hash mode). Destinations that do not match a project page retain `Navigate`'s browser behavior, including external URLs and explicit new-window targets.

Page-owned `parameters` definitions are the source of truth for navigation input
types, defaults and validation. The Registry exposes their configuration action;
a dedicated Designer command applies the edit with undo/redo. The language
package generates the same project-wide `WebRadPageParameters` module
augmentation for Monaco and compilation, plus a concrete parameter interface
for each generated page class. The shared instance-reference scope declares
`params` separately from component names, preserving lexical shadowing and
repeating-row boundaries. Bare references lower through the existing AST and
symbol analysis; authored source is unchanged.

`WebPageRouter` serializes scalar navigation inputs into the History query or
Hash route query, validates the destination before programmatic activation and
installs a frozen parameter context keyed by the physical root element before
the authored constructor runs. The rendered root and its authored wrapper read
the same context. Updating parameters on an active route replaces the snapshot
and emits `OnParametersChanged` without recreating the page. Direct links and
browser history use the same parser. Runtime code depends only on browser APIs;
Preview and exported applications consume the same embedded sources. See
[Browser routing](browser-routing.md) for the input and query-handling contract.

## IDE themes

The dark IDE theme uses neutral graphite surfaces inspired by VS Code's classic dark theme: `#1e1e1e` for the workspace and editor, `#252526` for panels, and `#333333` for toolbar surfaces. The activity rail shares the panel background (`#252526` in dark mode) with the adjacent sidebar and Inspector. Application chrome colors are centralized in `theme.css`; the Designer stylesheet supplies layout rather than a second color palette. Monaco uses the matching editor, gutter, widget, and selection colors. Theme switching remains transient IDE state and does not rewrite authored component styles or generated application styling.

## Commands and selection

The shared Style command removes instance visual overrides through the Component
Registry's style catalog mapping when assigning or removing a style. It retains
the previous properties and style reference in one history entry. The Inspector
projects compatible base values for the active theme when a property has no
instance value; it does not persist copies of the style. This contract also
applies to multi-selection, reusable documents and shared Menu definitions.

`SelectionManager` owns ordered selected IDs and anchor selection. `CommandHistory`
stores each Designer edit as a reversible command with inverse deltas. Before recording an edit,
the IDE validates the resulting document in the current project and retains the
canonical document returned by the Project Model. A multi-property edit forms one
command, so related changes are validated together. If validation fails, the
document and its undo and redo stacks retain their previous state.

## Code and language services

Each user file owns one long-lived Monaco TypeScript model whose URI matches its project path. Models survive Design/Code/Preview switches so undo history, view state, cross-file definitions, references, rename, hover, signature help, formatting, inlay hints, and IntelliSense share one project-wide language-service graph. Model edits are projected back through `ProjectController`; the versioned Project Model and its user-source map remain the source of truth.

The workbench owns model view states rather than the editor wrapper's global cache. It saves and restores cursor, selection, scroll and folding before applying a new navigation request, and releases those states with the project's models. Project-driven source changes use a minimal undoable Monaco edit, preserving unaffected content, CRLF boundaries and Unicode characters. Loading callbacks read the latest project snapshot; asynchronous component completions are discarded when their model/version, metadata or cancellation token has changed. Content subscriptions acknowledge the updated buffer without rescanning other unchanged project models on every keystroke.

Runtime declarations and every generated page declaration are synchronized as disposable TypeScript extra libraries. Stale models and declarations are removed when pages or projects change, while generated implementation files remain separate and replaceable. User files are changed only by explicit editor actions or TypeScript AST transformations. Event generation parses TypeScript, detects the target class/method, inserts a method through compiler AST nodes/printers, and returns both its stable navigation range and a collapsed cursor target inside its body. Monaco reapplies a pending target after asynchronous editor mounting, reveals it, and focuses the handler body.

Every non-root component in a page, visual or nonvisual, becomes a typed `public readonly Name: RuntimeType` field on the generated base class. Authored instance code can use either `Name` or `this.Name`; the root remains `this`. Monaco inserts the bare component name and offers native typed property completion. Generated declarations carry document-specific component metadata. A custom TypeScript worker appends module-local declarations to language-service snapshots only, keeping authored models and diagnostic offsets unchanged. Hidden declarations are excluded from formatting, outline, references, and code fixes; definition navigation targets the actual generated field.

The same instance-scoped contract includes identifier-named fields, methods and accessors declared in the authored page or reusable class, including TypeScript `private` and `protected` members. For example, `idselecionado = 7` and `FormatarDataHora(value)` resolve to that instance's members. The AST discovers these declarations on each source revision; editor-only aliases retain indexed member types, overloads and generics. Lexical variables, parameters and imports take precedence. Static members and JavaScript `#private` identifiers retain ordinary TypeScript syntax. Bare access is limited to instance bodies, initializers, method defaults and lexical arrow callbacks; ordinary nested functions require an explicit receiver. `this.member` remains supported, and no instance members become browser globals.

Compilation lowers only symbol-resolved references in an in-memory build copy. Readonly writes remain errors, and native definite-assignment analysis is rechecked on the lowered copy when constructor assignments use bare fields. Definition navigation targets the authored member; references and rename combine bare and explicit member uses while excluding local bindings and hidden declarations. The saved TypeScript and project format remain unchanged.

The compiler shares the same AST and symbol-based resolver. It type-checks an in-memory snapshot, then qualifies only unshadowed component references in its browser bundle input. Local variables, parameters, imports, object keys, strings, comments, and existing qualified accesses retain normal TypeScript semantics. Bare references work in instance methods, accessors, field initializers, constructors after `super`, and nested arrow callbacks. Static code, module-level use, nested classes, and ordinary function callbacks report an instance-scope diagnostic. Each reusable placement uses its own receiver; no component globals are emitted or authored files rewritten. Component renaming remains a Designer action.

Instance-method parameter defaults and destructuring defaults use that same receiver. Block-scoped loop and catch bindings shadow components only in their lexical scope; module-level `var` retains normal module binding semantics. The TypeScript worker retains at most 32 document snapshots and scope records, keyed by source/declaration versions and invalidated when metadata disappears. Both bare and `this.Name` component-field renames are rejected by Monaco so the Project Model remains authoritative; ordinary local-symbol renames still work.

For the registered MVP component set, Registry metadata and runtime declarations constitute one typed authoring contract: properties exposed by the Registry have corresponding runtime accessors on their component type, so completion after `this.Name.` reflects the API that executes in Preview. Renaming a component regenerates the field and declarations but deliberately does not rewrite user-authored TypeScript automatically. Existing references to the old name remain visible compiler diagnostics until the author updates them.

Monaco reports syntax, suggestion, and semantic markers continuously for fast feedback. The Problems projection merges and deduplicates those markers with the last authoritative compiler result, preserves source/code/range metadata, and navigates either to source code or the affected model component. The standalone F9 compiler remains authoritative because the embedded Monaco TypeScript service and the build compiler can be different patch versions.

The editor's JetBrains Mono Light face is self-hosted from the pinned `@fontsource/jetbrains-mono` package. Vite emits the weight-300 normal and italic webfont assets into the renderer bundle, and the renderer CSP permits only the packaged self origin. Monaco therefore has identical typography in development and installed applications without a system font or CDN dependency. The Electron package also carries `JetBrainsMono-OFL.txt` beside its resources so every distributed copy includes the font copyright and SIL Open Font License 1.1.

## Cross-platform decisions

Filesystem paths remain native inside Electron and are converted to URI/path forms at boundaries. Build logic is a Node API rather than shell scripts so Windows and Linux share behavior. Runtime and compiler output contain no Electron imports.

## RestGO integration

`RestGO.payments` extends the browser-only SDK with gateway-scoped customer
checkout, operation, history, and subscription-cancellation routes. It explicitly
uses session authentication and shares the existing transport/renewal behavior.
Trusted prices, ownership, provider credentials, workers, webhooks and result
synchronization remain on RestGo. Successful HTTP 202 represents preparation,
independent of financial status and database synchronization markers.

`WebPayments` is a centrally registered nonvisual `WebNonvisualComponent`.
`Pay`, `Subscribe`, and configured-mode `Checkout` coordinate session restoration,
durable recovery, checkout creation/readiness, and opening the provider URL from
one explicit authored action. Automatic resume never creates a charge or
redirects. Refresh, history accumulation, selected cancellation, confirmation and
observation share workflow ownership and typed state/semantic events. Duplicate
matching actions share a promise; purchase-scoped browser/custom locks coordinate
attempt creation across instances/tabs. Storage failure/corruption never silently
replaces the idempotency key. Default browser storage contains only versioned
recovery data, with runtime-only custom adapters available.

Only gateway slug, mode, enabled/polling settings, and default-on persistence,
resume and observation belong in format-v2 props; strict parsing rejects runtime,
credential and checkpoint fields. The generic generator constructs/disposes
typed instances and scopes nonvisual runtime identities by reusable placement.
Attempt keys bind API/customer/gateway/source/mode; automatic recent-attempt
lookup is additionally instance-scoped. Explicit cross-page resume can fall back
to the gateway/customer's recent attempt. Monaco declarations and embedded sources
are generated from TypeScript. Browser-runtime client/auth subscriptions cancel
obsolete workflows on connection/identity changes without an Electron bridge.
See [Payments](payments.md) for navigation/Preview limitations and examples.

`WebFileUpload` is a registered nonvisual `WebNonvisualComponent` service with `OpenFile()` and `SendToRestGO()` methods. It owns a hidden native chooser only while selecting, returns name/available relative path/byte size/extension, and keeps browser `File` objects and request state local to each instance. The existing component-property model persists only the filter, enabled state and default visibility. Upload results preserve all RestGO Storage metadata and add an absolute URL retaining the connection prefix; private-file authorization is unchanged. Registry-owned `OnProgress` metadata scaffolds typed percentage/byte fields in Monaco so authored code can update other components. The shared SDK measures actual cross-origin XHR upload progress with credentials disabled; same-origin/unsupported/custom-fetch calls retain cookie-omitting fetch and indeterminate progress. XHR can follow redirects before final-URL rejection, so configured instance URLs must be final. Generated page/reusable classes construct nonvisual services from saved properties and dispose them with their scope, cancelling chooser/upload state and event subscriptions. No visual rendering or style is emitted for File Upload.

`RestGoClient.CurrentUser` projects the SDK's last server-confirmed identity as a readonly, frozen snapshot with `nome`, `email`, `id`, `emailconfirmed`, and `ativo`. The authentication service owns the projection, so shared runtime and standalone clients follow the same login, restoration, refresh, validation and termination state. Reads do not issue requests, expose credentials, trust persisted identity, or assert current server validity. The value is null before successful restoration, without a session, and after disposal; transient errors preserve confirmed identity. Existing `getUser()` remains the server-validation API.

`WebApiClient` can opt into the additive `connection: 'restgo-session'` component configuration. The runtime resolves the shared RestGO client for every request, pins the URL to its configured origin and base path, validates/renews the current SDK session, and supplies its Bearer JWT. It refuses anonymous requests and raw API-token fallback. Callers cannot change the base, escape the endpoint prefix, replace Authorization, or follow redirects. Endpoint HTTP failures retain the existing API Client errors and lifecycle events without automatically replaying a write operation.

The IDE projects this connection through a read-only integration URL and separate request-setting tabs. `packages/designer` builds browser test requests from the Project Model; a transient JWT source can use the runtime's public request-preparation helper. Neither the test JWT, chosen upload files, nor sampled response bodies enter the persisted configuration. Multipart text fields use URL-encoded configuration content, while native files are supplied as runtime `FormData` overrides. Existing client configurations without a connection continue to use their authored base URL.

The Registry also exposes `OnUnauthenticated`, scaffolded through the same AST generator with a `WebPage` sender and no user payload. The bridge reports confirmed anonymous entry and authoritative session termination once per anonymous period, resetting after authentication or a new shown-page observation. Each client has one ref-counted browser monitor, with validation every 30 seconds while visible and on focus/visibility restoration; concurrent requests share the SDK validation. The initial notification performs a fresh server check rather than treating a null initial identity following a network failure as proof of logout. Revision checks suppress an old anonymous result after a newer auth notification. Hidden/disposed pages cancel notifications, and the last observer removes the timer and focus/visibility listeners. Disabled integration and transient failures never emit anonymous state. Existing event-map persistence needs no schema change.

The WebPage Registry definition exposes `OnLogin` and `OnLogout` under Interaction's RestGO category. Metadata selects public `WebPageLoginEventDetail`/`WebPageLogoutEventDetail` types and a `user` destructuring scaffold through the existing TypeScript AST handler generator. Bindings use the existing root event map; no project schema change is required. Shown pages observe the shared SDK and release their subscriptions on hide, close, or disposal. Mounted reusable authored scopes with root auth bindings release them on disposal. Notifications are queued outside the SDK callback iteration so handlers can navigate safely. Login delivers the current user once on restoration or a successful login; token renewal and same-user validation update identity without repeating login. Logout delivers the last authenticated identity on authoritative termination. DOM payloads contain user identity and a login restoration flag, never access or refresh credentials. Page fields remain instance-local, and `RestGO.getUser()` provides a fresh server-validated identity for other handlers.

`packages/restgo-sdk` owns the browser-safe TypeScript client for the documented RestGO user authentication, Storage, and versioned dynamic API contracts. It depends on browser APIs rather than Electron, Node, React, or the Designer. It can also be imported independently through its public package export.

The versioned Project Model owns `settings.restGo`, including the enable flag, instance base URL, optional application `apiToken`, API version, default database, and session persistence policy. The single **RestGo integration** section edits one transactional draft and the normal project save persists that configuration to disk. The application token is emitted to Preview and generated browser code, so it must be appropriate for client access. User JWTs and transient request results are runtime state rather than project settings. Administrative credentials are not part of the native project configuration.

The browser runtime owns the shared `RestGO` client. The compiler configures it from the validated model before constructing pages and starting the router, so page navigation shares one authentication state. Both the runtime import and the generated global resolve to the same client. Access while the integration is disabled fails with a clear configuration error.

The shared transport selects the raw application token for automatic dynamic API requests without a session and `Bearer <JWT>` with a session. Signup and login explicitly select `auth: 'none'`, omitting `Authorization` even when an API token or JWT is available. Signup does not require a configured token, wait for session renewal, or start a session; the server must allow anonymous common-user registration. A rejected signup or login does not revalidate or clear the existing session. Logout returns automatic dynamic calls to the application token. Explicit dynamic credential modes, other public endpoints, and refresh preserve their endpoint contracts; no automatic credential-type fallback occurs after rejection.

The SDK client exposes positional `login(email, password, remember = false)` and direct `logout`, `getSession`, `getUser`, `refreshSession`, and `onAuthStateChange` methods for event code. They delegate to the same authentication service and preserve typed `{ data, error }` results, session lifecycle, and event subscriptions. Routing and presentation remain responsibilities of authored code. These methods are available through the shared facade and independent SDK clients, without additional globals or persisted settings.

Authentication renews JWTs through the public `POST /auth/refresh` contract using only the opaque refresh token in the body. Single-use rotation shares one in-flight operation within a client and uses the browser Web Locks API across local-storage clients/tabs. It rereads stored credentials after acquiring the lock, persists the entire rotated pair atomically, and never treats a cached user identity as authoritative. Local shared sessions require Web Locks in a secure context; isolated session/memory storage has a realm-local queue. Network/429/5xx failures retain credentials with bounded exponential retry intervals and `Retry-After`; refresh 401 clears the session. Protected requests retry once only after rejection with 401 and successful renewal; mutations are never replayed for transient transport errors. Dynamic endpoint 401 first checks `/auth/session` to preserve credential-mode errors.

Browser timers renew before expiry; requests and initial restoration also recover an expired JWT. `TOKEN_REFRESHED` exposes the returned identity and new credentials to subscribers. Logout waits for an in-flight rotation and revokes the resulting session token under the same lock. Authentication generation checks prevent older responses from replacing a newer login/logout. Reconfiguring the runtime disposes the previous client's timers/listeners; disposal preserves credentials and an already completed rotation without revoking the server session.

The compiler embeds SDK sources alongside runtime sources and bundles them into ordinary web applications. Monaco consumes declarations generated from the SDK TypeScript with the TypeScript compiler; authoring, standalone imports, Preview, and packaged compilation share the same public contract. The runtime source synchronization check also detects drift in SDK sources and declarations.

Project resources are model-owned `sourceFiles` descriptors and portable `assets` snapshots. Native Project menu commands create authored Models/Units or request asset selection through the narrow preload bridge. The main process checks the trusted frame and opened-project capability before and after the native picker; the renderer cannot supply an external asset path. Project file transactions protect unowned files and preserve source buffers. Monaco and the compiler consume Models/Units in the existing project source graph. Build decodes imported assets; Preview serves only manifest-owned bytes below its revocable publication token.

`WebVideoUpload` is a DOM-less service registered centrally in Nonvisual. Its optional authoring properties live in format-v2 component `props`, validated by `VideoUploadPropertiesSchema`: chooser filter, title, descri, visibility, chunk size, file-size limit in MiB and duration limit in seconds. Runtime files, sessions, checkpoints and progress are rejected from this persistent property bag. Native metadata inspection and local limits belong to the browser runtime; they do not change server policy. Each page/reusable placement constructs and disposes its own typed instance through the existing generic nonvisual generator and tray.

The shared SDK `videos` service owns binary resumable HTTP, SHA-256 chunks, session offset reconciliation, bounded retries, idempotent completion and processing polling. Explicit binary transport preserves `application/octet-stream` while multipart still supplies its own boundary. Resumable writes disable blind 401 replay and reconcile after shared authentication renewal. A serializable runtime checkpoint binds session IDs to server, owner and a bounded-memory SHA-256 chain over all file bytes. Pause/disposal abort local I/O; only explicit cancellation deletes the open remote session. Monaco declarations for this runtime API are emitted with the TypeScript compiler, and runtime/SDK sources remain embedded in ordinary browser bundles. See [Video Upload](video-upload.md).

`WebVideoPlayer` owns an inner video element and one Shaka UI overlay/player per physical component host. An internal WeakMap shares the same concrete object between runtime mounting and generated page/reusable constructors; authored references remain instance-scoped. Persistent format-v2 properties contain only a discriminated RestGo-ID or HLS/DASH URL source and validated playback/appearance options. Designer representations perform no media loads. Source drafts use an explicit Inspector Apply action through the ordinary property command/history pipeline.

Shaka 5.2.13 UI JS/CSS/license are embedded at runtime-source synchronization and resolved in a dedicated compiler namespace. Controls CSS is placed in the components layer so project styles retain precedence. Private Shaka requests are associated with an instance-owned media context and delegated at the actual HTTP boundary to `RestGoVideosClient.getMedia()`, which validates origin/proxy prefix/video ID and reuses the shared session renewal. Fetch omits cookies and rejects redirects for both SDK media and external streams. Generation checks, AbortController and serialized teardown prevent old loads from replacing newer sources. The overlay owns player destruction; auth observation and poster Blob URLs are released with the source. See [Video Player](video-player.md).

`WebReportBuilder` is a centrally registered nonvisual service. Its version-1 JSON template is stored in format-v2 component properties and edited as an isolated draft in the maximized report designer. The browser-safe `@webrad/runtime/report-template` public entry owns the shared document contract, validation and serialization. The Project Model validates persistent templates; the IDE edits that same structure and saves through the usual command/history pipeline. No generated PDF, loaded API response, runtime parameter override or preview state is persisted.

`@webrad/runtime/report-format` formats Label and Memo values before text measurement.
The editor and generated
application share the pagination and PDF font measurements in
`@webrad/runtime/report-pdf`. Auto-growing Memo placements can shift downstream
elements without mutating authored coordinates. The editor projects each prepared
page into SVG. Its sample provider lives in `@webrad/designer` and derives editable
fixtures from saved schemas and parameter defaults without invoking API clients.
Sample values, selection, snapping, rulers and zoom stay outside the Project Model.

Repeater field insertion and responsive resizing live in `@webrad/designer`.
The editor saves ordinary elements with stable IDs and millimetre geometry. One
shared row tree supplies every record column. Each Header or Footer column owns
its own children. Fixed-count records produce one-based numbers locally, so the
compiler and runtime only request client bindings for actual API sources.
`repeaterPages` in `report-pdf-layout.ts` groups complete rows with their required
sections, closes each page's frame and removes the last gap on that page. Both
the SVG proof and PDF renderer consume these placements.

The report runtime snapshots already completed ApiClient responses and parameter values, recursively expands repeaters with group Header/Footer sections, parent-relative list sources and record grids, paginates complete records between repeated page headers/footers and emits a real PDF. Group template nodes contain arbitrary report children and inherit their enclosing record context. Static Groups support ordinary positioning, including side-by-side boxes and fixed page bands; Groups containing Repeaters expand to their rendered content height and remain indivisible pagination blocks. Pure expansion and geometry live in `report-pdf-layout.ts`; `report-pdf.ts` paints text, images and vector backgrounds/borders/dividers, including rounded Group frames behind their children. Designer tree operations retain stable identities across nested sections and Groups. The compiler binds document-local clients by stable ID and authored name, including isolated reusable placements. The shared BarCode renderer uses bwip-js to encode values locally. The editor displays its SVG and the PDF renderer translates the generated strokes and filled paths to vector operators. The compiler embeds bwip-js and pdf-lib JavaScript, dependency declarations and licenses for offline packaged compilation. Generated parameter names/types and report-template APIs share the normal page/reusable instance language contract; runtime-loaded schemas additionally expose validated dynamic parameter access. External JSON replacement is atomic and does not run scripts or execute ApiClient requests. Preview permits Blob PDF frames and report-only sandboxed windows created without the IDE preload. See [Report Builder](report-builder.md).
