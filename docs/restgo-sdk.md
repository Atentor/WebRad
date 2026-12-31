# RestGo SDK

`@webrad/restgo-sdk` uses standard browser APIs (`fetch`, `FormData`, `Blob`) for
authentication, Storage, videos, and dynamic APIs. Preview and compiled applications
share the client without Electron or Node.js. Public registration requires the
server to allow `POST /auth/users` without `Authorization`.

`RestGO.payments.gateway(slug)` provides customer-only `createCheckout`,
`getOperation`, `listOperations`, and `cancelSubscription` for Stripe/Asaas.
These use the Authentication session exclusively and accept HTTP 202 as success.
`WebPayments` adds one-call `Pay(sourceKey)`, `Subscribe(sourceKey)`, and
`Checkout(sourceKey)` flows that automatically recover/save the attempt, wait for
checkout and open it. Default persistence uses browser storage and purchase-scoped
Web Locks; automatic return recovery only restores/queries/observes and never
POSTs or redirects. `Resume`, `Refresh`, history pagination, current-subscription
cancellation and `WaitForConfirmation` keep normal frontend code concise.
`autoResume`, `autoWatch`, and `persistAttempts` default to true. Direct SDK use
remains a lower-level transport API with caller-managed attempts; SDK
`createCheckout` never opens a browser window. See [Payments](payments.md) for the
full component API and TypeScript examples.

`RestGO.videos` provides resumable binary uploads, verified checkpoints, library,
metadata, jobs, and HLS descriptors. The nonvisual `WebVideoUpload` integrates it
with Designer, Monaco, and Preview. These routes use the Authentication session,
never the application API token. See [Video Upload](video-upload.md).

The GraphQL Client exposes typed queries and mutations from its attached
endpoints under `operation`. Each operation has typed `parameter` fields and an
`execute()` method.
Saved operations run against a published RestGo database with the application's
Authentication session. See [RestGo GraphQL in WebRAD](restgo-graphql.md).

## Self-service account editing

`RestGO.auth.updateUser({ fullName?, email?, password?, currentPassword?, emailConfirmationUrl? }, { signal? })`
uses authenticated `PUT /auth/profile` and returns `{ user, sessionRevoked }` in the
standard result. Email/password changes require `currentPassword`, revoke all
sessions and clear the SDK snapshot. Other successful changes update the snapshot
and emit `USER_UPDATED`. Only the authenticated identity can be edited; activation,
permissions and confirmation state cannot be set by the caller.

`RestGO.auth.resendEmailConfirmation({ url?, signal? })` uses authenticated
`POST /auth/profile/email-confirmation`, sending optional `{ url }` for the public
confirmation page. `updateUser` accepts optional `emailConfirmationUrl` for the
automatic confirmation triggered by profile edits. Both use the server's default
when no URL is provided. Existing
`uploadAvatar`, `deleteAvatar`, `resetPasswordForEmail` and `logout` complete the
Menu account editor. Deploy the corresponding RestGo backend changes first;
these new SDK methods require the self-service endpoints.

`resetPasswordForEmail(email, { url? })` likewise accepts the reset page URL.
The Menu editor supplies its saved confirmation/reset destinations to these
methods. RestGO places the token in the URL fragment. Use absolute HTTP(S)
destinations, without token placeholders.

### Automatic email confirmation on any page

In a compiled WebRAD application with RestGO enabled, every page can receive
`email_confirmation_token` in its fragment or query string, for example
`/page2#email_confirmation_token=...` or `/page2?email_confirmation_token=...`.
The shared integration captures the token before authored page construction,
removes it with `history.replaceState` and calls `auth.confirmEmail(token)` once.
No Menu, session or page-specific event handler is needed. Hash-route parameters
such as `#/page2?email_confirmation_token=...` are also accepted; remaining route
parameters are preserved. Conflicting duplicate token values are rejected.

The application reports success, an invalid/expired link or a temporary failure
through the runtime's native browser message convention, in English or Portuguese
according to the document/project locale. A successful confirmation refreshes an
existing SDK identity; it never creates a login session or signs in the link's
owner. Reopening the original email link can retry a temporary failure. Consumed
tokens are not stored in the Project Model or browser storage. Link listeners are
replaced when the integration is reconfigured.

This automation belongs to the WebRAD runtime. A standalone SDK client still uses
`auth.confirmEmail(token)` explicitly. Password reset continues to require a new
password and `auth.confirmPasswordReset({ token, password })`.

