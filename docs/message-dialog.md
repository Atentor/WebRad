# Message Dialog

Add **Message Dialog** from **Nonvisual Components**. Set the title, message,
variant, button set, action captions, and dialog width in the Inspector. Choose
a Lucide icon for each of **Info**, **Success**, **Warning**, and **Danger**, or turn
off **Show icon**. The Inspector also controls the close button and dismissal
via Escape or the backdrop. The initial variant is **Info**, with one **OK**
button, Escape and the close button enabled, and backdrop dismissal disabled.

Use **Styles** to adjust the surface, typography, radius, and shadow. The
default style adapts to the project theme and uses a distinct accent for each
variant. **Dialog accent color**, **Dialog accent text color**, and
**Dialog backdrop color** override the preset colors.

Under **Base → Dialog variants**, configure the background, text, and border
colors for **Info**, **Success**, **Warning**, and **Danger**. The matching
variant uses these colors over the shared surface colors. Clear a color to
use the shared style again. Use **Preview variant** to check each appearance
in the Styles editor.

## Confirm an action

Call `show()` from an async page or reusable event handler to display the
saved **Message**. Pass a string to show different text for that call.
The `buttons` array controls the actions and their display order. Use the
stable action IDs when handling the result.

```ts
const result = await this.MessageDialog1.show('Remove this item?', {
  title: 'Remove item',
  variant: 'danger',
  buttons: ['cancel', 'yes'],
  labels: { cancel: 'Keep item', yes: 'Remove' },
  primaryButton: 'yes',
  focusButton: 'cancel',
});

if (result === 'yes') {
  // Continue with the removal.
}
```

The four actions are `'yes'`, `'ok'`, `'no'`, and `'cancel'`. Their default
captions are **Yes**, **OK**, **No**, and **Cancel**. The dedicated close
button, Escape, enabled backdrop dismissal, and `close()` return
`'dismissed'`. Message text supports line breaks and is displayed as plain text.
Both `MessageDialog1.show(...)` and `this.MessageDialog1.show(...)` use the
typed instance of the current page or reusable placement.

## Show a notification that requires acknowledgment

```ts
await MessageDialog1.show('Your changes were saved.', {
  title: 'Saved',
  variant: 'success',
  buttons: ['ok'],
  icon: 'badge-check',
});
```

Per-call options override the Inspector settings for that request. These
include `title`, `variant`, `buttons`, `labels`, `icon`, `showIcon`,
`dialogWidth`, `showCloseButton`, `closeOnEscape`, and `closeOnBackdrop`.
`primaryButton` chooses the emphasized action, and `focusButton` sets the
initial keyboard focus. Use `ariaLabel` to name an untitled dialog and
`closeLabel` to localize the close button for assistive technology.

The dialog uses native modal focus handling and restores focus on close.
Requests queue in display order when more than one dialog is requested.
`isOpen` indicates whether the instance currently has an open dialog.
Interact exposes `OnResult` with a `CustomEvent<WebMessageDialogResultEventDetail>`
whose `event.detail.result` has the same type as the returned promise.
Closing the page or reusable placement resolves its outstanding calls with
`'dismissed'` and releases the event listeners.
