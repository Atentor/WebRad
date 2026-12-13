# MCP server

The IDE's Codex panel starts a read-only project MCP automatically. It serves the
open snapshot, including unsaved changes, and routes edits through proposal
review. The standalone stdio server documented below accepts a saved project
file and can be used by external MCP clients.

`apps/mcp-server` exposes WebRAD projects to Model Context Protocol clients such
as Claude Code. It lets an assistant read the Component Registry and a saved
project, check it, and make registry-validated edits, without hand-editing
`.wrproj` or `.wrpage` JSON.

It is a standalone Node.js process. It does not use Electron or the IDE renderer,
and it speaks newline-delimited JSON-RPC over stdio without an extra dependency.
It reuses `@webrad/component-registry`, `@webrad/designer`, `@webrad/compiler`
and the IDE's project file loader and saver.

## Build and register

```sh
npm run mcp:build
claude mcp add webrad -- node out/mcp-server/webrad-mcp.mjs
```

Reading and checking are always available. Tools that save a project are hidden
until the server starts with `--allow-writes`:

```sh
claude mcp add webrad -- node out/mcp-server/webrad-mcp.mjs --allow-writes
```

## Tools

| Tool                      | Access | Purpose                                                    |
| ------------------------- | ------ | ---------------------------------------------------------- |
| `webrad_list_components`  | read   | Registered component types, optionally by palette category |
| `webrad_get_component`    | read   | Public properties, defaults, options and events of a type  |
| `webrad_get_project`      | read   | Pages, reusable components, styles and authored sources    |
| `webrad_get_document`     | read   | Component tree of a page, reusable component or menu       |
| `webrad_read_source`      | read   | An authored TypeScript file                                |
| `webrad_check_project`    | read   | Model, registry and strict TypeScript diagnostics          |
| `webrad_add_component`    | write  | Add a registered component                                 |
| `webrad_set_property`     | write  | Set one public, writable property                          |
| `webrad_remove_component` | write  | Remove a component and its children                        |

Pass `projectFile` to `webrad_list_components` or `webrad_get_component` to
include the component types declared by that project's installed packages.

Projects are addressed by the absolute path of their `.wrproj` file. Documents
are addressed by name or stable ID. Use the ID returned by `webrad_get_project`
when more than one document uses the same name.

To add a button, call `webrad_add_component` with these arguments:

```json
{
  "projectFile": "C:/Projects/Orders/Orders.wrproj",
  "document": "index",
  "type": "WebButton",
  "name": "SaveButton",
  "props": { "caption": "Save", "x": 24, "y": 32, "width": 140 }
}
```

The result includes the added component's ID. Pass that ID as `componentId`
to `webrad_set_property` with `property` and `value`, or to
`webrad_remove_component` to remove the component and its children. Use
`webrad_get_component` to discover editable values. The active layout can
make some position and layout fields read-only.

## Safety model

- The standalone server and the IDE's Codex assistant share component
  insertion and property editing rules. Bounds, responsive layout and property
  values are stored in their respective Project Model fields. The root is
  protected against removal.
- The server checks the candidate before saving. It rejects new errors,
  including when the total error count stays the same, and rejects candidates
  with model or registry errors that prevent TypeScript checking.
- Component edits use the IDE's project file handling and update the edited
  document's model and generated source. For reusable components and menus,
  the model is stored in the project manifest. Authored TypeScript stays on
  disk as it was.
- Stdout carries only the protocol. Writes are opt-in per server process.

Inside the IDE, use **Codex assistant** to add, edit or remove components in the
active document. It uses the open project's current state and presents a
proposal for review. Applying the proposal puts the changes in Designer
history so they can be undone. Save normally to persist them.

## Limitations

- The server reads and writes the files on disk. If the same project is open in
  the IDE with unsaved changes, the IDE's later save overwrites the MCP edit.
  Save or close the project in the IDE first, then reopen it to see the edit.
- Renaming components and editing authored TypeScript are not supported yet. They
  need the AST-based edits in `@webrad/language`.
- Styles, assets, packages and menu definitions themselves are read-only.
- Reads and saves are serialized within a server process. Avoid editing the
  same project concurrently through another server instance or the IDE.
