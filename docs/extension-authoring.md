# Create a component extension

Open **Extensions > Create Extension…** or **Tools > Create Extension…**. This
editor works from the welcome screen as well as with an application open.

1. Select **Visual Component** for a control on the canvas or **Nonvisual
   Component** for a service. Both templates include a working counter.
2. Enter a class such as `AcmeCounter`, a package name such as
   `@acme/counter`, your author name and a stable version such as `1.0.0`.
   The `Web` class prefix belongs to built-in components.
3. Choose **Create Extension…** and select a parent directory. WebRAD creates
   a new `webrad-AcmeCounter` folder. To continue later, choose **Open
   Extension…** in the same assistant and select that folder.
4. Press **F9** or **Preview**. Click **Increment** and look for
   `OnValueChanged · 1`. The visual example also updates its element. The
   nonvisual example reports its result through the event.
5. Edit the sources and choose **Save** to write all changed files. Preview and
   export use the current editor buffers, including unsaved changes. When a
   source changed externally, copy any pending edits before reopening it.
6. Choose **Export .tgz…**. In a saved application, open **Extensions >
   Install from File…**, select the archive and review the version and
   components before installing. Insert the component from the palette.

## Project files

| File                               | Purpose                                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `runtime.ts`                       | Browser classes and event payload types, compiled into `dist/runtime.js` and `dist/runtime.d.ts`.       |
| `preview.ts`                       | An editable browser example that imports the classes from `./runtime.js`.                               |
| `webrad.component.json`            | Palette entries, Inspector properties, events, component kinds and runtime exports.                     |
| `package.json`                     | Publisher metadata, stable version, keywords and the WebRAD API contract. The source folder is private. |
| `tsconfig.json`, `webrad-sdk.d.ts` | Generated strict TypeScript settings and local API declarations for external editors.                   |

Each editable file has a 1 MiB limit. Version 1 uses one runtime module.
Export additional classes from `runtime.ts` and add matching entries in
`components` to combine controls and services. The supported named value
imports from `@webrad/runtime` are `WebComponent`, `WebNonvisualComponent`,
`createNonvisualPackageComponent` and `runtimeEventName`. The authoring compiler
reads the bundled SDK and TypeScript browser libraries. The extension editor
supports self-contained modules. See the
[component package contract](component-packages.md) for the full schema.

For example, add a method to the generated class.

```ts
public reset(): void {
  this.value = 0;
  this.emit('OnValueChanged', { value: this.value } satisfies AcmeCounterDetail);
}
```

Use the method in the consuming page after installing the extension and adding
an instance.

```ts
AcmeCounter1.reset();
const next: number = this.AcmeCounter1.increment();
```

Preview and export check every declared runtime class against the host API.
Both counter templates inherit the correct constructor. If you write your
own, accept an `HTMLElement` for a visual component or
`WebNonvisualComponentOptions` for a service and pass the argument to
`super`. The host can supply an element other than a div and can omit
`id` or `name` from the options. Requiring a narrower argument causes a
**Manifest contract** diagnostic.

The compiler also checks the class export, base API, assignments of property
defaults and declared event detail members. Use names such as
`OnValueChanged` for events, with up to 65 characters including `On`.
Preview runs `preview.ts` in a separate sandboxed browser window with
ephemeral storage and local modules.
The window blocks navigation, downloads, external requests and IDE access.
Installed components execute as browser code with the privileges of the
application that includes them.

## Distribution

The generated archive contains the package metadata, manifest, JavaScript and
declarations. Keep the author folder under source control. The archive can be
shared directly or published from the author's npm account, for example
`npm publish ./acme-counter-1.0.0.tgz --access public`.

The exported package includes the `webrad-extension` keyword and embeds the
manifest in `package.json` for discovery. The API version is independent of
the WebRAD application release. Increment the package version for each
published change. Keep the package name, class names, property types and
event signatures stable for existing projects.

