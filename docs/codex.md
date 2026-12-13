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
- “Bind the selected button to a typed handler that copies NameEdit.value
  into SummaryLabel.text.”

## Review and apply

While a request is running, the conversation streams commentary, the proposal's
human-readable summary, and reasoning summaries when the selected model sends
them. The panel follows the latest text while you are at the bottom. Scrolling
up lets you read earlier messages. **Generation activity** keeps commentary and
reasoning summaries available for that response during the current IDE session.
The transcript is excluded from saved conversation history.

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
Switching and deletion are unavailable during generation or review. History is
kept for the current IDE session, including reopening a project, and is cleared
when the application exits. It is not disk-persisted history.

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
Context includes the active document and its authored source, selection, the
inventory of all pages, reusables, menus and TypeScript sources, navigation and
instance types, native component metadata, runtime declarations, styles, themes,
package declarations, API configuration and asset metadata. Asset binary bodies
and environment-variable values are excluded. Other document models and source
files, including Models and Units, are read-only reference; changes still target
the active visual document only.

The built-in project MCP uses an authenticated loopback connection. Codex reads
the current project inventory before proposing edits. It can search for existing
styles by component type, read their states and theme overrides, inspect
component trees, and read authored TypeScript in pages. The MCP reads the same
snapshot as review, with the same source redaction. The MCP draft check uses the
full proposal review, including strict TypeScript and event binding checks. The
IDE reuses a successful review when Codex returns the same edits.

Event bindings use the parameter types registered for the component. Handlers
may omit unused trailing parameters. Normal events accept both synchronous
`void` handlers and asynchronous `Promise<void>` handlers. Events that require
synchronous execution, such as `OnBeforeTabClose` and row or cell calculation,
require a `void` result. Binding diagnostics identify the component, event and
handler directly.

The initial prompt includes style IDs, names and types. Codex can look up style
details and supplemental project files through MCP. Review reuses an existing
style when the component type and state definitions match and there are no
theme overrides. A conflicting project-wide style name is flagged for repair.

Input is capped at 1 MiB measured as UTF-8. The active document, its source and
core metadata must fit. A smaller allowance covers supplemental files and
documents, with AST outlines and component structure available as fallbacks.
The full inventory remains visible. MCP can retrieve details omitted from the
initial prompt. Large omitted runtime type aliases are identified in the context.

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
apply/discard decisions, not executable proposals tied to obsolete revisions.
Request a fresh proposal before applying changes after restarting the IDE.

Within one connection, consecutive requests in the same conversation/model reuse
the Codex thread. Context updates replace only changed top-level sections and
explicitly remove absent sections, using the current Project Model and authored
sources. A complete snapshot is sent on reconnect, a model change, eviction, or
after eight turns. At most eight threads are retained; evicted threads are
archived. Provider threads remain ephemeral: saved local history is restored
as a bounded textual handoff, including the initial request and recent messages,
when a new thread is needed. Full proposal JSON and compiler diagnostic lists
are no longer echoed as chat history. At most five current review errors, each
capped at 500 characters, are included for a focused repair. The progress
message reports actual input
characters sent, not an estimated token count or a claimed billing reduction.
Thread reuse still carries provider-side context cost; renewal bounds growth
but no fixed percentage of token savings is guaranteed.

Failed or cancelled sends restore the prompt when its draft is still empty.
Late responses cannot populate another project's conversation. Project edits
use normal filesystem persistence. Preferences are written atomically, and
unavailable saved model choices remain explicit until you select an available
model and reasoning level.

This implementation uses the documented
[Codex app-server protocol](https://developers.openai.com/codex/app-server).
Local source review is separate from verification of sign-in, inference,
appearance and native packaging.
