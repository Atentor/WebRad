# Report Builder

`WebReportBuilder` is a **Nonvisual** component. Double-click it in the Designer
or use **Report template** in the Inspector to open the maximized editor.
The versioned JSON template persists in `props.reportTemplate`. **Save template**
applies an undoable project change. **Cancel** and Escape ask before discarding edits. Save the project
to persist it. **Export JSON** writes a portable `.report.json` file. **Import JSON**
and **Import URL** validate the replacement before changing the draft.

## Editor

The editor opens below the IDE title bar. One horizontal toolbar contains the
template name, views, editing commands, import and export, zoom, save and close.
On narrower windows hover over the compact icons for their names.
Click a label to the left of the sheet
to select a band and edit its height. The labels stay readable at reduced zoom
and take no space on the printed page.

Select a band or row template, then focus a palette item and press Enter
or double-click the item. The new element is selected and **Undo** removes
the insertion. Drag from the palette for precise placement. The X and Y
fields display up to two decimal places in millimetres, preserving the
original coordinates until edited.

Elements are **Label**, **Memo**, **Image**, **Line**, **BarCode**, **Group**, and **Repeater**. Text sources
include constants, parameters, API Client response fields, current-row fields,
and page number/count. Images accept fixed URLs, parameters, or fields; PDF
rendering supports PNG/JPEG, including data URLs. Lines are graphic elements.

**Title**, **Detail**, and **Summary** appear once in the document flow. **Page
header** and **Page footer** reserve space on every page. Repeaters expand list
records and can contain nested Repeaters with their own **Header**, **Row template**,
and **Footer**. Key grouping and aggregate functions are not implemented.

The editor anchors Page footer to the paper's bottom margin for the selected
size, orientation, zoom, and band height. Summary follows Detail immediately;
unused space remains between Summary and Page footer, matching PDF flow.

Drag palette elements into a band or Repeater section. Palette clicks do not
insert elements. **Edit row template**, **Edit header**, **Edit footer**, and
**Report outline** select nested sections. Drop highlighting identifies the target.
Repeaters are unavailable in page headers/footers. Coordinates respect zoom,
scrolling, and section bounds. By default insertion and movement snap to an invisible
**8 px grid at 100%**. Resizing snaps the right and bottom edges. The magnet
button toggles snapping. Stored geometry uses millimeters
(8 px equals 8/3 mm in the editor). Inspector coordinates remain freely editable.
Arrow keys move by 0.5 mm, or 5 mm with Shift. Editing has its own undo/redo until
saved. List and field choices come from saved API Client schemas and never execute
requests.

The sheet opens in **Fit width**. Select a fixed zoom between 50% and 200% if needed.
Use the ruler button to show or hide measurements. The position toolbar aligns
the selected frame to its band, Group, row or section column. **Fit container
width** fills that horizontal space. **Fit container height** sets Y to zero
and fills the available height, preserving X and width. Repeater headers and
footers keep their heights. Typography alignment controls the text
inside its frame. Search the outline by name or type to find nested elements.
Keyboard insertion, double-click and Duplicate look for free space first.

### Label and Memo

Existing Text elements appear as **Label**. Double-click a Label or Memo to
focus its content editor. Choose a source, then select **Display format** for
either component. Masks apply to the resolved value before wrapping and height
measurement, including text in Repeater rows, groups, headers and footers.
The source remains intact.

| Format                          | Input                 | Display              |
| ------------------------------- | --------------------- | -------------------- |
| Currency, BRL, pt-BR            | `1234.56`             | `R$ 1.234,56`        |
| Number, pt-BR, 3 decimals       | `1234.5`              | `1.234,500`          |
| Percentage, 0 decimals          | `0.25`                | `25%`                |
| Date and time, dd/MM/yyyy HH:mm | `2026-12-31T17:45:00` | `31/12/2026 17:45`   |
| CPF                             | `12345678901`         | `123.456.789-01`     |
| CNPJ                            | `12345678000190`      | `12.345.678/0001-90` |
| CEP                             | `01310100`            | `01310-100`          |
| Phone                           | `11987654321`         | `(11) 98765-4321`    |
| Custom mask, AA-####            | `AB1234`              | `AB-1234`            |

