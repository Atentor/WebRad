# Component packages

A component package is an npm package that adds components to WebRAD's palette,
Inspector, code completion and generated applications. It is installed with the
existing project packages (see [packages.md](packages.md)); the project keeps its
version and lockfile in the `.wrproj`, so another machine restores it the same way.

## Install and use

1. Open **Project > Packages** and install the npm package by name and version.
2. Find the component in the Designer palette and insert it. The Inspector shows the manifest's properties and events.
3. Use the component by name in page or reusable code. Run **F9** to interact with it in the compiled application.

On another machine, open the project and use **Restore dependencies** to install the locked browser modules and type declarations. The Designer can display saved components while dependencies are missing. To uninstall a component package, first delete its instances from the project.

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
- **Paths** in `runtime` are relative POSIX paths inside the package. Use a browser JavaScript module and a TypeScript declaration file. If `types` is omitted, WebRAD uses the adjacent `.d.ts`, `.d.mts` or `.d.cts` matching the module extension. The runtime and declaration files can be private files of the npm package.
- **Visual only.** Version 1 does not accept nonvisual services.

## Registration

`registerComponentPackage(registry, manifest, { package, version })` builds one
definition per component with `definitionFromComponentPackage` and registers all
of them, or none: a collision or invalid definition leaves the registry unchanged.
`unregisterComponentPackage(registry, packageName)` removes what a package
provided, using the `origin` recorded on each definition. The Designer registers
the catalog of the current project. Compilation and MCP use a registry scoped to
the project being processed.

Packaged components get no Project Styles entry yet (`supportsStyles: false`) and
the generic Designer icon.

## Runtime class

The runtime export extends `WebComponent` from `@webrad/runtime`, accepts the `HTMLElement` supplied by WebRAD, and provides writable properties for the manifest fields. WebRAD applies saved properties after construction. Use `emit('OnRate', detail)` to dispatch the declared event. Export the event detail type from the same declaration module as the class.

```ts
import { WebComponent } from '@webrad/runtime';

export interface AcmeRatingDetail {
  readonly value: number;
}

export class AcmeRating extends WebComponent {
  public mode: 'stars' | 'hearts' = 'stars';

  public get value(): number {
    return Number(this.element.textContent);
  }

  public set value(value: number) {
    this.element.textContent = String(value);
  }

  public rate(value: number): void {
    this.value = value;
    this.emit('OnRate', { value } satisfies AcmeRatingDetail);
  }
}
```

Keep `@webrad/runtime` as an import in the published JavaScript. The application supplies that module and reuses the mounted object when authored code accesses `AcmeRating1` or `this.AcmeRating1`.

## Security

A package runs code inside generated applications with the application's own
privileges; that cannot be avoided. The IDE must not run package code with its own
privileges:

- install with `--ignore-scripts`; the lockfile pins every version;
- read and validate the manifest in the main process and send only validated data to
  the renderer;
- render a generic component box in the Designer using manifest metadata.

## Distribution

Publish component packages through npm and install them through the existing
Packages dialog. A dedicated catalog and a compatibility range for WebRAD versions
are future work.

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
