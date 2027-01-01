# Component packages

A component extension is an npm package that adds controls or services to the
Designer, Inspector, code completion and generated applications. Each project
keeps its own versions and lockfile in the `.wrproj`. See
[Create a component extension](extension-authoring.md) to build one inside WebRAD.

## Install and use

1. Open **Extensions** below RestGo in the activity bar, use **View > Extensions**
   or press **Alt+9**. Browsing works from the welcome screen.
2. Open a project. Search **Discover** by package name or keyword, or choose
   **Install from File** for a local `.tgz`. Review the author, component list
   and version. Expand a component to see the properties and events in its
   manifest when available. Installation uses Node.js 20+ and npm 10+ on PATH.
3. Insert a component from the Designer palette. A visual component appears
   on the canvas and a service appears in **Nonvisual**. Configure properties
   and events in the Inspector.
4. Use the component by name in page or reusable code. Press **F9** to run it.
   Use **Installed** to inspect a project's versions and **Updates** to choose
   compatible upgrades. **Project > Packages** also supports npm installation.

When files are missing, the Designer keeps the saved component definitions.
Choose **Install missing** at project open or visit **Extensions > Missing**
to review them. Restoration uses the entire saved dependency tree, including
any local archives embedded in the project. Remove the component instances
before uninstalling a package. See [Project packages](packages.md) for details.

## Manifest

New packages use the following publication metadata in `package.json`.
The original `webrad.components` path alone still identifies a legacy package.
The referenced JSON manifest contains data only.

```json
{
  "keywords": ["webrad-extension"],
  "webrad": {
    "kind": "components",
    "apiVersion": 1,
    "components": "webrad.component.json"
  }
}
```

```json
{
  "schemaVersion": 1,
  "apiVersion": 1,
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
    },
    {
      "type": "AcmeScore",
      "displayName": "Score checker",
      "visual": false,
      "properties": [{ "name": "minimum", "type": "number", "defaultValue": 3 }],
      "events": [
        { "name": "OnCheck", "detail": { "type": "AcmeScoreDetail", "properties": ["passed"] } }
      ],
      "runtime": {
        "module": "dist/runtime.js",
        "export": "AcmeScore",
        "types": "dist/runtime.d.ts"
      }
    }
  ]
}
```

The strict `ComponentPackageManifestSchema` in `@webrad/project-model` reports
each invalid or unknown field by path. The JSON format (`schemaVersion`) and
the browser component contract (`apiVersion`) evolve independently of the IDE
release. Early manifests without `apiVersion` use API 1. The supported API list
is newest first. When adding a new API, preserve the implementation for older
entries and use that list for package discovery and loading.

- **Type names** are PascalCase and cannot start with `Web`, which is reserved for
  built-in types. Two packages cannot provide the same type.
- **Properties** are `string`, `number`, `boolean`, `enum`, `color`, `string-list`
  or `json`, each with a default and, where it applies, a range, length, pattern or
  option list. The host turns these into validators, so no package code runs to
  validate a value. WebRAD reserves identity and lifecycle members such as
  `name`, `id`, `emit` and `dispose`. Visual components also receive the standard
  geometry, layout, visibility and enabled properties from the host.
- **Events** use `OnPascalCase` and may declare a typed `detail`. The complete
  event name can contain up to 65 characters, including the `On` prefix.
- **Paths** in `runtime` are relative POSIX paths inside the package. Use a browser JavaScript module and a TypeScript declaration file. If `types` is omitted, WebRAD uses the adjacent `.d.ts`, `.d.mts` or `.d.cts` matching the module extension. The runtime and declaration files can be private files of the npm package.
- **Presentation** uses `visual: true` for a canvas component or `visual: false`
  for a service in the Nonvisual sidebar. Both can share a package.

### Text validation

Use a `pattern` of up to 200 UTF-16 code units. For example, the JSON property
`"pattern": "^[A-Z]{2}[0-9]{4}$"` accepts `AB1234`. The host supports literals,
`.`, character classes and ranges, leading `^`, trailing `$`, escapes such as
`\d`, `\w`, `\s` and their uppercase inverses, and the quantifiers `?`, `*`,
`+`, `{n}`, `{n,}` and `{n,m}`. Matching accepts up to 100,000 UTF-16 code units.
The model and the Inspector use the same bounded matcher. Groups, alternatives,
lookaround and backreferences are unsupported. Use an `enum` for fixed choices.

If a project saved before file hashes contains an unsupported pattern, you can
open the project and replace the affected extension. The host preserves saved
values and rejects edits against the unsupported rule. Publish a new version
with a supported pattern before using the component again.

## Registration

