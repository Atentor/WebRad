# Codex integration

Open **Codex assistant** in the activity bar to describe changes to the active
page, reusable component or menu. Codex proposes native WebRAD components,
responsive layout, structured visual styles and typed event methods. Inspect
the proposal before applying it to the project.

Component proposals use the same insertion and property rules as the standalone
MCP server, including position, size and responsive layout. The IDE applies
proposals to the open document and records them in Designer history.

The assistant's instructions identify [the official WebRAD documentation](https://webrad.atentor.com/docs)
as the reference for documentation and examples. This supplies the reference URL;
it does not fetch the website or add its contents to the request. Registered
components and generated public API declarations remain the implementation contract.

## Connect

1. Install [Codex CLI](https://developers.openai.com/codex/cli) or the Codex IDE
   extension. WebRAD discovers the native executable on PATH and in standard
   extension locations. Use **Connection settings > Codex installation > Select
   executable** if discovery cannot find it. Windows requires `codex.exe`, not
   an npm `.cmd`, PowerShell script or command shell.
2. Select **Sign in with ChatGPT** and complete the browser flow. WebRAD uses
   a separate Codex profile; it does not read authentication tokens from another
   editor or ask you to paste credentials into the project.
3. In the composer, choose an available model and its **Reasoning effort**.
   WebRAD supports **GPT-6.2 Sol**, **GPT-6.2 Astra**, **GPT-6.1 Terra** and
   **GPT-6.1 Sol**. The model list and each model's reasoning options come from
   the connected Codex catalog. If a saved model is unavailable, choose
   another model in the composer. Successful inference confirms account access.
4. Open a visual document and enter a request. **Enter** sends it;
   **Shift+Enter** inserts a newline. **Stop** cancels generation or review.

Example requests:

- “Create a registration form with name and email fields, a save button and
  typed validation. Use a column layout with consistent spacing.”
- “Improve this page's spacing and alignment while preserving its behavior.”
- “Look at the shopping cart. Align the grid and the monthly total using
  the existing styles. Keep the payment buttons and their handlers.”
- “Bind the selected button to a typed handler that copies NameEdit.value
  into SummaryLabel.text.”

## Review and apply

While a request is running, the conversation streams commentary, the proposal's
human-readable summary, and reasoning summaries when the selected model sends
them. The panel follows the latest text while you are at the bottom. Scrolling
up lets you read earlier messages. **Generation activity** keeps commentary and
reasoning summaries available for that response during the current IDE session.
The transcript is excluded from saved conversation history.

Expand **Request usage** under a response to see reported input and output
tokens, including the cached input and reasoning portions. WebRAD attributes
changes in the provider's cumulative thread counters to the individual request,
including its repair turns. The panel identifies partial coverage or displays
**Token usage unavailable** when the provider supplies insufficient data.
It also shows how many of the page's component instances appear in the context
outline, the number of canvas images sent or reused, and repair attempts.
Repairs count resubmissions after a failed draft check and extra turns the IDE
requests to repair a proposal.
These request details are saved with the local conversation.

The activity indicator shows elapsed time and the latest host or provider
status. A quiet-period note appears after 30 seconds without an update.
**Stop** remains available. Motion follows the system's reduced-motion setting.

The footer shows **5 hours** and **Weekly** usage percentages and reset times
reported by Codex. Only matching window durations are labeled this way; missing
windows remain unavailable. Usage refreshes every minute while the panel is open
and after quota notifications and requests. Errors identify stale snapshots.
These meters describe reported usage, not a guarantee that another request will
be accepted; account entitlement remains controlled by Codex.

Use **Conversation history** in the header to list and reopen previous chats for
the current project. **New conversation** preserves the current chat and starts
an independent conversation context. Each chat retains its draft; the history
shows its first request as the title, message count and last update. Chats can
be deleted from this list without changing the project or undoing applied edits.
Switching and deletion are unavailable during generation or review. WebRAD
restores saved messages and drafts when the project reopens.

The review lists each component, layout, style and code change. Expand
**TypeScript** to inspect current and proposed authored source. Model and Registry
validation and strict TypeScript diagnostics must succeed before **Preview
changes** is enabled. Open that preview to compare **Current** and **Proposed**
at different viewport sizes and zoom levels. The preview renders the Designer
with the proposal's component tree and styles. TypeScript behavior remains
available for code review and requires running the application to observe.
After the proposed view renders, return to the review to use **Apply changes**.
Opening and closing the preview leaves the project, source and undo history
intact. **Discard** removes the proposal from consideration. Existing project
errors are shown in the review and can block the preview.

A style assignment must reference an existing style for the component's type
or a new style of that type declared in the proposal. If generation produces
an unresolved style reference, WebRAD asks Codex to repair the style
assignments and definitions. WebRAD keeps the other proposed edits and shows
the repaired proposal only after the normal review succeeds.

For enum properties and layout settings, the diagnostic lists the allowed
values. WebRAD can ask Codex to revise the affected value and checks it against
the Component Registry before reviewing the proposal again. Generation can
make up to two repair attempts when review reveals successive issues.

An invalid proposal stays visible with its diagnostics. Use **Recheck** to run
the local model/TypeScript review again without sending another inference
request. This can recover an interrupted or timed-out review; deterministic
errors require a revised proposal or a project correction. Review is cancellable
and stops after two minutes if the compiler does not respond.

Continue the conversation to clarify business rules or ask Codex to revise a
proposal. Recent proposal details and diagnostics accompany follow-up requests.
If the project changes during generation, prepare a new proposal against its
current revision. A stale proposal cannot overwrite later work.

Applying changes creates one **Apply Codex proposal** entry in the document's
Designer history. **Undo** and **Redo** cover its component, code and style deltas.
Undo refuses to overwrite a later source edit or delete a newly shared/edited
style. Save the project normally to persist the result. Use **F9** separately to
execute Preview; a successful type review does not establish runtime correctness.

## Authoring boundaries

The integration edits an existing active visual document. Create or open pages
through the normal IDE workflow first. Other documents, settings, dependencies,
assets and generated source files are not edited by the assistant.

Component types, properties, events and layout fields come from the central
Registry. New styles use the existing structured style catalog. Method edits use
the TypeScript AST and preserve surrounding authored code. Both `Name.member`
and `this.Name.member` retain their existing instance-scoped semantics. Inline
type-only imports can reference public runtime types, the active generated
document types, and declared project Models/Units. They do not load scripts or
alter the authored file's executable imports.

The assistant cannot insert `WebHtml`, author a substitute HTML/React interface,
install packages, create component classes or directly manipulate DOM objects.
New methods reject `any`, inferred-any values, type assertions, non-null
assertions, diagnostic suppressions, external script imports and nonnumeric
computed property access. Existing authored code and embedded HTML are retained;
these checks govern the new assistant edits, not all behavior of existing code
or third-party services. Unsupported requirements should be reported rather
than presented as working functionality.

## Local state and context

WebRAD identifies the IDE. The opened project's name comes from the Project
Model's `project.name`, independently of the IDE brand or active page name.
Every request, including incremental context updates, carries the current
project ID/name. This identity supersedes earlier assistant guesses without
discarding conversation history. If the project name is unavailable, the
assistant is instructed to use neutral wording instead of inventing a name.

Preferences are stored in `<WebRAD user data>/codex/preferences.json`. Codex owns
authentication in `<WebRAD user data>/codex/profile`; its working directory is an
empty sibling folder. No credentials are serialized into `.wrproj`, generated
applications, renderer state or diagnostic logs. Shells and environment access
are disabled for proposal threads, and unexpected tool/approval requests are
rejected by the host.

Requests use the current in-memory project snapshot, including unsaved edits.
Describe the change in the composer. WebRAD uses names and visible text to
find likely targets in the active document. An existing selection can help
resolve an ambiguous request. For a general page request, the assistant starts
with a bounded outline. For a targeted request, it receives the relevant
layout and component descriptions, keyed by instance ID. The page component
count includes each instance, so several labels of the same type count separately.
Codex can inspect other pages, reusables, menus, Models and Units as references.
Proposed edits target the active visual document.

For visual work, Codex can call `webrad_capture_canvas` to inspect the rendered
Designer. The tool frames visible targets with surrounding space or returns the
visible page area for an overview. The image includes viewport, zoom and crop
coordinates. WebRAD compares each fresh capture with the last image delivered
in that provider thread. Matching image content and geometry can be referenced
by ID. A new thread or provider context compaction clears the reference, and
the assistant can request a fresh image. The capture excludes surrounding IDE
panels. For offscreen elements or a hidden Designer, the project model still
supplies component bounds, parent layout and style assignments.

The built-in project MCP uses an authenticated loopback connection. Codex reads
the project identity, active document and inventory counts before proposing edits.
It can request individual entries as needed, search for existing
styles by component type, read their states and theme overrides, inspect
component trees, and read authored TypeScript in pages. The MCP reads the same
snapshot as review, with the same source redaction. The MCP draft check uses the
full proposal review, including strict TypeScript and event binding checks. The
IDE gives a successfully reviewed draft an ID scoped to that generation turn.
Codex can return that ID with empty edit lists. WebRAD uses the exact reviewed
edits for preview and apply.

Event bindings use the parameter types registered for the component. Handlers
may omit unused trailing parameters. Normal events accept both synchronous
`void` handlers and asynchronous `Promise<void>` handlers. Events that require
synchronous execution, such as `OnBeforeTabClose` and row or cell calculation,
require a `void` result. Binding diagnostics identify the component, event and
handler directly.

Codex can look up style IDs, names, types and definitions through MCP. Review reuses an existing
style when the component type and state definitions match and there are no
theme overrides. A conflicting project-wide style name is flagged for repair.

Each assembled text prompt is capped at 1 MiB measured as UTF-8. Visual requests
start with a bounded layout description. Code requests can include a short
sanitized source or outline. Through MCP the assistant can filter the tree,
read one component, find a handler in authored source and look up a registered
property or typed API by name. Longer results are paged. Asset binary bodies
and environment-variable values are excluded from the model and source context.

Common password, token, authorization, credential and header configuration
fields are masked. AST-based source snapshots mask recognizable credential
literals and credentials in HTTP URL parameters; this does not detect every
possible secret in arbitrary code or chat. Do not include credentials in chat
or source. Omission markers cannot be written back through a proposal.

Conversations and unfinished drafts are saved in the version-1
`<WebRAD user data>/codex/conversations.json` file, scoped by project folder and
project ID. Writes are serialized and atomically replaced, with a 400ms typing
debounce and a flush on project switches/unmount. Page unload also requests a
best-effort flush; a crash or forced termination can lose the latest unsaved
draft characters. The file is local plaintext
IDE data, outside the project and generated applications. Each project retains
up to 100 conversations, each with at most 30 messages (the initial message and
the latest 29). Storage is limited to 32 MiB; load/save errors are reported
instead of silently overwriting unreadable history. Deleting a conversation
removes its local messages and draft. Restored history contains text and
apply/discard decisions and optional per-request usage. Older messages can
omit the usage field. Executable proposals tied to obsolete revisions stay
out of restored history.
Request a fresh proposal before applying changes after restarting the IDE.

Within one connection, consecutive requests in the same conversation/model reuse
the Codex thread. Updates to the same document use JSON Patch. A change to one
included component can send just its changed property. Removals are explicit.
Switching documents or losing the previous context sends a fresh bounded
description. Reconnects, model changes, eviction and the eight-turn renewal
start a new thread when needed. At most eight threads are retained. Evicted threads are
archived. Provider threads remain ephemeral: saved local history is restored
as a bounded textual handoff, including the initial request and recent messages,
when a new thread is needed. Full proposal JSON and compiler diagnostic lists
are no longer echoed as chat history. At most five current review errors, each
capped at 500 characters, are included for a focused repair. The progress
message reports the number of characters sent. **Request usage** uses provider
token counters. Saved usage and canvas images are excluded from the textual
handoff. Thread reuse still carries provider-side context cost.

Failed or cancelled sends restore the prompt when its draft is still empty.
Late responses cannot populate another project's conversation. Project edits
use normal filesystem persistence. Preferences are written atomically, and
unavailable saved model choices remain explicit until you select an available
model and reasoning level.

This implementation uses the documented
[Codex app-server protocol](https://developers.openai.com/codex/app-server).
Local source review is separate from verification of sign-in, inference,
appearance and native packaging.
