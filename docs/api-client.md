# API Client in code

An API Client configured in the Designer is a concrete instance in page or
reusable component code. Monaco completes requests, parameters, and response
fields from the saved model. `ApiClient1` and `this.ApiClient1` address the same
instance; local variables with the same name retain normal TypeScript scope.

For GraphQL queries and mutations, use the separate
[GraphQL Client](restgo-graphql.md).

## Diagnosing request failures

When a browser fetch fails, the tester and runtime report the original error,
HTTP method, request origin, target origin and credentials mode, followed by
possible causes and steps to investigate. These details do not establish that
CORS caused the failure: inspect the browser Console and Network tabs for the
actual cause. The context added by WebRAD excludes URL paths, query parameters,
headers and request bodies; the original error is preserved as `cause` and may
contain information supplied by the browser or a custom fetch implementation.
The server may already have processed a request even if the browser cannot read
its response. Cancellation, timeouts and received HTTP errors remain distinct.

## Authorization for custom APIs

Open the API Client and select **Authorization**. **Apply to → Client defaults**
sets a shared policy; **This request → Inherit from client** uses that policy.
Each operation can instead select its own **No auth**, **Basic Auth** (username
and password), **Bearer Token** (token without the `Bearer` prefix), or **API Key**
(name/value sent in a header or query parameter). **Client defaults → Use manual
headers** retains existing header-based configurations.

**Send** uses the same browser authorization builder as Preview and generated
applications. Basic Auth encodes UTF-8 `username:password` as Base64; usernames
cannot contain a colon, while passwords can. Structured authorization takes
precedence over manual `Authorization` headers. **No auth** removes that header
and bypasses the inherited policy. API key query values replace the matching
query parameter. Cookie policy remains a separate **Options → Credentials** setting.

Authorization definitions are optional `authorization` properties on the client
configuration and operations in schema version 1. Omitted/null operation values
inherit; omitted/null client values preserve manual headers. Existing project
files do not need migration. Save/Cancel, Designer history, project reopening,
page/reusable generation and typed Monaco access follow the existing configuration
flow. RestGo modes continue to manage their own authorization; switching or
converting to RestGo clears custom authorization.

Saved credentials are stored in the project and included in generated browser
apps. Use values suitable for client-side access, or assign credentials obtained
at runtime instead of saving them. For example, in page or reusable code:

```ts
ApiClient1.Connection.Authorization = {
  type: 'basic',
  username: 'application-user',
  password: suppliedPassword,
};
ApiClient1.PutKey.Authorization = null; // Inherit the client policy.
await ApiClient1.PutKey.execute();

ApiClient1.PutKey.Authorization = { type: 'bearer', token: accessToken };
await ApiClient1.PutKey.execute();
await ApiClient1.PutKey.execute({ authorization: { type: 'none' } });
```

These assignments modify only the running instance. `this.ApiClient1` is also
supported. `ApiClient1.Authorization` addresses the active request, while
`Connection.Authorization` applies to direct `request`, `get`, `post`, and other
HTTP helpers too. Per-call authorization overrides the operation and client policy.

## Refreshing response fields

Every successful **Send** refreshes **Response fields** from the latest JSON
sample, removing old fields and nested branches absent from that response.
Matching paths/kinds retain their IDs and edited field types. Empty lists have no
inferred child fields. Successful empty/non-JSON responses clear the field list.
Failed requests and HTTP error envelopes leave the existing successful contract
intact. Save applies the refreshed, selected contract and updates generated
types. Cancel asks before discarding changes. Update any bindings to removed fields.

## Importing RestGo endpoints

**Import from RestGo** shows one item per endpoint slug and database, with its
available methods displayed together. Versions and authentication policies stay
separate. Search matches the endpoint, database, version or any of its methods.
Selecting an item imports each available method as its own request.
Reimporting keeps existing requests and adds methods that are not yet imported.

Choose **Method** inside a request editor to change that request to another
published method. The request keeps its ID and name, updates its RestGo source
link and query/JSON inputs, and preserves shared primitive input values. The
previous method's response contract is cleared; use **Send** to infer the new
response. Custom bodies that cannot be reconciled require manual adjustment.

The IDE reloads available methods when reopening an imported client. If catalog
access is unavailable, the saved request remains usable; **Import from RestGo**
can reconnect administrative access or refresh the catalog. Method selection
does not execute SQL or send the request, and catalog SQL is never saved into
the API Client configuration.

## Updating imported RestGo APIs

Saving an endpoint or refreshing the RestGo catalog synchronizes existing imported
clients across all project pages and reusables, including closed documents.
Reimporting updates an operation without duplicating it. Routes, methods,
versions, and query/JSON parameters are reconciled; public names, IDs, retained
parameter values, headers, timeouts, and response contracts are preserved. Save
the project to persist changes. Each document's Designer history supports undo.

