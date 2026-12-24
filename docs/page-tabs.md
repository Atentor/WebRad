# Page Tabs

`WebPageTabs` (palette: Containers) keeps several project pages mounted at once
and shows one of them. Inactive pages stay mounted, so entered values and
authored state are preserved. Closing a tab disposes its page.

## Static tabs

The **Tabs** property opens a dialog where each static tab has a page, a
caption, a key, Closable and Visible flags and a "Starts active" choice. The model stores
the stable page ID, so renaming a page keeps its tab. The compiler reports a
tab whose page was deleted.

```json
{
  "schemaVersion": 1,
  "tabs": [{ "key": "Customers", "pageId": "page_1", "caption": "Customers", "closable": false }],
  "activeKey": "Customers"
}
```

Keys use letters, digits, `_` and `-` and must be unique in the control.

In **Configure Tabs**, use **Tab layout** to place the tab strip at the top,
bottom, left or right of the page area. Alignment controls where tabs sit along
the strip and can make them fill the available space. Compact density reduces
tab height and padding. For example, choose **Left**, **Start**, and **Compact**
for a vertical navigation rail. The layout applies to static tabs and tabs
opened at runtime.

## Responsive sizing

A linked page keeps the `fit-content` dimensions and min/max values set on
its root. On the other axes, it fills the tab's content area. Set the Page
Tabs control itself to `fit-content` to size it from the active page and the
tab strip. A bounded tab panel scrolls when its page needs more space.

For a multiline notes field, set **Responsive height** to **Fit content** on
the Text Area, the linked page and Page Tabs. Give the field a responsive width
so its text wraps with the page. Adding or removing lines changes the field
height within its configured limits, and the active page and tabs follow it.

## Properties

| Property             | Default | Meaning                                                             |
| -------------------- | ------- | ------------------------------------------------------------------- |
| `closable`           | `true`  | Close button for tabs opened by code, the menu or `Navigate()`      |
| `openMenuInTabs`     | `true`  | Menu items that point to a page open as tabs                        |
| `openHostMenuInTabs` | `true`  | Includes menus on the page that contains the control                |
| `navigateInTabs`     | `true`  | `Navigate()` from a page shown in these tabs opens a tab            |
| `persistTabs`        | `true`  | Restore open tabs after a reload (session storage, per browser tab) |
| `syncUrl`            | `true`  | Mirror the active tab in the `tab_<ControlName>` query parameter    |

In **Inspector → Tabs**, clear **Open host menu pages in tabs** to let menus
on the host page navigate to project pages normally. Leave **Open menu pages in
tabs** and **Navigate() inside tabs** enabled so menus and actions on pages
shown inside the control can continue to open tabs. Call
`this.PageTabs1.open('Customers')` when host page code should open a tab.
Projects without the host menu setting use the enabled default.

## API

```ts
this.PageTabs1.open('Customers');
this.PageTabs1.open('Customer', { key: 'customer-42', params: { id: '42' } });
this.PageTabs1.setCaption('customer-42', 'Customer *');
this.PageTabs1.activate('Customers');
this.PageTabs1.close('customer-42');
this.PageTabs1.setTabVisible('Admin', false); // hide the header, keep the page mounted
this.PageTabs1.isTabVisible('Admin');
```

`key` defaults to the page name. Opening an existing key only activates it; new
parameters are ignored. `activeKey`, `keys`, `visibleKeys` and `activePage` expose the state.

## Visible and hidden tabs

A hidden tab has no header and cannot be selected, but its page stays mounted, so
it can be prepared in the background. `setTabVisible(key, false)` on the active
tab selects the nearest visible neighbor, or none. `activate()` rejects a hidden
tab; `open()` shows it first, as do menu items and `Navigate()`. The Visible flag
of a static tab sets its initial state, and the current state is restored after
a reload.

Events are `OnTabChange`, `OnBeforeTabClose` and `OnTabClose`, with
`{ key, pageName }` details. Call `event.preventDefault()` synchronously in
`OnBeforeTabClose` to keep the tab open. A middle click closes a closable tab.

## Navigate() inside tabs

With `navigateInTabs`, `Navigate('Page', { params })` called while a page shown in
the tabs is in use opens `Page` as a tab (key: the page name, plus the sorted
parameters). Navigation from the host page, `newWindow`, `target` and
`paramsHandling: 'preserve'` keep their normal behavior.

`Navigate()` has no caller, so the router treats the page that last received
pointer, keyboard, focus or change input as the caller. A timer that navigates
after the user moved to another page can be attributed to the wrong one.

## Reload and address bar

The open tabs, their order, captions, parameters and active tab are saved in
`sessionStorage` under a key made of the URL path, the host page and the control
ID. A saved layout is used only while the control's static configuration is
unchanged. Values typed into the pages are not restored.

`syncUrl` replaces (never pushes) the history entry. Opening
`?tab_PageTabs1=Customers` selects that tab, or opens the page named `Customers`
when no tab has that key. Navigating to another page removes `tab_*` parameters,
and they are not exposed through `page.params`.

## Styles

The default style `Default PageTabs` adds `tabsActiveColor`, `tabsInactiveColor`,
`tabsLineColor` and `tabsIndicatorThickness` to the usual text, background and
border properties. The default frame has rounded corners and no outline.
The frame, tab strip, and selected tab have transparent backgrounds.
The selected tab uses the theme's primary color for its caption and indicator.
Existing Page Tabs defaults adopt the transparent background and borderless
frame where they still use the original seeded fill and border.

## Limits

- `Navigate()` from the host page still replaces the whole application page,
  including its tabs.
- A page cannot be opened inside itself.
- `OnShow` runs each time a tab becomes active. `OnHide` runs only on close.
- Embedded pages need the application router, so the Designer shows only the
  configured tab captions.