## WebRAD configuration

### Preview session persistence

With **Persist session** enabled and storage set to **local**, F9 Preview and
F5 Debug share the application login for the same project. After signing in,
stop the current mode and start the other to restore the session. Restarting
Debug also restores the latest saved session. With secure OS storage the login
survives IDE restarts even when the loopback HTTP port and publication token
change. The main process stores only SDK credential metadata,
encrypted with the operating system's secure storage, under the WebRAD user
profile. Entries are isolated by canonical project directory, project ID, RestGO
server and storage key. They are never written to `.wrproj`, project files or
exported application assets, and are separate from IDE administrative credentials.

Each publication receives a temporary capability for the project's session
through the existing loopback server. The browser SDK uses a storage adapter.
The generated application has no Electron, Node.js or general IDE API access.
Switching modes revokes the previous capability and keeps the saved session.
Successful logout in either mode removes the shared credentials. The SDK
validates restored sessions with RestGO before trusting an identity. Preview
and Debug also share the project's in-memory browser partition while WebRAD
is open. Session storage and page variables start fresh on each launch.

Storage **session**, **memory**, or disabled persistence retains its existing
behavior. If secure OS encryption is unavailable (including Linux `basic_text`),
the Preview keeps an isolated in-memory session and reports a categorized warning;
it never writes unencrypted credentials. Existing logins in old port-scoped browser
storage are not imported: sign in once after updating. Server revocation, expiry,
account changes or a RestGO restart can still require a fresh login.

Standalone SDK clients can supply browser-safe `RestGoClientOptions.storage`
implementing `RestGoSessionStorageAdapter` for persistent local sessions. It has
`getItem`, `setItem`, `removeItem` and optional `subscribe`; it is ignored for
session/memory modes or disabled persistence. Ordinary exported applications
continue to use their own browser storage and receive no Preview capability.

Open **RestGo integration** through the database icon in the activity rail.
**Connection** has **Application**, **Administration**, and **Development login**
tabs. Application settings fill the work area, with related fields side by side
when space allows. **Apply configuration** stays in view while the settings scroll.

- Enable **Use RestGO in this application** and enter the HTTP(S) instance URL.
  Reverse-proxy prefixes, such as `https://example.com/backend`, are preserved.
- Use **API defaults** for the optional **Application API token** and default
  database slug. Leave the token empty for public registration/login; set it
  without `Bearer` only for dynamic APIs needing an application token. It persists
  as `settings.restGo.apiToken` and is visible in browser JavaScript. Request
  versions are chosen in API Client.
- Use **User session** to choose how long the application remembers users and
  set a storage key distinguishing applications sharing an origin.
- Click **Apply configuration**, then save the project (Ctrl+S). Settings persist
  in `.wrproj` under `settings.restGo`. **Up to date** means the form matches the
  current project configuration; saving the project keeps applied changes on disk.

The compiler configures the shared `RestGO` client before constructing pages.
Access while disabled throws `RestGoNotConfiguredError` with configuration guidance.
Automatic dynamic-API authorization uses `Bearer <JWT>` during a session and the
raw configured API token otherwise, including after logout. Rejection never
triggers a fallback to a different credential type.

Registration, login, refresh, and public recovery/confirmation calls omit
`Authorization`, even with an existing session/token. Failures of public calls
do not end a valid session. Keep `RESTGO_AUTHORIZATION` and administrative secrets
on the server; an application token is part of exported project code.

## Endpoint administration in the IDE

Set a separate administrative API token in **Connection > Administration**. **Connect admin** checks
permission against the saved integration URL. Apply URL changes before connecting.
The token stays in Electron's main process. Optional remembering uses encrypted
OS storage in the local IDE profile after the connection is verified; if secure
storage fails or a saved credential cannot be restored, the IDE reports the
error instead of silently switching to session-only storage. Without secure
storage it remains temporary.
When the IDE reopens, it restores the credential and verifies it on the first
catalog request before loading the other resources. The password field stays
empty because the IDE uses the restored credential directly. If RestGo rejects
the token, check that it is active and still has administrative permission.
**Disconnect** removes the remembered credential. It never enters `.wrproj`,
API Client operations, Preview, or Build.

In **Endpoints**, **Overview** holds the slug and version. Select an HTTP method
tab and add its handler if needed, then choose **SQL script** or an existing
**API Operation**. Saved methods
show their activation state and a method-specific activation action.