Numeric formats default to pt-BR, grouped digits and two decimal places.
Use an ISO currency code, such as BRL, USD or EUR. Use strings for identifiers
to preserve leading zeros. Custom masks accept `#` for digits, `A` for letters
and `*` for alphanumeric characters. Escape literals with a backslash. Dates
keep their written calendar and time fields. Empty values stay blank and
incompatible input remains visible. Masks do not validate document check digits.

For a variable-length description, add **Memo** to a Repeater, choose **Current
row field** and select the description field. Leave **Grow automatically**
enabled. Design shows the minimum frame. Preview and PDF wrap the resolved text,
respect explicit line breaks and increase the row height. Place totals below
the Memo's original bottom edge so they move with the extra lines. Fields
starting beside the Memo retain their shared row. For a fixed box, turn off
automatic growth.

### Preview before saving

**Preview** uses the draft and page layout calculations from the PDF renderer.
Use the page arrows to inspect overflow. **Download preview PDF** generates a
PDF from the current sample. Check the PDF for final typography and images.
**Page setup** shows the remaining printable area as margins change.

The sample editor starts with parameter defaults, three example records per
outer list and one record per nested list in each referenced API schema. Edit
**Sample data** and choose **Apply data**.
For example, replace the list in `responses["Customers.Load"]` with realistic
records to review wrapping across pages. **Reset** restores the initial sample
from the current draft. Preview never executes API operations. Referenced
remote images may still load. Applied data stays in memory until the dialog
closes or another template is imported and is excluded from saved templates.

### Group

**Group** contains Label, Memo, Image, Line, BarCode, Repeater, or nested Groups with local X/Y
coordinates. It also works in Repeater row templates and header/footer columns.
Children inherit the current record without creating a data source. Repeater
restrictions still apply inside Groups in page headers/footers.

**Group appearance** sets transparent/solid backgrounds, border color, width,
solid/dashed style, and **Group corner radius**. Width/radius use millimeters and
follow zoom. Borders render inside without moving children. Radius is visually
limited to half the width/height; children retain rectangular boxes without corner
clipping. **Edit group contents**, the canvas label, and outline enter the group;
**Back to group** returns to its container. Move, resize, duplicate, and undo/redo
preserve the tree and bindings.

JSON uses `type: 'group'`, `children`, and optional `appearance` with
`backgroundColor`, `borderColor`, `borderWidth`, `borderStyle`, and `borderRadius`,
retaining `schemaVersion: 1`. Defaults are transparent background, solid 0.2 mm
border, and zero radius. PDF backgrounds/corners are vector graphics drawn before
children. Nested Repeaters can expand a Group's PDF height; the complete Group
stays on one page and must fit the printable area.

### Repeater sections, appearance, and records

Choose **API response** for a list from an already loaded operation. For numbered
tickets or static copies, choose **Fixed count**, set **Record count** and use
**Record number** for the sequence starting at 1. New Repeaters start with three
fixed records if the document has no API Client.

To create a line-item table from a list of products, follow these steps.

1. Select the Repeater and choose **Edit row template**. You can also double-click
   an empty record cell or choose **Row template** in the outline.
2. Under **Insert row fields**, select the description, quantity and unit price.
   Choose **Number** for quantity and **Currency** for price. Choose **Memo** to
   let long descriptions wrap and expand their record.
3. Select **Add matching column headings** and insert the fields. The editor
   distributes them across one record in schema order, right-aligns numeric
   values and appends the new fields below existing content. A single Undo
   removes the whole insertion. Headings use auto-growing Memos and require a single header column or a
   header grid matching the record columns and gap.
4. Select any field to customize its format, precision, alignment or mask.
   Choose **Preview** to inspect real wrapping, page breaks and alternating rows.

The outline groups each Repeater by section and shows field counts and formats.
Collapse branches or search by name, type or bound field. The **Data**, **Rows**,
**Sections**, **Style** and **Size** shortcuts jump to their respective controls.
The canvas shows one logical row. Large nested grids may label additional copies
as **Shared template** in Design. All records still render in Preview and PDF.

**Scale content with available width** is enabled for new Repeaters. It adjusts
horizontal positions and widths when the Repeater, owning Group or printable
page width changes. Nested layouts and header/footer cells scale with their
parent. Gaps retain their millimetre values where space permits. Font sizes
stay fixed. Enable this option explicitly on older templates to adapt them.

