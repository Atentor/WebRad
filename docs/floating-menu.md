# Floating Menu

Add **Floating Menu** from the Navigation palette and select it in the tray.
Use **Configure Floating Menu** to edit items, submenus, icons, links, search,
brand and appearance. The Floating Menu has no account profile or account
settings. Items can use the same optional RestGO privilege rules as Menu.
When you have edits, Escape, Cancel and the close button ask you to choose
**Keep editing** or **Discard changes**. Switching tabs alone needs no confirmation.

Use `findItem(id)` to change an item while the application is running. For
example, assigning `item.visible = false` removes its row and collapses its
submenu, including when the Floating Menu is open. Assign `true` to restore
the row. See [runtime item and appearance properties](menu.md).

## Choose an anchor

In the Inspector, type a visual component's name in **Anchor component**.
Select a suggestion or press Enter when the text matches a single component
in the current document. Examples include a Button, an Icon, a Data Grid or a
control inside the row template of a Repeating Group.

- For a Data Grid, choose a specific column or **Any data cell**. A Button
  column with a caption such as **Actions** gives each row its own trigger.
  Editing a Checkbox or Toggle opens its menu at the updated cell.
- For a Repeating Group, choose the template Button once. Its rendered
  instances each open the menu with their own row. Selecting the Repeating
  Group itself makes each rendered row an anchor. Refreshing the list
  dismisses an open menu when its original row is replaced.
- Clear **Anchor component** to open the menu from an Interaction. In a regular
  Button's `OnClick`, call `this.FloatingMenu1.open(sender)`. In a Data Grid's
  `OnCellClick`, call `this.FloatingMenu1.open(event.detail.anchor)`. In a
  repeated Button's `OnClick`, pass `event` to open from the clicked instance.

Visual anchors such as Label and Image can be reached with Tab and activated
with Enter or Space. The menu opens below the anchor and can flip above it
near a viewport edge. It closes when scrolling hides the anchor.
Its Inspector width and maximum height apply to the opened menu. Escape,
clicking outside, or selecting an action with **Close navigation after
selection** enabled closes it.

Each opening starts with an empty search field, the list scrolled to the top
and the configured submenus expanded. With **Initially selected item** set to
**None**, no action is highlighted. For example, choosing **Edit** on one row
leaves **Edit** unmarked the next time you open the menu on that row or another.
An explicit `selectedItemId` assignment sets the opening selection. Assign
`''` to clear it. Clicks still update the current `selectedItemId` and raise
the usual events. The `configuration` snapshot keeps the opening selection
when you reuse it for another anchor.

Set **Offset X** and **Offset Y** under **Size & position** to move the menu
from its normal anchor position. Positive values move it right or down.
Negative values move it left or up. Both default to zero CSS pixels, and the
menu stays within the viewport.

## Read the row in OnItemClick

Creating `OnItemClick` adds two commented shortcuts. Uncomment
`dataGridRow` for a Data Grid anchor or `repeatingRow` for a Repeating Group
anchor.

```ts
// const dataGridRow = context?.dataGridRow;
// const repeatingRow = context?.repeatingRow;
```

With a Data Grid anchor, `dataGridRow.value` reads the field bound to the
activated cell. Set **Field** on the anchor column in the Data Grid editor.
A Button column can keep its fixed caption while its Field supplies the
value. If the column has no Field, read a named field using `getValue`.

```ts
const dataGridRow = context?.dataGridRow;
const clickedValue = dataGridRow?.value;
const customerName = dataGridRow?.getValue('name');
await this.MessageDialog1.show(String(clickedValue ?? customerName ?? 'No value'));
```

This example uses a menu item with ID `edit` and a Label named `SelectedRecord`.

```ts
import { indexGenerated } from './index.generated';
import type { WebFloatingMenu, WebFloatingMenuItemEvent } from '@webrad/runtime';

export class index extends indexGenerated {
  public FloatingMenu1ItemClick(
    sender: WebFloatingMenu,
    event: CustomEvent<WebFloatingMenuItemEvent>,
  ): void {
    const { itemId, context } = event.detail;
    if (!context || itemId !== 'edit') return;

    const row = context.row;
    if (typeof row === 'object' && row !== null && 'id' in row) {
      this.SelectedRecord.caption = String(row.id);
    }
    sender.close();
  }
}
```

`context.rowIndex` is zero-based within the displayed Data Grid page or
Repeating Group. For Data Grid rows, `context.dataGridRow?.getValue('/customer/name')`
reads a field by JSON Pointer. For a repeated row, `context.repeatingRow?.value`
returns the template's row data. Ordinary component anchors have no row index.
The event carries the context of that activation even after the menu closes.
Use `event.preventDefault()` synchronously to cancel automatic selection,
closing, and navigation for the current item.
