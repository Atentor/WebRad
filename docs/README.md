# Documentation

WebRAD documentation and contribution guidance are maintained in English.
Start with the root [README](../README.md) to install the IDE and create a project.

## Project and application development

- [Architecture](architecture.md), [project format](project-format.md),
  [component model](component-model.md), and [compiler](compiler.md)
- [Routing and hosting](browser-routing.md), [debugger](debugger.md),
  [themes](themes.md), and [fonts](fonts.md)
- [IDE editing and navigation](ide-workflows.md): drafts, saving, keyboard controls,
  validation feedback and Preview recovery
- [API Client](api-client.md) and [RestGo SDK](restgo-sdk.md)
- [Packages / NPM](packages.md): project dependencies, editor types, restore and browser builds
- [Aurora Workspace](../examples/aurora-workspace/README.md) and its
  [RestGo account flow](aurora-restgo-account.md)
- [Native Build with Tauri](native-build.md): configuration and verification limits

## Components

- [Edit masks](edit-mask.md): optional groups, repetitions, custom character rules and Monaco API
- [Date](date.md): masked date/date-time input, calendar aligned to the field, limits and typed values
- [Login](login.md): configurable RestGo login, registration and recovery in a Panel or Popup
- [Charts](charts.md): eight chart types and up to five API-bound data series
- [Aspect ratios](aspect-ratio.md): free or proportional sizing for Panel, Group and HTML
- [HTML](html.md): embed HTML markup and CSS in an isolated document
- [Icons](icons.md), [Menu](menu.md), [Timer](timer.md), and [Toggle](toggle.md)
- [Group](group.md), [Repeating Group](repeating-group.md),
  [Line](line.md), and [ProgressBar](progress-bar.md)
- Panel [background](panel-background.md), [floating layout](panel-floating.md),
  and [border progress](panel-progress.md)
- [File Download](file-download.md), [File Upload](file-upload.md),
  [Video Upload](video-upload.md), [Video Player](video-player.md), and [Report Builder](report-builder.md)

## Maintenance and distribution

- [Contributing](../CONTRIBUTING.md), [engineering rules](../AGENTS.md),
  [security](../SECURITY.md), and [third-party notices](../THIRD_PARTY_NOTICES.md)
- [Delivery plan](../PLANS.md), [dependency/toolchain notes](dependency-upgrade.md),
  [releases and updates](releases.md), and [release checklist](release-checklist.md)
- [Release review dated 2026-10-26](release-review-2026-10-26.md): historical
  findings and failed verification evidence, not current release certification
