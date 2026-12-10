# Component packages

A component package is an npm package that adds components to WebRAD's palette,
Inspector, code completion and generated applications. It is installed with the
existing project packages (see [packages.md](packages.md)); the project keeps its
version and lockfile in the `.wrproj`, so another machine restores it the same way.

## Status

| Phase | Scope                                                                      | State |
| ----- | -------------------------------------------------------------------------- | ----- |
| 1     | Manifest schema, conversion to a registry definition, dynamic registration | Done  |
| 2     | Discover, validate and register packages when a project opens or installs  | Open  |
| 3     | Generic runtime adapter and typed instances for packaged components        | Open  |
| 4     | Components tab, npm keyword search and a curated index with licensing      | Open  |
| 5     | Designer code in a sandbox                                                 | Open  |

Phase 1 adds no user interface. It is the data contract the later phases build on.

## Manifest

A package declares `"webrad": { "components": "webrad.component.json" }` in its
`package.json`. The manifest is data only; it never contains code.

```json
{
  "schemaVersion": 1,
  "components": [
    {
      "type": "AcmeRating",
      "displayName": "Rating",
      "visual": true,
      "properties": [
        {
          "name": "value",
          "type": "number",
          "defaultValue": 3,
          "min": 0,
          "max": 5,
          "integer": true
        },
        { "name": "mode", "type": "enum", "options": ["stars", "hearts"], "defaultValue": "stars" }
      ],
      "events": [
        { "name": "OnRate", "detail": { "type": "AcmeRatingDetail", "properties": ["value"] } }
      ],
      "runtime": {
        "module": "dist/runtime.js",
        "export": "AcmeRating",
        "types": "dist/runtime.d.ts"
      }
    }
  ]
}
```

The schema is `ComponentPackageManifestSchema` in `@webrad/project-model`. It is
strict: unknown keys are errors, and every error reports its path.

- **Type names** are PascalCase and cannot start with `Web`, which is reserved for
  built-in types. Two packages cannot provide the same type.
- **Properties** are `string`, `number`, `boolean`, `enum`, `color`, `string-list`
  or `json`, each with a default and, where it applies, a range, length, pattern or
  option list. The host turns these into validators, so no package code runs to
  validate a value. Names that WebRAD owns (`name`, `x`, `y`, `width`, `height`,
  margins, `visible`, `enabled`, layout item properties and so on) are rejected;
  the host adds them to every component.
- **Events** are `OnPascalCase` and may declare a typed `detail`.
- **Paths** in `runtime` are relative POSIX paths that cannot leave the package.
- **Visual only.** Version 1 does not accept nonvisual services.

## Registration

`registerComponentPackage(registry, manifest, { package, version })` builds one
definition per component with `definitionFromComponentPackage` and registers all
of them, or none: a collision or invalid definition leaves the registry unchanged.
`unregisterComponentPackage(registry, packageName)` removes what a package
provided, using the `origin` recorded on each definition. The registry stays a
single shared instance; a project registers its packages when it opens and removes
them when it closes, which is enough while the IDE edits one project at a time.

Packaged components get no Project Styles entry yet (`supportsStyles: false`) and
the generic Designer icon.

## Security

A package runs code inside generated applications with the application's own
privileges; that cannot be avoided. The IDE must not run package code with its own
privileges:

- install with `--ignore-scripts`; the lockfile pins every version;
- read and validate the manifest in the main process and send only validated data to
  the renderer;
- show publisher, version and license before installing;
- run Designer code only in a sandbox (phase 5).

## Distribution

Both channels are planned. Public npm packages are discovered by the
`webrad-component` keyword through the existing Packages dialog. A curated index, a
JSON catalog hosted by WebRAD, lists compatible versions and carries commercial or
licensed components; its license check happens at install time. The manifest should
gain an `engines.webrad` range before either channel ships, so the IDE can refuse an
incompatible package.

## Phase 5: Designer code in a sandbox

Without it a packaged component appears in the Designer as a generic box with its
name and properties. With it, the package supplies a Designer view. The view runs in
an `iframe` with the `sandbox` attribute and no `allow-same-origin`, and talks to the
IDE only through a narrow, validated `postMessage` protocol that carries the
component's properties in and a size request out. It has no access to the project,
the file system, Electron or the network. This is the largest piece of work and should
follow a review of the threat model.

## Open questions

- `engines.webrad` and manifest `schemaVersion` migration rules.
- Whether packaged components may ship configuration dialogs, and how they would be
  hosted safely.
- Project Styles for packaged components: a manifest-declared default style, or a
  host-provided neutral style.
- Nonvisual components: how the generator constructs them from a manifest.
