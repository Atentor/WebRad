# IDE editing and navigation

The Project Model remains the source of truth for applied project changes.
Form drafts are temporary editing state and do not replace the saved project.

## Find in Project

Open **Search > Find in Project** with **Ctrl+Shift+F** (Command+Shift+F on macOS).
The Search menu has one command. **Ctrl+F** opens the same dialog in the
Designer and keeps Monaco's local Find command in the TypeScript editor.

1. Enter a term such as `BTNMostrar`. Choose **Entire project**, **Open
   documents** or **Current document**. The last scope is available when
   a page, reusable component, menu, model, unit or asset is active.
2. Combine **Components** (instance names), **Code** (editable TypeScript),
   **Text** (custom captions, labels and other visible text), **Handlers**
   (assigned handler names) and **Files** (file names including assets).
   Results include unsaved model and source changes. The search skips
   internal property and event keys, component types, configuration enums,
   default text and unchanged page template imports, declarations and comments.
3. Toggle **Match case**, **Match whole word** or **Use regular expression**.
   For example, `^BTN.*Click$` matches a complete handler name under **Handlers**.
   Expressions run per line and must match at least one character.
4. Use Up and Down in the search box and press Enter, or click a result.
   A code match selects the text in Monaco. Component matches select the
   object in Builder or Nonvisual. Text and handler matches reveal the
   corresponding Inspector control when available. For nested settings,
   open the selected component's configuration editor to edit the value.

Escape closes the dialog. Reopening it restores the query, filters and
result position for this project session. The list shows up to 500 matches.
Narrow the scope or categories if results are truncated or a pattern times out.

## Fonts

Open **Preferences > Fonts** to change the IDE on this device. Each section
has its own sample, font family, size and weight.

- **General** controls the workbench, title bar menus, panels and dialogs.
  Choose a base size from 10 to 16 px. Captions and headings keep their
  relative sizes. Native system menus use the operating system's fonts.
- **Script Editor** controls TypeScript, package declarations and the
  RestGo SQL editor. Choose 10 to 32 px. Line height follows the size.
  Enable ligatures to join operators such as `=>` when the font supports it.
  The default TypeScript font is JetBrains Mono Light at 13 px. SQL uses
  12 px by default.

For a local font outside the list, select **Other installed font** and
enter its family name. **Reset** restores one section and **Restore
defaults** restores both. **Save** applies the changes to open editors
and future sessions. **Cancel** discards the draft. These settings leave
the designed application and its exported fonts unchanged.

## Keyboard shortcuts

Open **Preferences > Keyboard Shortcuts** from the title bar or press
**Ctrl+Alt+K**. On macOS, use the application menu and Command in place
of Ctrl. Preferences are available even before opening a project.

1. Search by command or key, such as `Preview` or `F9`. Use the category
   list to narrow the results or show only modified assignments.
2. Select a shortcut or **Unassigned** and press the desired combination.
   Press Escape to stop recording. Use a function key or combine Ctrl or
   Alt with a letter, number or function key. Shift is optional.
3. If a key is taken, the dialog identifies the other command. Clear its
   assignment first, then record the new one. The curved arrow resets a
   single assignment. **Restore defaults** resets the whole list.
4. Choose **Save** to apply the changes across projects on this device.
   **Cancel** discards the draft, including resets.

| Command                                    | Default                   |
| ------------------------------------------ | ------------------------- |
| Save / Save All                            | Ctrl+S / Ctrl+Shift+S     |
| Find / Find in Project                     | Ctrl+F / Ctrl+Shift+F     |
| Switch Designer / Code                     | F12                       |
| Show Designer / Code directly              | Alt+1 / Alt+2             |
| Project Explorer / Rename Item             | Ctrl+Shift+E / F2         |
| Object Inspector / Tool Palette            | Alt+3 / Alt+4             |
| Debugger / Styles                          | Alt+5 / Alt+6             |
| RestGo Integration / Codex Assistant       | Alt+7 / Alt+8             |
| Output / Toggle Theme                      | Ctrl+J / Ctrl+Alt+T       |
| Add Page / Project Settings                | Ctrl+Shift+N / Ctrl+Alt+P |
| Build Application                          | Ctrl+Shift+B              |
| Build and Run Preview / Stop Preview       | F9 / Shift+F9             |
| Start or Continue / Pause / Stop Debugging | F5 / F6 / Shift+F5        |
| Toggle Breakpoint                          | Ctrl+F9                   |