Imported operations store `restGoSource: { apiId, parameterNames }`: an optional
link to the publication/method and its last input list. This Project Model metadata
is removed from runtime options by the Component Registry and contains no SQL or
credentials. Older imports can be recognized by their stable importer IDs and
previous query definitions. Old JSON fields with unproven ownership survive the
first synchronization.

Manual requests, unselected new methods, and missing/inactive catalog operations
are not added or deleted automatically. **Send test request** remains the source
of response-field inference. Clients requiring mixed authentication modes or
unsafe custom-body reconciliation are reported for manual adjustment. Catalog
failures retain saved configuration; results for another project or URL are ignored.

## Development login for JWT endpoint testing

In **RestGo integration → Connection → Development login**, authenticate an
application user through **Sign in for development**, then **Sign in**.
**Remember development login on this device** stores an encrypted
session, never the password. Without secure storage, the session lasts only while
the IDE window remains open.

Select **RestGo JWT Authentication** in the API Client editor and leave **Test JWT**
empty to validate/refresh and use this session for tests. An explicit temporary JWT
takes precedence. **Sign out** removes the local login. Neither
this session nor administrative credentials are exported to projects, Preview, or
Build. See [development login](restgo-sdk.md#development-login-in-api-client).

## Connecting a Combo Box

For fixed choices, **Edit Items…** and **Edit Values…** accept one label and one key
per line, in matching order. Empty Values use item text as the key. **Save** applies
both lists as one change. **Cancel** and Escape ask before discarding edits. **Value** remains
the selected key.

Double-click a Combo Box or use **Data source → Configure Combo Box**. For REST, select
the client, operation, response list, **Display field**, and **Key field** from the
saved response schema. **Static items** removes the binding and restores `Items`.
The REST binding follows operation results. Execute the request explicitly,
for example in `OnCreate`:

```ts
await ApiClient1.ListCustomers.execute();
const customerKey: string = ComboBox1.value;
```

With `/name` as display field and `/id` as key, a choice can show `Anna` and return
`"42"`. Numeric and boolean keys become strings. `OnChange` remains available,
selection survives reordering by key, and `value` may be set before data loads.
Scalar lists use **Item value** for both fields.

## Setting parameters and executing a named request

Configure a request named `PutKey` with integer `instanceId` and string `key`:

```json
{
  "instanceId": <instanceId>,
  "key": <key>
}
```

This is an editor body template; placeholders are replaced before sending JSON.
In a button handler:

```ts
ApiClient1.PutKey.parameter.instanceId = 42;
ApiClient1.PutKey.parameter.key = 'value';
const result = await ApiClient1.PutKey.execute();
const lastResult = ApiClient1.PutKey.Response.Value;
```

The request name selects its object directly, without assigning `Operation`.
Reading a parameter only returns its value; execution requires `execute()`.
`parameter` combines body and query inputs. Required placeholders and input types
are checked at runtime. Named JSON/form fields on imported endpoints are supported.
Values belong to each request and instance and do not modify project files.

## Accessing request objects

```ts
const request = ApiClient1.PutKey;
request.parameter.instanceId = 42;
request.parameter.key = 'value';
request.Options.Timeout = 10000;
request.Headers['X-Source'] = 'application';
const result = await request.execute();
const status = request.Response.Status;
```

Each request has independent parameters, options, and response state. Completion
and diagnostics use configured names and types. `ApiClient1.Requests.PutKey`
provides catalog access. Query inputs accept scalars and repeated-field arrays;
assignment enables the field, while `undefined` or `null` omits it. Headers require
strings. The API uses lowercase `parameter` and `execute()`, without aliases.

Names colliding with members such as `execute`, `get`, `constructor`, or `then`
are accessible through `Requests.Name` or `RequestByName(name)`. Runtime renaming
updates direct access while preserving the object and values by stable ID. Manually
created `new WebApiClient<Outputs, Inputs>(configuration).withRequests()` clients
receive the same typed view automatically provided to pages and reusables.
`RequestByName(name)` also accepts names known only at runtime. Runtime contract
changes do not rewrite the Designer model or authored TypeScript.

## Public properties

| Access                                              | Behavior                                                            |
| --------------------------------------------------- | ------------------------------------------------------------------- |
| `Operation`                                         | Selects the active request; initially the first configured request. |
| `Request` / `Requests.Name`                         | Active or named request object.                                     |
| `Connection.Mode`                                   | `custom`, `restgo-session`, `restgo-api-token`, or `restgo-public`. |
| `Connection.BaseURL`                                | Custom base URL; RestGo retains the integration URL.                |
| `Connection.Timeout`                                | Default timeout in milliseconds.                                    |
| `Connection.Headers.Name`                           | Shared default header.                                              |
| `Connection.DefaultHeaders`                         | Read or replace default header definitions.                         |
| `Connection.Authorization`                          | Read/replace shared authorization; null preserves manual headers.   |
| `Authorization` / `Requests.Name.Authorization`     | Read/replace operation authorization; null inherits the client.     |
| `Method`, `Endpoint`, `ApiVersion`                  | Read/write active request settings; also on named requests.         |
| `Body.Kind` / `Body.Value`                          | Body type and content/template.                                     |
| `Body.Parameters`                                   | Body parameter definitions.                                         |
| `parameter.Name`                                    | Read/write an input value.                                          |
| `ParamByName(name).Value` / `.Type`                 | Dynamic parameter value/type access.                                |
| `Query.Name`                                        | Read, add, or update a query field.                                 |
| `Headers.Name`                                      | Read, add, or update a request header.                              |
| `Options.Credentials`                               | Cookie policy for custom APIs; RestGo omits cookies.                |
| `Options.Timeout`                                   | Request timeout; `null` inherits the client default.                |
| `Options.ResponseType`                              | `auto`, `json`, `text`, `blob`, or `arrayBuffer`.                   |
| `Response.Value`, `.Status`, `.Error`, `.UpdatedAt` | Read-only result/state.                                             |
| `Response.Schema`                                   | Read or replace the response contract.                              |
| `Request.Definition`                                | Read or replace a validated definition, preserving its ID.          |
| `Configuration` / `apiClientConfig`                 | Immutable snapshot or validated replacement.                        |
| `operations`                                        | Read or replace request definitions.                                |
| `ClearParameters()`                                 | Clear active request values and disable query fields.               |

Code changes affect the running instance. The Designer owns persisted configuration.
Definition snapshots are immutable; use setters or replace a definition/configuration.
Component and request IDs remain stable.

## Client execution and RestGo

```ts
ApiClient1.Operation = 'PutKey';
ApiClient1.parameter.instanceId = 42;
ApiClient1.parameter.key = 'value';
await ApiClient1.execute();

await ApiClient1.execute('PutKey', {
  parameters: { instanceId: 42, key: 'value' },
});
await ApiClient1.execute('PutKey', {
  body: { instanceId: 42, key: 'complete body' },
});
```

Per-call values override stored parameter values; an explicit `body` replaces the
template. `request`, `get`, `post`, `put`, `patch`, `delete`, `head`, `options`,
`getOutputById`, `getList`, `getOperationState`, `subscribe`, and registered events
remain available.

RestGo endpoints must remain under the configured integration prefix. The SDK
provides the current JWT or application token for the selected mode; public
requests omit authorization and cookies. Header objects reject manual
`Authorization` overrides in RestGo modes. IDE administrative credentials never
enter these objects.

## Data Grid auto load and field mapping

Open **Configure Data Grid → Data source**. Choose an existing API Client or
select **Create API Client** to enter the base URL, method and path. Saving the
client returns to the grid with that client selected. **Configure API Client**
edits the selected client. **Save Data Grid** commits those client changes,
response contracts and the grid together. Discarding the draft leaves the
document unchanged.

For GraphQL, save a Query in **RestGO → GraphQL**. The RestGO sidebar has a
return action for the open grid. Create or configure a GraphQL Client, attach
the endpoint, and select the Query. RestGO settings and saved queries have
their own save actions.

Choose a REST operation and review its method and destination. You can then
select one of three actions.

- **Use saved fields** builds the grid from the existing response contract offline.
- **Import JSON** accepts a pasted sample such as `{"items":[{"id":1,"name":"Ada"}]}`.
  It infers the response list and fields locally. Only the contract is saved.
- **Fetch fields from endpoint** makes a real request. Methods other than GET,
  HEAD and OPTIONS require an explicit one-time confirmation. If the request
  needs parameter values, use the API Client tester or import a sample.

The grid creates columns for the selected list. Review the result in **Columns**.
Date and date-time fields become Date/Time columns and numeric fields align
right. **Add all fields** replaces untouched placeholders and appends missing
fields while keeping existing compatible columns.

The Inspector's **Auto load** setting allows the grid to run an idle GET, HEAD
or OPTIONS request when the page opens. For POST and other methods, the
**Data source** tab also requires separate approval for this operation, even
in Preview. Approving a single discovery request leaves Auto load blocked.
Changing the method or target requires matching approval again. Only enable
automatic requests that are safe to repeat. Calls to `DataGrid1.Refresh()` or
the client's `execute` run independently of this setting.

Failed requests show a load error and an HTTP status when available. A
successful response with no rows uses the configured empty-state message.
