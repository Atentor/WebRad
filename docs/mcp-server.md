# MCP server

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
| `webrad_get_document`     | read   | Component tree of a page or reusable component             |
| `webrad_read_source`      | read   | An authored TypeScript file                                |
| `webrad_check_project`    | read   | Model, registry and strict TypeScript diagnostics          |
| `webrad_add_component`    | write  | Add a registered component                                 |
| `webrad_set_property`     | write  | Set one public, writable property                          |
| `webrad_remove_component` | write  | Remove a component and its children                        |

Projects are addressed by the absolute path of their `.wrproj` file. Documents
are addressed by name or stable ID.

## Safety model

- Edits run the same reversible Designer commands as the IDE, so component IDs,
  layout and defaults follow the Registry. Unknown, internal and read-only
  properties are rejected.
- A write is checked before saving with the compiler's `checkProjectTypes`. It is
  refused if it adds errors; the response lists them.
- Saving uses the IDE's atomic project writer, which only touches files owned by
  the project and keeps authored TypeScript intact.
- Stdout carries only the protocol. Writes are opt-in per server process.

## Limitations

- The server reads and writes the files on disk. If the same project is open in
  the IDE with unsaved changes, the IDE's later save overwrites the MCP edit.
  Save or close the project in the IDE first, then reopen it to see the edit.
- Renaming components and editing authored TypeScript are not supported yet. They
  need the AST-based edits in `@webrad/language`.
- Styles, menus, assets and packages are read-only.
- There is no project locking against concurrent IDE saves beyond the file-level
  serialization inside one process.