The endpoint list has a database filter combined with its text search. It
initially selects the configured default database when that database appears in
the catalog, and preserves a user's manual selection during the workspace
session. Database filtering uses publication links, including inactive
publications. Choose **All databases** to include endpoints without publications.

Edit the SQL directly in the method tab. Monaco highlights PostgreSQL syntax
using the current IDE theme. Each method keeps its own draft when
you switch tabs. **Discard changes** restores the saved endpoint configuration.
**Save endpoint** sends every configured method to RestGO. SQL is not executed
by this editor. Draft edits are included in the IDE's pending-edit tracking.

The **Publication** tab lists the endpoint's database publications. Use **Add
publication** or **Edit access** to open the database and credential form.
Publishing binds the group to a database, selects JWT/API Token/public access,
and activates required records. All methods share the publication access policy.
These remote operations take effect immediately; local Designer undo covers
project components only.

**Edit access** restores the selected publication's **Database** and **Required
credential**. Selecting another database loads its saved authentication policy
when a publication already exists. The initial publication form prefers the
application's configured default database when that database is active.
**Published APIs** lists routes, database, version, method, authentication, and
availability. Search and database filters stay visible while the catalog scrolls.
Only active routes with active database/endpoint and any required
API Operation can be imported.

Add/open an **API Client** and choose **Import from RestGo**. Import preserves
IDs/existing operations, fills routes, versions, methods, and inputs, and prevents
duplicates. The picker groups methods by endpoint slug and database, keeping
versions and access policies distinct. Selecting an endpoint imports each
available method as its own request; choose a different published **Method** in
a request editor when needed. Each client has one authentication mode; use
separate clients for different modes. Converting a custom client needs explicit
confirmation in the editor. Routes escaping the integration URL are rejected.

