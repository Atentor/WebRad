# RestGo GraphQL in WebRAD

## Configure an endpoint

1. Enable the project's RestGO integration in **RestGO > Connection**. Connect the IDE to the same RestGo instance for administrative schema discovery.
2. Open **RestGO > GraphQL** and choose an already published database. Manage GraphQL activation, table and column permissions, and user access in RestGo. [RestGo GraphQL documentation](https://restgo.atentor.com/docs/graphql)
3. Click **New**. In **Overview**, select a table and give the endpoint a name such as **Customers**. The table name is suggested automatically. Enable **Query** and **Insert**, for example, to read and add records through the same endpoint. Actions unavailable in the published schema are disabled. After changing a table or its columns in RestGo, click **Refresh** to reload the available fields.
4. Open an enabled action’s tab to configure its fields and parameters. WebRAD generates the names used by code, such as `Customers_query` and `Customers_insert`. For **Insert** and **Update**, choose the fields to write. For **Update** and **Delete**, add a condition that identifies the record.
5. Click **Save endpoint**, then save the WebRAD project. Reopen the endpoint to rename it or change its actions. Clear bindings to an action before removing it. Clear the endpoint selection from its clients before removing the endpoint.

For each action, choose **Return fields** from the hierarchical field tree.
Selected rows are highlighted and display their GraphQL type on the right.
Expand individual relationships to browse
their fields; expanding one branch does not expand its siblings. The
**Show collections (1:N)** option is off for new actions. Turn it on to browse
collection relationships, including nested collections. Existing selections in
collections remain saved and are shown when collections are enabled. Search
filters field and relationship names without changing the saved selection.
**Expand All** opens only relationships already materialized in the tree.
Older dotted field selections remain compatible with the generated query.

Under **Conditions**, use **Add condition** for each filter. When the published schema supports both AND and OR, use **Add condition group** to combine filters under a different match rule. A vertical guide marks the conditions that belong to each subgroup.

For **Update**, set the record conditions before choosing the fields to write.
For **Query**, **Sort order** describes the direction and placement of nulls.
**Pagination** shows the published page-size limit. These controls sit beside
the return fields when the editor has enough space.

In **Field labels**, search for a source field such as `nome` and enter a label
such as **Full name**. The endpoint shares these labels across its actions. The Data
Grid uses them for writable fields in its add and edit dialogs. A blank label
uses the original field name. A field label set in the grid's **Labels** tab
takes precedence for that grid. All fields currently available in the published
table are listed, including fields not yet selected for an operation.

The project assigns one endpoint to each database and table pair. Its actions share an optional display name in the manifest. Older definitions use the table name until saved with an endpoint name. Each action retains its ID, generated operation name, document, and response schema. Renaming the endpoint preserves existing code and bindings. Preview and Build use the saved action contracts. The browser sends requests to `POST /gql/{slug}` with the signed-in application's user session. The IDE's administrative connection stays in the Electron main process.

## Set up a GraphQL Client

1. Add a **GraphQL Client** to the page or reusable element.
2. Double-click the client in the Nonvisual Components tab. Select the endpoints the
   page or reusable element needs, such as **Customers** and **CustomerTiers**.
   Search by name, database, table, or action. **Active** shows attached
   endpoints and **Inactive** shows the rest. The list shows up to 50 endpoints
   per page and keeps your selections when you search or change pages.
3. Click **Save GraphQL Client**. The client exposes every enabled action from
   its attached endpoints, including actions added later.

The dialog shows which Data Grid or ComboBox components use each endpoint.
You can attach more endpoints or detach unused ones independently. Change a
component's binding before detaching the endpoint it uses.

Clients saved with one endpoint open with that endpoint selected. Clients saved
with individual action selections keep those actions until you change their
endpoint selections. The client uses the project's RestGO connection and the
application user's session.

## Bind a Data Grid

Open **Configure Data Grid**. Select **GraphQL Client** under **Data source**
and choose the client and the endpoint that supplies the grid's Query. WebRAD
selects it automatically when the client provides one Query. Under **Endpoint
actions**, **Insert**, **Update**, and **Delete** show the available actions from
the Query's endpoint. **Enable record editing** selects compatible actions when
setting up editing. Clear any action you do not want to offer in that grid.
Insert and Update require fields to write. Update and Delete also need an equality
condition on a key field returned by Query. The grid stores stable action IDs
for the bindings it uses.

For REST endpoints, choose **API Client** in **Data source**, then select
the client, operation, and response list.

In **Columns**, select **Date/Time** under **Cell type** to format the bound
field. Enter a mask beside **Footer**, such as `dd/MM/yyyy` for a date or
`dd/MM/yyyy HH:mm:ss` for a timestamp with seconds. A blank mask uses
`dd/MM/yyyy HH:mm`.

Open **Columns**, select a column in the list, and choose its **Field** in
the details pane. Use **Add column** to create another column. To change
row height, spacing, or grid lines, open **Appearance**. Use **Labels** to
customize the GraphQL pagination, record actions, editor and status text.
Click **Save Data Grid** to apply the changes from the configuration dialog.

To use a GraphQL query in a **ComboBox**, select the GraphQL Client under
**Data source**, choose its query, and map the display and key fields.

The grid uses RestGo cursors for previous and next navigation and resets its
cursor when parameters or page size change. Use `setVariables` to reload a
bound grid with values from page controls.

When page code publishes a query using `after`, the grid retains the page
number and previous cursors if they are already in its history for the same
query parameters and page size. For a new cursor it shows a configurable
summary and **Previous** returns to the first page once the cursor origin is
reached.

```ts
GraphQLClient1.setVariables(GraphQLClient1.operation.ListCustomers, { name: SearchEdit.value });
```

## Execute an operation in code

With **Customers** and **CustomerTiers** attached to the same client, call
either endpoint through the client's typed operations.

```ts
const customers = await GraphQLClient1.operation.Customers_query.execute();
const tiers = await GraphQLClient1.operation.CustomerTiers_query.execute();
```

To prepare a parameter before executing, assign it on the operation. Assignments
are local to that operation on that client. The request starts when
`execute` is called. Assign `undefined` to clear a prepared value.

```ts
const customers = GraphQLClient1.operation.ListCustomers;

customers.parameter.name = SearchEdit.value;
const { rows } = await customers.execute();
```

When a Data Grid is bound to that client and query, `execute()` updates its
rows and pagination with the result. The grid uses the executed query's
filters on subsequent pages. Pass `publish: false` for a query whose result
should only be returned to the caller.

Turn off **Auto load** under **Data Grid** in the Inspector when you
need to prepare parameters before the first request. With this option off,
binding the query, signing in, or changing the client's configured parameters
does not start a grid query. Use the `parameter` and `execute()` pattern above
to update the grid, or pass the variables directly to the grid:

```ts
await this.DataGrid1.Refresh({ name: SearchEdit.value });
```

The option is enabled by default, including for existing grids.

Monaco completes each operation's parameters and result fields. Parameters
passed to `operation.execute` override prepared values for that execution.
Pass execution options such as pagination in the second argument.

```ts
const page = await GraphQLClient1.operation.ListCustomers.execute({
  name: SearchEdit.value,
});

const result = await GraphQLClient1.operation.RenameCustomer.execute({
  id: 42,
  name: 'Ana',
});
```

```ts
const page = await GraphQLClient1.operation.ListCustomers.execute(
  { name: SearchEdit.value },
  { first: 10 },
);
```

The GraphQL Client exposes `OnRequest`, `OnSuccess`, `OnError`, and
`OnComplete` in the Inspector.

## Edit records from Data Grid

Configure the grid against a query and enable **CRUD** in the Inspector. Choose
the saved insert, update, and delete operations to expose. The mutations must
target the query's database and table. Use equality conditions on a unique key
for updates and deletes. Join composite key conditions with AND and include all
key fields in the query. A row needs a non-null value for every identity field
used by the mutation to expose its Edit or Delete button.

The Actions column fits its heading and the visible row buttons. The editor
uses the active project palette and chooses controls from the mutation schema.
Text uses a text field, dates and times use native pickers, and Boolean inputs
use a toggle. Optional Boolean fields can also be cleared to `null`. Enums use
a list of choices, numbers use numeric fields, and JSON and lists use a
multiline editor.

The grid stages editor changes and deletes locally. Staged changes appear in
`pendingChanges` and can be discarded with
`CancelChanges()`. A checkbox or toggle bound to a Boolean mutation input can
also stage that field directly, using the same `OnChangesChanged` and
`SaveChanges` flow as applying the editor. In **Labels > Record actions**,
enable **Show a Save button when there are drafts** to let users send the
pending changes from the grid. **Apply** stages the editor values locally. The
grid marks the edited row as a draft and shows the unsaved status. During a
save, the grid shows progress and disables actions that would change the draft.
An update-only save reloads the current cursor page. Pending edits are applied
to the changed fields of the latest returned row.
To save from a separate button, call `await DataGrid1.SaveChanges()` in its
click handler. To save immediately after an edit, call the same method from
**OnChangesChanged**.

Enable **Auto save** under **Record editing** or next to **Enable CRUD** in the
Inspector to call `SaveChanges()` as soon as an editor change, direct Boolean
edit, insert, or delete is staged. It is off by default and is available only
when record editing is enabled. Auto save hides the grid's manual Save and
Discard buttons, per-row Undo actions, and the Labels option for showing Save.
`OnChangesChanged`, `OnSaveChanges`, and `OnSaveError` still fire. Failed
changes remain pending and are reported by `OnSaveError`; uncertain outcomes
must be checked on the server before retrying. Page code may still call
`SaveChanges()` when recovery is appropriate. Turning Auto save on also saves
any existing pending changes.

In **Labels > Language**, choose **Português**, **English**, or **Español** for
the grid's GraphQL controls, or choose **Custom** to edit their captions.
Switching languages preserves custom captions. An empty custom caption uses the
English default. Use `{page}` for the current page, `{size}` for the page size,
`{total}` for the record count, and `{field}` in editor validation messages.
Set mutation field names separately in **Mutation fields**.

A `BigFloat` field accepts a decimal comma or point in the Add and Edit dialogs.
Enter the value without grouping separators. The editor sends `29,90` as the
decimal string `29.90` and preserves its precision.

The grid stores this selection in the optional `labelLanguage` field of its
version 2 configuration (`pt`, `en`, `es`, or `custom`). Earlier configurations
use Custom when they contain caption overrides and English otherwise.

```ts
public async SaveGridEdit(sender: WebDataGrid): Promise<void> {
  if (sender.pendingChanges.length > 0) await sender.SaveChanges();
}
```

Handle **OnSaveChanges** to confirm writes and **OnSaveError** to present failures. Individual writes are sent in order. Confirmed writes are removed from the queue even if a later one fails. A write with an uncertain outcome stays marked in the grid. Check the server state before making that change again.

### Choose values with a ComboBox

In **RestGO > GraphQL**, open the endpoint's **Insert** or **Update** action.
Under **Fields to write**, turn on **ComboBox** for a compatible field and
choose its source. Each mutation action has its own field configuration.

- **Fixed list** pairs a visible **Label** with the **Value** sent to GraphQL.
  For example, use `Active member` as the label and `member` as the value.
- **GraphQL endpoint** uses a saved Query from the same endpoint or another
  endpoint. For a `categoryId` input, select `/name` as the **Display field**
  and `/id` as the **Key field**. Required Query parameters need saved
  defaults. The editor runs the Query independently of the grid's filters
  and current page.

Save the endpoint and the project. The Data Grid's Add or Edit dialog shows
the configured control and sends its key using the input's GraphQL type.
Optional fields have a **No value** choice. The published application loads
options using its current user session. If the query has another cursor page,
use **Load more options** to extend the list. The current value remains
selected while options load, including when its key is on a later page.
