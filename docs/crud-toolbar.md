# CRUD Toolbar

Add **CRUD Toolbar** from the palette. It can sit on a page, inside a Group
or Panel, or inside a reusable element. **Placement → in-flow** uses the
parent's layout and Responsive size and position settings. In **Toolbar**,
set **Orientation** to **horizontal** or **vertical**. Vertical arranges the
buttons in one column. Changing orientation switches the default width and
height together and preserves custom sizes. **Floating** fixes a horizontal
bar across the top of the viewport and a vertical bar at the top left.
Select a style in the Inspector.
Under **Buttons**, choose a button to set its visibility, Lucide icon and keyboard
shortcut. **Wrap buttons** allows horizontal toolbars to use multiple rows
at narrow widths.

Aurora's **Data** page shows a toolbar inside a group, browsing the projects
loaded from the bundled JSON by `DemoData.LoadProjects`.

## Configure the data source

Choose **Data source** in **Visual**. **Event handlers** links directly to
`BeforeAction`, `AfterAction` and `OnError` in **Interaction**. **Auto load**
and **Page size** are also available for handlers that provide paged results.
**HTTP** and **GraphQL** show the corresponding client and a **Request**
selector for Query, Insert, Update and Delete. Searching temporarily shows
matching fields across all requests. Switching sources preserves hidden settings
and keeps each source's operations and parameter mappings separate. Undo
restores the previous data source together with its request settings.

| Source                | Configuration                                                                                                                                                                                                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API Client            | Choose **http**, select the client, and pick a saved operation under each request. The toolbar uses its method, authentication, headers and saved input contract.                                                                                                                                       |
| Published RestGo HTTP | Choose **http** and browse **RestGo endpoint** under a request. The Inspector imports the published operation and its inputs using the project's existing RestGo connection.                                                                                                                            |
| Direct HTTP           | Choose **http**, then enter **Endpoint URL** and **HTTP method** for each request. A selected API Client supplies connection settings. With a RestGo API Client, a matching saved relative path and method supplies the operation contract as well.                                                     |
| GraphQL Client        | Choose **graphql**, select the GraphQL Client and pick a Query. Select Insert, Update and Delete operations, or leave them automatic when the Query's endpoint has a single matching operation of each kind. Updates and deletes require an identity filter whose key is present on the current record. |
| Project events        | Choose **event**. Use `setRecords` for an in-memory list, or supply a page or a write result with `event.detail.replaceWith` in a before event.                                                                                                                                                         |

For HTTP, a saved operation takes precedence over an imported RestGo
endpoint. An imported endpoint takes precedence over a direct URL. Clear the
higher-priority selection when switching a request to a different source.
Query is used for navigation. Insert and Update requests run when the user
chooses **Save record**. Delete runs directly after its before events.

For route placeholders such as `/customers/{id}`, the toolbar uses the
current record's matching field. **Key field** can supply `id` when the
record uses a different key. Route and query mappings use the original record
in edit and delete. The request's body uses the draft. Under **Parameter
mappings**, map each parameter name to a field path. Use dotted paths or JSON
Pointers.

```json
{
  "route": { "id": "/customerId" },
  "query": { "tenant": "/account/id" },
  "body": { "displayName": "/name" }
}
```

For GraphQL, operation parameters follow the operation's filter and input
field paths. A `body` mapping can override a parameter's field path. RestGo
continues to apply its mutation rules, including auditing.

## Configure navigation

**Memory** keeps fetched pages and reuses them while browsing. **Server**
fetches the destination page for each move, including moves within a page.
Enable **Auto load** to fetch the first page on mount. Code can also call
`Refresh()`. A confirmed save or delete reloads the first page when a
Query is configured.

GraphQL uses cursor pagination. HTTP supports `auto`, `none`, `page`,
`offset` and `cursor`. HTTP **auto** reads conventional paging parameter
names from the selected operation. Set an explicit mode and mapping for an
endpoint with a different contract.

```json
{
  "recordsPath": "/data/customers",
  "pageParameter": "page",
  "sizeParameter": "per_page",
  "pageBase": 1,
  "totalPath": "/meta/count",
  "totalPagesPath": "/meta/pages",
  "hasNextPath": "/meta/has_more",
  "nextCursorPath": "/meta/next",
  "prevCursorPath": "/meta/previous",
  "lastCursorPath": "/meta/last",
  "cursorParameter": "cursor",
  "totalHeader": "X-Total-Count",
  "linkHeader": "Link",
  "shortPage": true
}
```

The toolbar checks an explicit continuation flag, cursor or HTTP link before
inferring the end from counts or page length. A full first page can still
have more records. **Last record** can jump when the endpoint supplies the
last page or a last cursor, or when the toolbar already knows the final page.
Cross-origin HTTP APIs must expose paging headers for browser code to read
them. `recordCount`, `recordIndex` and `pageIndex` can be `null` when
the endpoint has yet to establish the position or total.

## Use the events in a form

Create the handlers in the Inspector's **Interaction** tab. The event order
is `BeforeAction`, action-specific before event, action or request,
action-specific after event, then `AfterAction`. The scroll-specific events
cover First, Prior, Next and Last. `OnError` receives the failure through
`event.detail.error`. Save uses `CrudAction.Post` in the general events.

```ts
import { CrudAction, type CrudToolbarEventArgs, type WebCrudToolbar } from '@webrad/runtime';

// Methods on the page or reusable element class.
public async CustomersBeforeAction(
  sender: WebCrudToolbar,
  event: CustomEvent<CrudToolbarEventArgs>,
): Promise<void> {
  const args = event.detail;

  if (args.action === CrudAction.Delete) {
    args.cancel = !(await Confirm('Delete this customer?'));
  }

  if (args.action === CrudAction.Post) {
    const name = this.CustomerName.value.trim();
    if (!name) {
      args.cancel = true;
      Message('Enter a name.');
      return;
    }
    args.payload = { ...sender.draft, name };
  }
}

public CustomersAfterAction(
  sender: WebCrudToolbar,
  event: CustomEvent<CrudToolbarEventArgs>,
): void {
  const args = event.detail;
  this.CustomerName.value = args.state === 'insert'
    ? ''
    : String(args.currentRecord?.name ?? '');
  this.CustomerName.enabled = args.state !== 'browse';
  this.CustomerRepeater.rows = sender.records;
}
```

A project-defined query replacement returns `{ rows, hasNext, nextCursor }`.
Read `args.pageRequest` for the page index, size and cursor. Write replacements
can return a page to display when the toolbar has no configured query.

```ts
public CustomersBeforeScroll(
  _sender: WebCrudToolbar,
  event: CustomEvent<CrudToolbarEventArgs>,
): void {
  event.detail.replaceWith(async ({ pageRequest }) => {
    const result = await this.CustomerApi.GetCustomers.execute({
      query: { page: pageRequest.pageIndex + 1, limit: pageRequest.pageSize },
    });
    return { rows: result.customers, hasNext: result.hasMore };
  });
}
```

The runtime exports `WebCrudToolbar`, `CrudAction` and the event and
pagination types. Use `First()`, `Prior()`, `Next()`, `Last()`,
`Insert()`, `Edit()`, `Delete()`, `Post(values?)`, `Cancel()` and
`Refresh()` in page or reusable code. Read the draft and current record
from the component, and use `setDraft(values)` while inserting or editing.