`registerComponentPackage(registry, manifest, { package, version })` builds one
definition per component with `definitionFromComponentPackage` and registers the
package as a unit. A collision or invalid definition leaves the registry unchanged.
`unregisterComponentPackage(registry, packageName)` removes what a package
provided, using the `origin` recorded on each definition. The Designer registers
the catalog of the current project. Compilation and MCP use a registry scoped to
the project being processed.

Packaged components get no Project Styles entry yet (`supportsStyles: false`) and
the generic Designer icon.

## Visual runtime class

The runtime export extends `WebComponent` from `@webrad/runtime`. Inherit its
constructor or accept an `HTMLElement` and pass it to `super`. The authoring
compiler checks this call against the host's element type. Requiring an
`HTMLDivElement` fails the check even if the sample preview creates a div.

Provide writable properties for the manifest fields. WebRAD applies saved
properties after construction. Use `emit('OnRate', detail)` to dispatch the
declared event. Export the event detail type from the same declaration
module as the class.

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

## Nonvisual runtime class

For the mixed package above, add this class to the same `runtime.ts` file.
Extend `WebNonvisualComponent` from the host runtime. Inherit its constructor or
pass the supplied `WebNonvisualComponentOptions` to `super` to preserve the
instance ID and name. The authoring compiler checks that the constructor
accepts options with either or both of `id` and `name` omitted. WebRAD applies
the manifest properties after construction and then binds the configured events.

```ts
import { WebNonvisualComponent } from '@webrad/runtime';

export interface AcmeScoreDetail {
  readonly passed: boolean;
}

export class AcmeScore extends WebNonvisualComponent {
  public minimum = 3;

  public check(value: number): boolean {
    const passed = value >= this.minimum;
    this.emit('OnCheck', { passed } satisfies AcmeScoreDetail);
    return passed;
  }
}
```

In page or reusable code, call `AcmeScore1.check(this.AcmeRating1.value)`.
Each reusable placement gets its own service and ID. The owning page or
placement calls `dispose()` when released. Override it to cancel requests,
timers or subscriptions, and call `super.dispose()` to clear the event bindings.

## Security

Installed code runs with the privileges of the generated application. Review
the package and its source before installing it. WebRAD installs dependencies
with `--ignore-scripts` and pins versions in the project lockfile. The main
process validates package manifests. The Designer renders a generic component
from that metadata without executing the package in the IDE.

## Distribution

The store queries public npm directly for the `webrad-extension` keyword. An
exact package name also finds older packages that lack this keyword. Use a
stable release number and include an identical copy of the manifest in
`webrad.manifest` for component listings and type filters before installation.
The authoring tool includes that copy automatically.

### Finding a compatible release

WebRAD recommends the stable release tagged
[`latest`](https://docs.npmjs.com/cli/v11/commands/npm-dist-tag/) when it
supports the extension API and matches any publisher saved in the project.
Otherwise it looks for the newest compatible older release. Recommendations
skip deprecated versions and versions above `latest`, even when another tag
points to a higher version number.

For a history larger than 2 MB, WebRAD requests npm's
[abbreviated index](https://github.com/npm/registry/blob/main/docs/responses/package-metadata.md).
It checks up to 12 candidate versions individually and lists up to four
compatible releases. If the index itself exceeds 8 MB, WebRAD checks
`latest` directly. A partial history notice appears in the extension details
when the list is incomplete.

To request a specific stable release, search **Discover** for
`@acme/counter@1.2.3` or `acme-counter@1.2.3`. This lookup works independently
of the history window. WebRAD still checks compatibility and enforces the
project's publisher binding when you install a version.

### Publisher identity

For [GitHub-linked releases](extension-authoring.md#connect-a-github-publisher-account),
WebRAD saves the declared owner and repository in the project. It filters
update suggestions by this binding and rejects replacements that remove or
change it. A linked registry dependency must be updated from npm. This
continuity check cannot authenticate an initial third-party declaration.

| Store label                  | Meaning                                                                                            |
| ---------------------------- | -------------------------------------------------------------------------------------------------- |
| **Community**                | The release has no declared GitHub publisher.                                                      |
| **GitHub linked (declared)** | The package supplies GitHub identity metadata. WebRAD has not verified that link for this release. |
| **Verified Publisher**       | The npm release matches a publisher and package reviewed by WebRAD.                                |
| **Official**                 | WebRAD reviewed the publisher and designated this package as an official extension.                |

A review covers the npm scope and exact package name, the GitHub user ID and
login, and the repository ID and name. The review list starts empty. A local
archive can display a declared GitHub link but never receives a verified or
official badge. Badges describe publisher identity. Review the code before
using any extension.

## Designer boundaries

The authoring preview runs the author's sample in a separate browser window.
The Designer uses a generic representation of the installed visual component.
Custom Designer views, configuration dialogs and IDE commands would need a
separate permission and isolation design.