Designer edit commands act on components. Text inputs and Monaco keep their
own clipboard and undo behavior. Code actions require an active editor.
Shortcuts used by the operating system may be intercepted before reaching
WebRAD. The conflict indicator covers the commands listed in Preferences.
Navigation keys, text entry, system window commands and other Monaco
commands remain local to their respective controls.

## Applying and saving changes

Project Settings uses **Apply changes**. RestGo connection settings use
**Apply configuration**. Both actions update the project; use **Save** or
Ctrl+S afterwards to persist it. Endpoint edits are saved to the selected
RestGo server through their own editor.

The toolbar shows **Pending edits** while a connection, endpoint, project settings
or Inspector field draft still needs attention. RestGo drafts also mark its document.
Closing or replacing a project protects pending RestGo drafts. Closing the
native window checks editor drafts independently of project changes: return to
the editor, explicitly discard all changes, or cancel. Saving the project never
pretends to save a remote endpoint draft. Project Settings also protects its
draft when closing with Escape or the close button.

Settings validation opens the relevant section and focuses its field. Errors
remain associated with their controls. Explorer renaming similarly retains an
invalid name for correction; use the visible apply/cancel actions or Enter/Escape.

## Keyboard and precise editing

- Explorer uses one tab stop. Up/Down move between visible entries, Right/Left
  expand or collapse folders, Home/End jump to the first/last entry, and typing
  selects matching names. F2 renames a supported document. The Explorer
  toolbar provides Search, Add page, Duplicate and Delete.
- Project Settings uses vertical tabs with Up/Down and Home/End. Document view
  tabs use Left/Right and Home/End.
- Focus a workbench divider and use the arrow keys to resize its panel. Shift
  changes the step; Home/End use the minimum/maximum size.
- Enter inserts the focused palette component into the selected container.
- Numeric editors retain incomplete text while typing and identify invalid
  values beside the field. Component Width and Height require a value greater
  than zero. For example, a grid with Responsive width set to `stretch` can
  have a Minimum width of `0` and a Maximum width of `500`. Its Width field
  still represents a positive fallback size.
- If the Inspector rejects a text or numeric edit, correct the value in the
  field or leave the field to restore the applied value. Project validation
  errors identify the affected property in Problems. Earlier edits remain
  available through Undo and Redo.
- ListBox items retain line breaks while editing. Blur or Ctrl+Enter applies
  the list.
- Save and Preview also confirm the focused field, including when invoked from
  a native menu shortcut. Invalid numeric text keeps the editor open with an
  inline error, and a mixed selection retains its individual values on Escape.
- Resize handles retain a usable pointer area at every Designer zoom level.

Explorer search reports matching counts, hides empty groups and explains empty
results with a clear action. Clearing search restores the existing folder state.

## Events, Menus and styles

Editing an event for a multiple selection applies to all selected components
that support it. One history transaction undoes the complete binding change.
The Menu configurator provides local undo for deleting a subtree, preserving
other draft changes.

Light/Dark style overrides show inherited values and their origin. Creating an
override starts from the effective value; clearing it restores inheritance.
The build dialog identifies the target/configuration that produced its result,
even after selecting a different target for the next build.

## Problems and Preview

Live TypeScript diagnostics update the issue count without reopening Problems
while typing. The issues button opens Problems on demand; explicit failed
operations still show their diagnostics.

F9 and F5 share a centered Preview modal. F5 adds Pause and Restart controls.
Pausing reveals the editor and Debug panel. Continue with F5 to return to
the application. Stop ends the session. Build failures show error messages
and source locations. Select a diagnostic to open it in Problems.

Drag either side of the running application to change its width. Drag the
bottom edge to change the height or a lower corner to change both. Press
Escape during a drag to undo it. For an exact size, enter the width and
height in pixels and press Enter. Use **Swap width and height** to compare
portrait and landscape. Double-click a handle or select **Desktop** to fit
the available space. These actions keep the application running and leave
the Designer layout unchanged.

Background project updates preserve a running Preview snapshot. If they change
an in-flight build, Preview explains that it must be stopped and started again.
The address displays only the current application route and follows router,
History and Hash navigation without rebuilding or reloading the application.

Preview and Debug use the same project browser storage while WebRAD is open.
Cookies and localStorage follow normal browser scope rules. Starting a new
run creates a fresh document, including its own sessionStorage and in-memory
state. The IDE observes navigation on the native application view. The
application receives no IDE preload or administrative access.