The importer can reconnect using **Administrative API token** without closing or
losing request drafts. A rejected credential stops indicating an active connection;
transient network/server failures preserve it. Remembering still requires secure
storage. See [import synchronization](api-client.md#updating-imported-restgo-apis)
for updating existing operations across open/closed pages and reusables.

| API Client connection                        | Credential policy                                          |
| -------------------------------------------- | ---------------------------------------------------------- |
| RestGo JWT Authentication (`restgo-session`) | Current validated session; no API-token fallback.          |
| RestGO API Token (`restgo-api-token`)        | Raw `settings.restGo.apiToken`, including while signed in. |
| RestGO Public (`restgo-public`)              | No Authorization or cookies.                               |

These modes fix the integration base URL, manage Authorization, use browser fetch,
respect CORS, and reject redirects. Response fields are inferred from a real test
request. Response samples, selected files, and temporary credentials are not saved.

Body templates support `<name>` placeholders, for example
`{"customerId": <customerId>}`. **Body** discovers inputs and stores their types;
repeated names share an input and removed placeholders remove it. Test values
remain in memory. At runtime, pass `parameters` to `execute()`; substitution
preserves numbers, booleans, objects, arrays, and null, and JSON-escapes strings.
It does not change authentication mode.

## Development login in API Client

After applying connection settings, open **Sign in for development** in the
separate **Development login** card. Enter an application user's credentials and
click **Sign in**. No administrative connection is needed.

**Remember development login on this device** encrypts JWT, refresh token, and
expiration dates in the OS-backed local IDE profile. Passwords are never stored.
Without secure storage, credentials last until the window closes. Sessions are
keyed by normalized instance URL, including proxy prefix, in
`restgo-development-credentials`, separate from administrative credentials.

With **RestGo JWT Authentication**, leave **Test JWT** empty. Before each test,
the IDE validates `/auth/session`, attempts `/auth/refresh` after 401, and serializes
rotation between windows. Definitive rejection removes saved credentials;
transient failures retain them. An explicit Test JWT overrides the session only
in that editor. Other connection modes retain their own policies.

**Sign out** attempts remote logout and always removes the
local copy. Authentication uses validated main-process IPC without cookies or
redirects; endpoint tests still execute in the browser with CORS. Development
credentials never enter project files, Preview, or Build. Applications have their
own login flow.

## Login and session

With components named `Email` and `Password` and a destination page `Home`:

```ts
const login = await RestGO.login(this.Email.text.trim(), this.Password.text, true);
if (!login.sucess) {
  Message(login.error.message);
  return;
}
Message(`Hello, ${login.data.user.fullName}`);
Navigate('Home');
```

The public result field is spelled **`sucess`**. `RestGoLoginResult` discriminates
success and failure: `data.user` is available on success, `error.message` on failure.
Failed login returns `sucess: false` even if an earlier session is still valid.
The optional third argument, `remember`, defaults to `false`; the server determines
credential lifetime, while Project Settings controls browser persistence.

| Shortcut                            | Result in `data`                          |
| ----------------------------------- | ----------------------------------------- |
| `login(email, password, remember?)` | Authenticated session, user, and tokens.  |
| `logout()`                          | Session revocation result.                |
| `getSession()`                      | Server-validated session or `null`.       |
| `getUser()`                         | Server-validated user or `null`.          |
| `getPrivilegeTag()`                 | Server-validated privilege tag or `null`. |
| `refreshSession()`                  | Rotated session and credentials.          |
| `onAuthStateChange(callback)`       | Directly returns `{ unsubscribe }`.       |

Async methods return `{ data, error }`; `login()` also includes `sucess`. The same
shortcuts exist on clients created with `createClient()`, alongside `auth` methods.
Navigation is explicit application logic; login does not choose a page.

```ts
await RestGO.auth.ready;
const { data: session, error } = await RestGO.getSession();
const { data: user } = await RestGO.getUser();
const subscription = RestGO.onAuthStateChange((event, currentSession) => {
  // Update the UI from the validated session and event.
});
subscription.unsubscribe();
await RestGO.logout();
```

`auth.ready` validates restored credentials, refreshing an expired JWT first when
possible. `getSession()` calls `GET /auth/session`. `expiresAt` schedules refresh;
it does not prove current server validity. Logout, administration, password reset,
and backend restart can revoke a session earlier.

Errors include `message`, `code`, `status`, details, and `retryAfterMs` when
available. Network failures, 429, and 5xx retain credentials. Authoritative JWT
401 attempts refresh; refresh 401 clears the session. Dynamic endpoint JWT 401
revalidates the session because the endpoint may require a different credential.
A network error alone never proves logout. Restored identity comes from server
validation; blocked/disabled persistent storage falls back to memory.

## Authentication events in Interaction

Select a page in **Builder**, open **Interaction → RestGO**, and double-click
**OnLogin**, **OnLogout**, or **OnUnauthenticated**. WebRAD creates a typed handler
and persists its association. Enable the integration to receive notifications.

`OnLogin` supplies `event.detail.user` after login or when showing a page with an
existing authenticated session; the latter sets `restored: true`. Validation or
refresh of that session does not repeat login. `OnLogout` supplies the previous
user after confirmed logout/revocation. Network errors do not emit logout. Hidden,
closed, or disposed pages stop observing; reusable observers last while mounted.
User detail contains identity only, without tokens:

| Field                 | Type             | Meaning              |
| --------------------- | ---------------- | -------------------- |
| `user.id`             | `string`         | User ID.             |
| `user.fullName`       | `string`         | Full name.           |
| `user.email`          | `string`         | Email address.       |
| `user.avatarUrl`      | `string \| null` | Optional avatar URL. |
| `user.active`         | `boolean`        | Active account.      |
| `user.emailConfirmed` | `boolean`        | Confirmed email.     |

### Detecting unauthenticated users

`OnUnauthenticated` fires when a page appears without a confirmed session or the
SDK confirms session termination, even without a preceding OnLogin. It receives
only `sender`. On protected pages, its body can redirect:

```ts
Navigate('Login');
```

Keep the login page accessible without a session. Runtime checks on page display,
every 30 seconds while visible, and on focus/visibility return. One timer per
shared client and shared concurrent validation avoid duplicate requests. Confirmed
logout notifies immediately; server revocation is detected by the next check or
protected operation after any refresh attempt.

Notification occurs once per unauthenticated period per page. New login allows
another notification after termination; hide/show starts a new observation.
Disposal releases subscriptions and the last observer stops monitoring. Disabled
integration, network errors, 429/5xx, and failed initial network validation do not
emit false unauthenticated redirects.

### Keeping user data in page fields

Local variables last for the handler. Declare fields on the page class when other
methods need the values, and populate/clear them in the handlers created by
Interaction. Keep handler names consistent with saved associations:

```ts
import type { WebPage, WebPageLoginEventDetail, WebPageLogoutEventDetail } from '@webrad/runtime';
import { PageMainGenerated } from './PageMain.generated';

export class PageMain extends PageMainGenerated {
  private userId = '';
  private userName = '';
  private userEmail = '';

  public async PageMainLogin(
    sender: WebPage,
    event: CustomEvent<WebPageLoginEventDetail>,
  ): Promise<void> {
    this.userId = event.detail.user.id;
    this.userName = event.detail.user.fullName;
    this.userEmail = event.detail.user.email;
  }

  public async PageMainLogout(
    sender: WebPage,
    event: CustomEvent<WebPageLogoutEventDetail>,
  ): Promise<void> {
    this.userId = '';
    this.userName = '';
    this.userEmail = '';
  }
}
```

This example assumes a page named `PageMain`; use your page's generated base class
and Interaction handler names. Preserve its other methods. Interaction creates
the corresponding runtime type imports. Fields last for that page instance and are recreated on navigation.
The SDK shares the session; the next page receives its current user through
OnLogin. `await RestGO.getUser()` fetches a current server-validated identity
outside these events.

## Reading CurrentUser

```ts
const user = RestGO.CurrentUser;
if (user) {
  Message(user.nome);
  // Also available: user.email, user.id, user.emailconfirmed, user.ativo, user.privilegeTag.
}
```

The existing API retains these property names: `nome`, `email`, and `id` are
read-only strings; `emailconfirmed` and `ativo` are booleans. Each access returns
an immutable snapshot of the last server-confirmed identity. A captured variable
retains that snapshot. Login, validated restore, refresh, and validation update
it; confirmed logout/revocation clears it. Network failures retain identity.

It returns `null` without a session or during initial restoration. Await
`RestGO.auth.ready` to wait for restoration. Reading does not make a request or
prove current server validity; use `getUser()` for that. Independent clients
expose the same property.

## Tag and filter metadata

RestGo instances with metadata support accept optional `tag` and `filter` fields
of up to 30 characters. Keep them unset when targeting older servers.

```ts
const profile = await RestGO.auth.updateUser({ tag: 'customer', filter: '' });
if (profile.error) throw profile.error;
Message(RestGO.CurrentUser?.tag ?? 'No tag');

const files = await RestGO.storage.list({ tag: 'contract', filter: '2026' });
const videos = await RestGO.videos.list({ tag: 'lesson', filter: '2026' });
```

`auth.signUp()` and **WebLogin → Behavior → Registration metadata** can supply
these values. WebLogin also accepts code overrides through `registrationTag`
and `registrationFilter`. Login and registration events,
user responses, and `RestGO.CurrentUser` expose the fields when present. Editing
only these fields preserves sessions and pending account links on updated RestGo
servers.

Files use multipart fields on `storage.upload()` and `storage.update()`. Videos
use JSON on `videos.uploads.create()` and `videos.update()`. Both list methods
combine exact metadata filters with their existing search and pagination. Omit a
field to keep its value on update. JSON profile and video updates also accept
`null` to preserve a value. An empty string clears the field.

## User privileges

RestGo 1.7.3 and later include the case-sensitive `privilegeTag` on the user
returned from login, session validation, refresh, and profile edits. The last
confirmed tag is also available on `RestGO.CurrentUser?.privilegeTag`. Use
`getPrivilegeTag()` for a server-validated read. Its data is `null` without an
authenticated session or when the server omits the tag.

```ts
const privilege = await RestGO.getPrivilegeTag();
if (privilege.error) throw privilege.error;
Message(privilege.data ?? 'No privilege assigned');
```

These methods are available on `RestGO`, on `RestGO.auth`, and on independent
SDK clients. Catalog and delegation requests use the signed-in user's JWT.

| Method                                                   | RestGo endpoint                        | Result                                                                            |
| -------------------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------- |
| `listPrivileges({ signal? })`                            | `GET /auth/privileges`                 | Catalog entries with `tag`, `name`, and `description`.                            |
| `listManageableUsers({ page?, pageSize?, q?, signal? })` | `GET /auth/delegation/users`           | A page of users the caller may manage and `assignablePrivileges` for this caller. |
| `updateUserPrivilege(userId, privilegeTag, { signal? })` | `PUT /auth/delegation/users/{id}/role` | The target user's UUID and assigned tag.                                          |

For example, to load the first page of manageable accounts and assign a tag
selected by the operator:

```ts
const users = await RestGO.listManageableUsers({ page: 1, pageSize: 25 });
if (users.error) throw users.error;
const { data: accounts, assignablePrivileges } = users.data;
const target = accounts[0];
const privilege = assignablePrivileges.find(({ tag }) => tag === 'financeiro');
if (target && privilege) {
  const updated = await RestGO.updateUserPrivilege(target.id, privilege.tag);
  if (updated.error) throw updated.error;
  Message(updated.data.privilegeTag);
}
```

Configure delegation in the RestGo dashboard. The assignment endpoint checks
the signed-in user's permission to manage both the target's existing privilege
and the requested privilege. It returns HTTP 403 for denied changes and 404
when the target is unavailable to the caller. The caller's identity stays bound
to the original request, and the assignment result describes the target user.

## Session refresh

Login/refresh returns `token`, `expiresAt`, `refreshToken`, `refreshExpiresAt`, and
`user`. Credentials persist in one record. Refresh happens before expiration,
before protected calls with expired JWTs, and after authoritative 401. A rejected
protected call may retry once with the new JWT, preserving JSON, multipart, or
binary downloads. Network/5xx failures do not automatically replay writes.

`POST /auth/refresh` sends only `{ refreshToken }`, without password or Authorization.
Each refresh consumes the old token. Concurrent calls share refresh. Clients/tabs
sharing local storage, instance URL, and storage key coordinate through Web Locks
and reread credentials after acquiring the lock.

Shared local-storage refresh requires Web Locks in HTTPS or localhost. Otherwise
`REFRESH_LOCK_UNAVAILABLE` preserves the session without consuming the token; use
session or memory storage. Manually copying tokens to separate stores/processes
requires external coordination. Network/429/5xx refresh failures back off from
1–60 seconds and respect a longer `Retry-After`. Expired, consumed, or revoked
refresh tokens require login. A lost response after rotation can also require
login. Legacy sessions without refresh remain valid until rejected. RestGo keeps
session digests in memory, so backend restart requires login.

`remember` lifetime remains server-controlled. Logout waits for active rotation
and revokes the current session. Independent clients can set
`autoRefreshToken: false` for manual control. `client.dispose()` stops timers/listeners without logout;
runtime disposes the client when replacing the connection.

## Registration, recovery, confirmation, and avatars

| Method                                                                    | Server contract                                                                 |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `auth.signUp({ email, password, fullName?, active? })`                    | Public `POST /auth/users`; returns a user without automatic login.              |
| `auth.setSession({ token, expiresAt, refreshToken?, refreshExpiresAt? })` | Validate through `GET /auth/session`; refresh fields must be supplied together. |
| `auth.resetPasswordForEmail(email, { url? })`                             | `POST /auth/password-reset/request`.                                            |
| `auth.confirmPasswordReset({ token, password })`                          | `POST /auth/password-reset/confirm`.                                            |
| `auth.confirmEmail(token)`                                                | `POST /auth/email-confirmation/confirm`.                                        |
| `auth.uploadAvatar(blob, { name?, signal? })`                             | Multipart `PUT /auth/avatar` with `file`.                                       |
| `auth.deleteAvatar()`                                                     | `DELETE /auth/avatar`.                                                          |

Registration never sends an existing JWT/API token and does not locally require
`API_TOKEN_REQUIRED`. A server disallowing public registration returns its HTTP
error, such as 401. Administrative user management/confirmation resend remain
server administration APIs. Recovery supports an optional HTTP(S) link destination;
otherwise it uses server settings and SMTP. Recovery/confirmation tokens are
single-use. Avatars accept JPEG/PNG/WebP; RestGo produces public 512×512 JPEG images.
OAuth and general self-service profile editing are outside this contract.

## Storage

[File Upload](file-upload.md) offers typed selection, sending, and progress events.
For direct SDK use:

```ts
const uploaded = await RestGO.storage.upload(file, {
  name: 'document.pdf',
  isPublic: false,
});
if (uploaded.error) throw uploaded.error;
const download = await RestGO.storage.download(uploaded.data.id);
if (download.error) throw download.error;
const objectUrl = URL.createObjectURL(download.data);
// Display the object URL, then revoke it when finished.
```

| Method                                                               | Operation                                                           |
| -------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `storage.list({ page?, pageSize?, q?, ownerId?, signal? })`          | List authorized files, preserving the server's pagination envelope. |
| `storage.upload(blob, { name?, isPublic?, ownerId?, signal? })`      | Multipart upload.                                                   |
| `storage.get(id)`                                                    | Retrieve metadata.                                                  |
| `storage.update(id, { file?, name?, isPublic?, ownerId?, signal? })` | Update content/metadata.                                            |
| `storage.remove(id)`                                                 | Delete; 204 returns `data: null`.                                   |
| `storage.download(id, { range?, public?, signal? })`                 | Return a Blob; support Range and public downloads.                  |
| `storage.getPublicUrl(id)`                                           | Build `{ data: { publicUrl }, error: null }` without a request.     |
| `storage.usage()`                                                    | Used, total, and available space.                                   |

Public URLs do not change permissions. Private files require the owner's JWT or
server-authorized administration; dynamic API tokens do not authorize Storage.
`ownerId` does not expand rights. Generic Storage routes cannot modify avatars.
Upload/update progress reports `loaded`, `total`, `percentage`, and `lengthComputable`
for the complete multipart body. See [transport and redirect limits](../packages/restgo-sdk/README.md#storage).

## Dynamic APIs and API Operations

Published routes use `/v{version}/{database}/{endpoint}`. API Operations use the
same routes; endpoint/database names and response fields must match your server:

```ts
interface Customer {
  id: number;
  name: string;
}
const result = await RestGO.api
  .from('customers')
  .endpoint<Customer[]>('list')
  .get({ query: { active: true }, page: 1, pagination: 'simple' });
if (result.error) throw result.error;
const customers = result.data;
const hasMore = result.has_more;

await RestGO.api.endpoint('create').post({ name: 'Anna' }); // Default database.
```

`get`, `post`, `put`, `patch`, `delete`, `head`, `options`, and `request` use published
methods. Results preserve `page`, `total_pages`, `has_more`, and `next_cursor`.
Pagination supports `exact`, `simple`, and `cursor`. Cursor requires a unique,
stable, non-null SQL column; subsequent requests retain endpoint, method, column,
and filters. Supply `cursorColumn` and the previous `next_cursor`. JSON inputs
override query inputs with the same names. Version is set per endpoint/call.

`auth: 'auto'` chooses session then explicitly configured API token. Select
`'session'`, `'apiToken'`, or `'none'` to fix the mode. A token-authenticated endpoint
with JWT disabled still requires its API token; that setting alone does not imply
anonymous public access.

## API Client with the authenticated user

Choose **Connection → RestGo JWT Authentication** in API Client. Integration must
be enabled. Base URL is fixed to the shared connection, including proxy prefix;
relative `/v1/customers/list` stays beneath that prefix.

Before a request, the component obtains the shared validated session and sends
`Authorization: Bearer <JWT>`, refreshing as needed. Logout/no session prevents
the request without API-token fallback. Endpoint 401 becomes an HTTP error without
automatically replaying a possibly mutating operation.

Custom headers cannot replace JWT. Absolute endpoints, base changes, prefix escape,
and redirects are blocked. Method, other headers, query, body, and timeout remain
configurable. GET/HEAD have no body; CONNECT/TRACE/TRACK are browser-forbidden.
`head()`, `options()`, and `request()` remain available. Editor Test JWT and
multipart files are temporary; Preview/exports use the actual application session.
Pass `FormData` as `body` for uploads and let the browser set its boundary.

## Independent usage

```ts
import { createClient } from '@webrad/restgo-sdk';
const client = createClient('https://api.example.com', {
  apiVersion: 1,
  defaultDatabase: 'customers',
  persistSession: true,
  sessionStorage: 'local',
  storageKey: 'customer-portal-restgo',
});
await client.auth.signInWithPassword({ email, password });
```

This is a source workspace, not an automatically published npm package. WebRAD's
compiler resolves and bundles it directly. A custom `fetch` can be injected.
The [package README](../packages/restgo-sdk/README.md) covers standalone setup.

Requests use headers without administrative cookies. Fetch uses
`credentials: 'omit'`; measured cross-origin uploads use XHR with `withCredentials: false`.
RestGo CORS accepts valid HTTP(S) origins, handles OPTIONS before authentication,
and exposes Retry-After. Null, file, and custom-scheme origins are rejected.
Preview and packaged IDE use separate local HTTP origins on `127.0.0.1`, with a
port selected per run. Restricted APIs must allow the received origin, and proxies
must preserve CORS headers. Serve generated applications over HTTP/HTTPS. OAuth,
MFA, Realtime, and arbitrary table access require additional backend contracts.