Enable **Header** and **Footer** and set their heights in the inspector. They
print before and after the records, including for an empty list. The main
component height remains one row-template height. The canvas adds section
heights and expands containers as necessary. While the same inspector is open,
turning a section back on restores its previous contents.

Use **Repeat header on each page** on a top-level Repeater to print the headings
on continuation pages. The first row stays with the header and the last stays
with the footer. Each complete row, its nested contents and any required sections
must fit a printable page. The last row on each page has no trailing gap.

**Header columns** and **Footer columns** independently define 1–24 columns and
millimeter **column gaps**. Each column owns content printed once per section.
Drop into a column or use **Column** to move an element. Coordinates are column
local. Changing count/gaps adjusts child widths. Removing columns retains their
content below remaining content and increases section height as needed. Undo/redo
preserves the complete change.

Body **Columns** also accepts 1–24. **Row gap**/**Column gap** set spacing.
**Fill order** fills across rows or down columns; **Rows per block** limits each
block, with zero distributing all records across the configured columns. Body
columns are editable projections of one shared row tree. Dropping into any cell
updates that common template using cell-local coordinates. The project preserves
stable child IDs. Header/footer columns have independent contents. Column-count
and gap changes proportionally adapt row child geometry without changing bindings.

**Appearance** includes **Minimal**, **Striped** and **Grid** presets. Customize
backgrounds, borders and row/column dividers. Header and Footer each support an
inherited fill, transparency or a custom color. **Alternate rows** colors every
second physical row across page breaks. Widths and gaps use millimeters and
render as vectors in the PDF.
Nested Repeaters can use independent API results or **Parent row list**, with a
JSON Pointer such as `/orders`. Their body fields use inner records; header/footer
fields can use the outer record. Schema choices follow the corresponding scope
without making requests.

Optional schema-v1 fields are `header`/`footer` (`height`, `elements`, `columns`,
`columnGap`, `backgroundColor`), `layout` (`columns`, `rows`, `columnGap`, `fill`,
`responsive`, `repeatHeader`), `appearance` and `source.scope` (`api`, `row` or
`fixed` with `source.count`). Direct header/footer children can set zero-based
`column`, defaulting to zero. `children` accepts every report element, including
Repeater. Missing options retain one column, no extra sections, and no painting
or dividers. Duplication, parameter renaming, and copied API Client remapping
traverse all sections and nesting levels.

**Parameters** defines names, types, and defaults: text, number, boolean, or ISO
date text such as `2026-10-14`; null is accepted. Renaming updates draft bindings.
**Page setup** selects A4/Letter, orientation, and margins. Geometry uses
millimeters; font size and line width use PDF points.

Select **Line** and set **Orientation** to **Vertical** for a column divider.
Adjust **Height** for vertical length or **Width** for horizontal length.
Changing orientation swaps the frame dimensions within the available space.
Templates without a line orientation default to **Horizontal**.

## BarCode

Add **BarCode**, select **QR Code** in **Format**, and enter a URL under
**Content**. Set a square frame, for example 30 × 30 mm. Choose error correction
L, M, Q or H. Higher correction levels can make the symbol denser.
For a product label, choose **EAN-13** and enter `4006381333931`. **Use example**
replaces the fixed text with a sample for the selected format. Changing format
alone preserves the value and binding.

| Family              | Formats                                             |
| ------------------- | --------------------------------------------------- |
| Linear              | Code 128, Code 39, Code 93, Interleaved 2 of 5      |
| Retail and shipping | EAN-13, EAN-8, UPC-A, UPC-E, ITF-14, GS1-128        |
| Two-dimensional     | QR Code, Data Matrix, GS1 DataMatrix, PDF417, Aztec |

For one label per record, place BarCode in a Repeater and select a current row
field such as `/ean`. Supply identifiers as strings to retain leading zeros.
Parameters, API fields and page values also work. The canvas marks dynamic
previews **Sample**. PDF generation uses the resolved value and reports empty
or invalid input with the element name. Linear input is limited to 256 UTF-16
code units and other formats to 8,000. Individual encoders impose tighter limits.

BarCode always has a transparent background in the editor and PDF. **Ink** controls
the symbol and readable text color. The vector symbol fits its frame proportionally,
including padding. Bar height,
readable text size and padding are applied before scaling. Keep a clear margin
and dark ink on a light background. Check a printed sample with the intended
scanner at the final size.

## Generate from code

Execute API Client operations explicitly first. Generation snapshots successful
responses and parameters; it never executes or refreshes API Clients.
With `Title` (text) and `Period` (date) declared in the template:

```ts
await ApiClient1.Load.execute();
ReportBuilder1.Parameters.Set('Title', 'Active customers');
this.ReportBuilder1.Parameters.Set('Period', '2026-10-14');
ReportBuilder1.previewMode = 'modal';
ReportBuilder1.fileName = 'customers.pdf';
const result = await ReportBuilder1.Generate();
// result.blob: Blob; result.pageCount: number; result.fileName: string
```

`previewMode` supports `modal`, `new-tab`, and `download`, also per call:

```ts
await ReportBuilder1.Generate({ previewMode: 'download', fileName: 'customers.pdf' });
const result = await ReportBuilder1.GeneratePDF(); // Bytes without opening UI.
const bytes = await result.blob.arrayBuffer();
```

Call `Generate()` directly from user activation to open a new tab. Awaiting other
work first can trigger popup blocking. Runtime reserves the tab before PDF
creation. `ClosePreview()` closes the modal; closing/disposal releases object URLs
and resources.

Both generation methods accept an abort `signal` and per-call `parameters`.
`Parameters.Get(name)` reads values; `Parameters.Clear(name)` restores one default,
and `Parameters.Clear()` restores all. `OnGenerate` receives options and supports
synchronous `event.preventDefault()`. `OnSuccess` supplies `WebReportResult` in
`event.detail`; `OnError` supplies an `Error`. Errors also reject the promise.

## External templates and runtime replacement

`LoadTemplate()` accepts an HTTP(S) URL, `Blob`/`File`, `WebReportTemplate` object,
or JSON text. Validation precedes replacement; failures retain the current
template. The latest concurrent load wins. JSON is limited to 5 MiB; external URLs
are subject to CORS.

```ts
await ReportBuilder1.LoadTemplate('https://example.com/templates/customers.report.json');
ReportBuilder1.Parameters.SetValue('ExternalTitle', 'Active customers');
await ReportBuilder1.Generate();
```

`Set`/`Get` offer name/type completion from the IDE's saved template. For external
parameter names, use `SetValue(name, value)` and `GetValue(name)`, validated against
the loaded template at runtime. Existing values survive replacement only when
name and type match. `SaveTemplate()` returns JSON without replacing defaults
with transient parameter values.

Bindings use stable client/operation IDs. Portable templates can also use component
names for `apiClientId` and operation names for `operationId`. Generated code
registers both in page/reusable scope. External templates can bind explicitly:

```ts
ReportBuilder1.bindApiClient('Customers', ApiClient1);
```

Use absolute image URLs in hosted templates; relative paths resolve against the
application, not the template URL.

## Pagination and limits

PDFs are generated in-browser with bundled pdf-lib 1.17.1, without a CDN. Titles,
summary, and repeated rows respect printable space. A complete row, including
expanded nested lists, is never split across pages. Multicolumn row height uses
the tallest record. Headers, footers, and page counts follow final pagination.

Labels and fixed-height Memos report overflow if text exceeds the frame.
Increase height, reduce font size or use an auto-growing Memo. A top-level
Memo in Title, Detail or Summary can continue on another page at a line boundary.
Groups and Repeater records expand together and must each fit a printable page.
Page headers and footers must leave at least 10 mm for the body. Put fixed elements
above/below Repeaters; repeated elements belong in their child trees. Initial
Helvetica supports Western European characters; other scripts require additional
font support.

Limits are 16 nesting levels, 100,000 expanded records per band, and 10,000 pages.
External templates cannot execute scripts. HTTP results, generated PDFs, runtime
parameter values, and preview state do not persist in the Project Model.

## Existing verification tooling

`npm run smoke:report-builder` exercises PDF generation and report-window isolation
in real Electron. Browser suites `tests/report-builder.browser.test.ts` and
`tests/report-builder-editor.browser.test.ts` use `WEBRAD_BROWSER_PATH` for Chrome/
Chromium and cover compiled PDFs and visual editing.

`tests/report-repeater.browser.test.ts` covers nesting, parent/child fields,
appearance, native palette insertion, save/reopen, and the same template in
compiled Preview. Captures/PDF output use `out/report-builder-review/nested-*`.
Run validation only within the explicitly requested scope.