To find a release after publication, search **Extensions > Discover** by
package name. To check a specific release, enter `@acme/counter@1.0.0`.
The store [selects compatible releases](component-packages.md#finding-a-compatible-release)
using npm's `latest` tag and supports exact lookups even when the history
is too large to list in full.

## Connect a GitHub publisher account

Unlinked extensions stay local. Anyone can create, save, preview and export
them without signing in. To manage a shared release, link the source folder
to the GitHub account that owns its repository. WebRAD talks directly to
GitHub and the public npm registry. No WebRAD hosting service is required.

1. Create a personal repository on GitHub for this extension. Initialize it
   with a README to create a default branch. Use one project per repository.
   WebRAD supports personal public and private repositories with write access.
   Organization repositories, forks, archived repositories and collaborator
   access alone do not qualify.
2. Open **Tools > GitHub Publisher Account…**. If WebRAD already supplies a
   Client ID, use **Install GitHub App** or the distributor's installation
   link, grant access to the selected repository and go to step 4.
   Otherwise expand **Set up your own GitHub App**, select
   **Register GitHub App** and choose a unique name. Disable webhooks, enable
   [Device Flow](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app#using-the-device-flow-to-generate-a-user-access-token)
   and grant **Read and write** for **Contents**, **Actions** and **Workflows**.
   GitHub includes read access to metadata. For a personal setup, restrict
   installation to your own account.
3. Use **Install App** on GitHub and grant access to selected repositories.
   Copy the public **Client ID** into WebRAD. Keep client secrets, private
   keys and access tokens out of the IDE and project files.
4. Select **Sign in with GitHub**, enter the displayed code in your browser,
   check the app name and approve. Use **Manage repository access** to change
   the selected repositories and refresh the list in WebRAD.

Distributors can register one GitHub App available to other accounts. Set
`WEBRAD_GITHUB_CLIENT_ID` and `WEBRAD_GITHUB_APP_SLUG` as GitHub Actions
repository variables on the WebRAD repository or environment variables when
building the Electron main bundle. Both are public. Use the slug from the
[installation URL](https://docs.github.com/en/apps/sharing-github-apps/sharing-your-github-app)
to enable **Install GitHub App** in the IDE. The same variables can supply
defaults at startup. Each author installs the app on their own repositories
and authorizes their own account.

The main process retains the access token for up to eight hours. It uses
Electron's encrypted OS storage where available and otherwise keeps the
token in memory. **Sign out** removes the local session. To revoke the grant
or uninstall the app, use the Applications settings on GitHub.

## Link, edit and synchronize

1. Choose **Tools > Create Extension… > Link GitHub repository…** or open
   an existing source folder with **Tools > Open Extension…**, save any
   pending edits and choose **Link & Publish**. Select a repository. Linking
   records the owner, repository and package name locally, sets the author
   to `@login` and leaves the repository untouched.
2. Edit the component and choose **Save**. A linked folder needs a live
   owner check to open, save, preview or export. Changing the publisher,
   package name or author in JSON cannot transfer ownership. A renamed
   account, renamed repository or transfer blocks the operation.
3. Select **Sync & Publish > Sync…**. Check the account, repository, visibility
   and default branch in the native confirmation. WebRAD commits the four
   editable files under `webrad-extension/`. Anyone with read access to the
   repository can read those sources. Keep secrets out of every file.
4. To work on another computer, use **Extensions > My Extensions** or
   **Tools > My Extensions**, select the repository and choose **Open in New
   Folder…**. Only synced extensions appear here. WebRAD creates the SDK and
   TypeScript settings locally. To resume work on an existing local copy,
   use **Open Extension…**.

WebRAD remembers the linked folder and last synchronized revision in your
local profile. If a file on GitHub is missing or damaged, you can still
open, edit, save, preview and export an existing linked copy while WebRAD
can confirm your ownership and repository access. Repair the remote files
before synchronizing or publishing. A fresh copy requires valid remote
sources. When opening a folder copied from another machine, WebRAD compares
its four source files with the synced version before accepting it as a base.

If the remote sources changed, keep your local edits, open the latest
version in another folder and merge your changes there. WebRAD checks the
expected commit before writing and never force-pushes. A change elsewhere in
the repository can advance the base when the four source files still match.

## Publish from the owner account

1. For the first linked release, **Save**, **Sync…** and **Export .tgz…**.
   Publish the exported archive with the npm account that owns the package
   or scope, for example `npm publish ./acme-counter-1.0.0.tgz --access public`.
   Complete npm authentication and any two-factor challenge outside WebRAD.
   For an existing package without a GitHub binding, increment its version
   and publish one linked release through that owner account first.
2. Open **Tools > Publish Extension…** and select the linked project, or
   choose **Sync & Publish** in its editor. Click **Install…** to create
   `.github/workflows/webrad-publish.yml`. An existing different workflow
   blocks publication and is never replaced. Review the workflow on GitHub.
3. In the package settings on npm, configure
   [Trusted Publishing](https://docs.npmjs.com/trusted-publishers/) for GitHub
   Actions with the same owner, repository and filename `webrad-publish.yml`.
   Allow **npm publish** and leave the environment empty. Enable Actions on
   the repository and permit the owner to commit to its default branch.
   Complete the first successful publish within the two-day activation window
   described in the npm guide.
4. Choose an unused stable version in `package.json`, save and select
   **Publish…**. Before committing, WebRAD checks the npm version index and
   compares the release tagged `latest` with the linked package, GitHub owner
   and repository. The new version must exceed both `latest` and the highest
   non-deprecated stable version across all tags.
5. Confirm the destination, visibility and version. WebRAD compiles the
   package, commits the sources and `webrad-extension/package.tgz`, then
   requests a workflow run for that commit. Choose **Open GitHub Actions**
   to check the npm result. After an interrupted request, check existing runs
   before retrying.

For example, if `latest` points to `1.0.0` and `next` points to `2.0.0`,
choose a new version such as `2.0.1`. WebRAD rejects `1.5.0` and the existing
`2.0.0` before committing. npm [reserves published version numbers](https://docs.npmjs.com/cli/v11/commands/npm-publish/)
even after unpublishing. If WebRAD cannot verify the version history,
publication stops before the commit.

The workflow checks the actor, repository, default branch, commit, archive
digest and package identity. It publishes publicly using npm's short-lived
GitHub Actions identity, even when the source repository is private. The npm
archive exposes the compiled code, declarations, manifest, publisher and
repository metadata. The preview and TypeScript sources stay out of the
archive.

WebRAD enforces these rules in its editor and publishing workflow. People
with filesystem access can edit independent copies. For exclusive release
control, also restrict repository writers, workflow changes, npm maintainers
and other publishing credentials.

Linking a repository adds the **GitHub linked (declared)** label to the
package in the store. Signing in and configuring npm Trusted Publishing do
not issue a badge. **Verified Publisher** and **Official** require an
independent [publisher review](component-packages.md#publisher-identity)
for the specific npm package and GitHub repository.
