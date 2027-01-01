import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { waitForSmokeProcess } from './smoke-process.mjs';
import { preserveMacOSSmokeDiagnostics } from './smoke-macos-diagnostics.mjs';

const packageMetadata = JSON.parse(await fs.readFile(path.resolve('package.json'), 'utf8'));
const productName = packageMetadata.productName;

if (typeof productName !== 'string' || productName.length === 0) {
  throw new Error('package.json must define a non-empty productName.');
}

const platformDirectory = `${productName}-${process.platform}-${process.arch}`;
const executableName = process.platform === 'win32' ? `${productName}.exe` : productName;
const packageDirectory = path.resolve('out', platformDirectory);
const executablePath =
  process.platform === 'darwin'
    ? path.join(packageDirectory, `${productName}.app`, 'Contents', 'MacOS', executableName)
    : path.join(packageDirectory, executableName);
const fixtureDirectory = path.resolve('examples', 'hello-webrad');
const resourceSmoke = process.argv.includes('--webrad-smoke-resources');
const packagesSmoke = process.argv.includes('--webrad-smoke-packages');
const deploySmoke = process.argv.includes('--webrad-smoke-deploy');
const updateSmoke = process.argv.includes('--webrad-smoke-updates');
const nativeBuildSmoke = process.argv.includes('--webrad-smoke-native-build');
const screenshotArgument = process.argv.find((value) =>
  value.startsWith('--webrad-smoke-screenshot='),
);
const focusedVariant = packagesSmoke
  ? 'packages'
  : updateSmoke
    ? 'updates'
    : nativeBuildSmoke
      ? 'native-build'
      : deploySmoke
        ? 'deploy'
        : resourceSmoke
          ? 'resources'
          : undefined;

async function preserveFailureDiagnostics(
  error,
  { logPath, projectDirectory, smokeVariant, temporaryRoot },
) {
  const screenshotDirectory = path.join(packageDirectory, 'node_modules', '.cache');
  const artifactRoot = path.resolve('artifacts', 'smoke', 'packaged', smokeVariant);
  await fs.mkdir(artifactRoot, { recursive: true });
  const destination = await fs.mkdtemp(path.join(artifactRoot, 'failure-'));
  await fs.writeFile(
    path.join(destination, 'failure.json'),
    `${JSON.stringify(
      {
        runner: 'packaged',
        variant: smokeVariant,
        platform: process.platform,
        arch: process.arch,
        executablePath,
        error: error instanceof Error ? error.stack : String(error),
      },
      null,
      2,
    )}\n`,
  );
  for (const [source, target] of [
    [logPath, path.join(destination, 'webrad-smoke.log')],
    [path.join(temporaryRoot, 'native-diagnostics'), path.join(destination, 'native-diagnostics')],
    [projectDirectory, path.join(destination, 'hello-webrad')],
    [screenshotDirectory, path.join(destination, 'screenshots')],
    ...(packagesSmoke
      ? [
          [
            path.join(packageDirectory, 'artifacts', 'smoke', 'packages'),
            path.join(destination, 'screenshots'),
          ],
        ]
      : []),
  ]) {
    await fs
      .cp(source, target, {
        recursive: true,
        filter: (entry) =>
          source !== screenshotDirectory ||
          entry === source ||
          /^webrad-.*\.png$/u.test(path.basename(entry)),
      })
      .catch((copyError) => {
        if (copyError.code !== 'ENOENT') throw copyError;
      });
  }
  process.stderr.write(`[IDE] Packaged smoke diagnostics preserved: ${destination}\n`);
}

const outputEntries = await fs.readdir(path.resolve('out'));
if (!outputEntries.includes(platformDirectory)) {
  throw new Error(`Packaged directory must use the exact product name: ${platformDirectory}.`);
}

const packageEntries = await fs.readdir(packageDirectory);
if (
  !packageEntries.includes(process.platform === 'darwin' ? `${productName}.app` : executableName)
) {
  throw new Error(`Packaged executable must use the exact product name: ${executableName}.`);
}

const integrationsEvidence = [
  'renderer Native Application settings passed',
  'renderer Project Settings draft protection and validation navigation passed',
  'renderer Native Build result target attribution passed',
  'renderer Native Build platform options passed:',
  'renderer Build Application destination passed:',
  'renderer Native Build requirements checklist passed:',
  'renderer Native Build CI export passed:',
  'renderer Floating Menu compiled anchors passed:',
  'renderer Floating Menu reopen passed: no stale highlight on same or different rows',
  'renderer API Client designer passed:',
  'renderer Data Grid request consent passed:',
  'renderer RestGO administrative layout passed:',
  'renderer RestGO published APIs layout passed:',
  'renderer RestGO API Client grouped import passed:',
  'renderer RestGO endpoint editor passed:',
  'renderer RestGO GraphQL operation editor passed:',
  'renderer API Client authorization passed:',
  'renderer API Client network diagnostics passed:',
  'renderer API Client response refresh passed:',
  'renderer API Client compiled authorization passed:',
  'renderer API Client body parameter hint passed',
  'renderer RestGO development login passed:',
  'renderer RestGO development connection passed:',
  'renderer RestGO API Client synchronization passed:',
  'renderer API Client browser passed:',
  'renderer Popup responsive layout passed:',
  'renderer Page Tabs responsive runtime passed:',
  'renderer Data Grid with viewport Toast passed:',
  'renderer Message Dialog compiled runtime passed:',
  'renderer nested responsive layout passed:',
  'renderer application themes runtime passed:',
  'renderer bare page members passed:',
];

function requiredEvidence(smokeVariant) {
  if (smokeVariant === 'integrations') return integrationsEvidence;

  return packagesSmoke
    ? [
        'renderer Packages install and Explorer passed',
        'renderer Packages dialog passed',
        'renderer Packages empty layout passed',
        'renderer Packages notebook layout passed',
        'renderer Packages native menu passed',
        'renderer Packages presented screenshots passed:',
        'renderer Packages Monaco passed',
        'renderer Packages Preview passed',
        'renderer Packages Debug passed: shared F9 storage,',
        'renderer Packages Web PWA passed',
        'renderer Packages lifecycle passed',
        'renderer Extension rollback passed:',
        'renderer Component packages passed',
        'renderer Extension store lifecycle passed:',
      ]
    : updateSmoke
      ? [
          'renderer update availability without download passed',
          'renderer update download and unsaved changes guard passed',
          'renderer update install action and restart feedback passed',
        ]
      : nativeBuildSmoke
        ? [
            'renderer Project build menu contract passed',
            'renderer Native Application settings passed',
            'renderer Project Settings draft protection and validation navigation passed',
            'renderer Native Build result target attribution passed',
            'renderer Native Build settings separation passed',
            'renderer Native Build platform options passed:',
            'renderer Build Application destination passed:',
            'renderer Native Build requirements checklist passed:',
            'renderer Native Build CI export passed:',
            ...(screenshotArgument === undefined
              ? []
              : [
                  'renderer Native Build responsive screenshots passed:',
                  'renderer Native Application visual layout passed:',
                  'renderer Native Build incompatible host screenshot passed:',
                ]),
          ]
        : deploySmoke
          ? [
              'renderer Deploy directory settings passed',
              'renderer PWA project settings passed',
              'renderer Deploy file progress passed:',
              'renderer Deploy hosting output passed:',
            ]
          : resourceSmoke
            ? [
                'renderer project Models and Units passed: focused native input, Select All, exact saved text',
                'renderer project asset import passed',
                'renderer project resources restore and F9 passed',
                'renderer project Explorer compact toolbar, folder collapse and search passed',
                'renderer empty Packages folder and install context menu passed',
                'renderer project Explorer duplication and persistence passed',
                'renderer project Explorer confirmed deletion and persistence passed',
                'renderer project Explorer keyboard, filtered results and inline rename passed: native selection and draft, duplicate-name rejection, stable renamed ID',
              ]
            : [
                'compiler passed:',
                'preview HTTP server passed',
                'preview renderer passed',
                'application icon resource passed:',
                'renderer loaded:',
                'renderer shell passed',
                'renderer Extensions navigation passed: activity bar, store, Tools and both templates',
                'renderer GitHub publisher navigation passed: My Extensions, account and publish controls',
                'renderer Welcome guidance passed:',
                'renderer empty Explorer passed:',
                'renderer Explorer toggle passed:',
                'renderer Menu draft protection passed:',
                'renderer Report Builder editing passed:',
                'renderer Report Builder layout passed: currency Label, aligned Memo and paginated preview',
                'renderer Report Builder vertical line passed:',
                'renderer Report Builder vertical fit passed: full height and Undo',
                'renderer Report Builder barcode passed:',
                'renderer Report Builder Repeater passed: responsive layout, fixed rows, striped preview and formatted Memo',
                'renderer Report Builder controls passed: title bar clearance, template actions, zoom, band labels and native Close',
                'renderer Page preview navigation passed:',
                'renderer Inspector contextual editing passed:',
                'renderer Styles theme scope passed:',
                'renderer Designer zoom and overflow passed: fit, actual size, Mobile width and Inspector, disabled fit and 50/75/100/125/150% on stretch',
                'renderer palette placement passed:',
                'renderer compact title bar passed: 32px, native controls clearance, menu and keyboard access',
                'renderer keyboard shortcuts passed: conflict, rebind, reopen and reset',
                'renderer Codex panel passed: native context, model and reasoning controls, suggestions, project context, draft recovery, connection settings, live transcript, visual preview and close',
                'renderer Codex large active document and canvas MCP image passed',
                'renderer Codex automatic focus, field update, image reuse, reviewed proposal reference and request usage passed',
                'renderer welcome project actions passed: New Project click',
                'renderer welcome Open Project action passed',
                'renderer workbench keyboard resizing passed',
                'renderer workbench pointer resizing passed:',
                'renderer workbench pointer release passed:',
                'renderer document view navigation passed: Nonvisual in the left sidebar',
                'renderer Builder sidebar passed:',
                'renderer application menu cleanup passed: Component absent',
                'renderer footer removal passed: full-height workbench',
                'renderer release notes passed: startup, version acknowledgement, Help and workspace tab',
                'renderer About WebRAD modal passed',
                'renderer New Project template chooser passed: blank and Aurora Workspace / all visual components / Default styles / vertical left sidebar / progress bars, rings and circles / visible user profile / Nonvisual and PokeAPI / RestGO account lifecycle / shared AuroraMenu / Aurora, Prism, Flat, WebRAD and YouTube Light/Dark themes / WebRAD square controls / theme-aware previews / visible creation actions / HTML example / Flat white and graphite surfaces, softer blue and 8px cards/buttons / Flat brighter blue hover / centered template buttons / all-theme Roboto 15px normal button text and 22px icons / Prism brighter hover / WebRAD pressed state / scroll-free templates, enlarged theme preview and theme combobox / YouTube rounded controls / Flat CRM swatches, style variants and Overview bindings / Vivid CRM swatches, style variants and Overview bindings',
                'renderer CRM buttons and icons passed: white Default Button and Icon Soft in both presets',
                'renderer Default Button hover passed: at least 9 CIE L* between base and hover in Light and Dark across both templates',
                'renderer shared Dark graphite surfaces passed: all eight presets and both templates',
                'renderer Aurora style library passed: editable variants and tutorial bindings',
                'renderer Designer Default Button hover passed:',
                'renderer Marketplace template chooser passed: palettes, white Default Button, product styles and tutorial bindings',
                'renderer application icon passed',
                'renderer project open passed',
                'renderer startup project passed:',
                'renderer system project open passed:',
                'renderer Page browser title Inspector and F9 passed:',
                'renderer Page parameters Inspector and F9 passed: all fields fit horizontally',
                'renderer Panel floating Inspector and F9 passed:',
                'renderer Timer Inspector and Interact passed:',
                'renderer File Download Inspector and Interact passed:',
                'renderer Aurora File Download example passed:',
                'renderer Aurora Message Dialog example passed:',
                'renderer Aurora Floating Menu example passed:',
                'renderer File Download compiled runtime passed:',
                'renderer Payments Inspector and Interact passed:',
                'renderer Payments compiled runtime passed:',
                'renderer Toast Inspector passed:',
                'renderer Message Dialog Inspector passed:',
                'renderer CRUD Toolbar Inspector passed:',
                'renderer Line Inspector and F9 passed:',
                'renderer Lucide Icons Inspector and F9 passed:',
                'renderer HTML Inspector and F9 passed:',
                'renderer Date Inspector and F9 passed: complete original page restored;',
                'renderer Edit mask Inspector and F9 passed: Max Length',
                'renderer Date popup field alignment passed:',
                'renderer HTML HTTPS embed projection passed:',
                'renderer component aspect ratios Inspector and F9 passed:',
                'renderer Menu Inspector and F9 passed: project scrollbar, Light/Dark switch configuration and local preview, persisted themeToggle, desktop/mobile application theme and focus, header icon opposite logo,',
                'renderer reusable Menu Interaction passed:',
                'renderer reusable creation dialog passed:',
                'renderer native Menu persistence passed:',
                'renderer native shared Menu Interaction passed:',
                'renderer Designer insertion feedback passed:',
                'renderer Menu icon geometry passed:',
                'renderer Menu reserved page space passed:',
                'renderer Menu search Enter passed:',
                'renderer Menu search focus passed: focused native Preview,',
                'renderer Menu configurator layout passed:',
                'renderer Menu subtree removal undo passed:',
                'renderer Menu mobile icon position passed:',
                'renderer project asset picker passed:',
                'renderer Menu RestGO user binding controls passed:',
                'renderer Menu RestGO privileges passed:',
                'renderer Menu user settings option passed:',
                'renderer Menu user settings language passed:',
                'renderer Menu account link URLs passed:',
                'renderer Menu profile icon-only interaction passed:',
                'renderer Menu canvas geometry passed:',
                'renderer Menu compiled viewports passed:',
                'renderer Menu horizontal flyouts passed:',
                'renderer Floating Menu configurator passed:',
                'renderer icon gallery canonical names passed:',
                'renderer IDE Lucide icons passed:',
                'renderer History routing F9 passed:',
                'renderer mandatory index page passed:',
                'renderer Page automatic routes passed:',
                'renderer mandatory 404 page passed:',
                'renderer RestGO workspace passed:',
                'renderer RestGO connection layout passed:',
                'renderer RestGO pending draft close protection passed',
                'renderer RestGO browser passed:',
                'renderer GraphQL Data Grid compiled runtime passed:',
                'renderer CORS origin passed:',
                'renderer RestGO iframe CORS passed:',
                'renderer RestGO page Interaction passed:',
                'renderer Login configuration and F9 passed: compact editor; Aurora appearance; compact template; project styles; mobile fields at least 16px type and 44px height;',
                'renderer Login Popup keyboard focus passed: native Tab enters the active modal;',
                'renderer Login authentication passed:',
                'renderer Login recovery passed:',
                'renderer Data Grid configuration passed: table palette icon;',
                'renderer Data Grid responsive columns passed:',
                'renderer Data Grid calculation Interaction passed:',
                'renderer Page Tabs configuration passed:',
                'renderer Repeating Group calculation Interaction passed:',
                'renderer Charts configuration passed: chart-no-axes-combined palette icon; eight chart types; computed plot styles;',
                'renderer Charts typography and title icon passed: native color input/change;',
                'renderer Charts fixed preview scrolling passed:',
                'renderer Charts presented screenshots passed:',
                'renderer Charts fixture restored:',
                'renderer unified themes Styles passed:',
                'renderer existing project theme switch passed:',
                'renderer Styles component search passed:',
                'renderer Styles presented screenshots passed:',
                'renderer Styles compact layout passed:',
                'renderer Styles property search passed:',
                'renderer Line style preview passed:',
                'renderer Toast style preview passed:',
                'renderer Message Dialog Styles preview passed:',
                'renderer Page Tabs style preview passed:',
                'renderer Edit label style preview passed:',
                'renderer UX Styles editing passed:',
                'renderer UX Designer editing passed:',
                'renderer Inspector rejected zero width and saved later edits',
                'renderer Inspector redo after rejected minimum width passed',
                'Popup drop opens its editor in Design',
                'Popup centered in visible canvas after scrolling and reopening',
                'Popup blocks canvas background focus and selection',
                'Popup locks and restores canvas scrolling',
                'Popup external close button and Escape restore page selection',
                'renderer Inspector color opacity passed: original color row, native picker, 50% canvas alpha, style reset and undo',
                'renderer UX resize targets passed:',
                'renderer last project restore passed',
                'renderer bottom dock passed',
                'renderer element tree selection passed:',
                'renderer element tree fixed reorder passed:',
                'renderer element tree column reorder passed:',
                'renderer element tree reparent passed:',
                'renderer Designer nested responsive layout passed:',
                'renderer Designer collapsed Button passed:',
                'renderer Designer selection tree reveal passed:',
                'renderer Designer overflow recovery passed:',
                'renderer Label text wrap Inspector passed:',
                'renderer responsive viewport passed:',
                'square canvas corners',
                'renderer Designer toolbar removal passed:',
                'renderer bug report and documentation browser links passed',
                'renderer Monaco passed',
                'renderer font preferences passed: bundled Roboto Variable, preview, separate IDE and Monaco sizes, title bar menu fonts where supported, profile and reset',
                'renderer project search passed: regex, Designer selection, event and Monaco range, single menu and user content, centered dialog',
                'renderer Monaco nonintrusive Problems passed',
                'renderer Monaco TypeScript highlight passed:',
                'renderer Monaco autocomplete passed:',
                'renderer Monaco component members passed:',
                'renderer Monaco caret alignment passed:',
                'renderer Monaco context Enter passed:',
                'renderer empty event save cleanup passed:',
                'renderer typed Interaction authoring passed:',
                'renderer Inspector visual polish passed: readable rows, bounded layout, paired dimensions, sections, descriptions, search and handler actions',
                'renderer typed Interaction Preview passed:',
                'renderer Monaco workspace state passed:',
                'renderer Monaco workspace restored view:',
                'renderer Monaco Find tooltip passed: visible above the editor, aligned replacement controls',
                'renderer Monaco event navigation passed:',
                'renderer F9 preview passed: Olá Ada',
                'renderer Designer/Preview button style parity passed / page available width / centered button content / 8px button corners / normal button text',
                'renderer Preview isolation passed: native project partition,',
                'renderer Preview viewports passed: live dimensions, corner drag and rotation,',
                'renderer Preview route address synchronization passed',
                'renderer Preview browser actions passed:',
                'renderer Preview build error recovery passed: diagnostics, Stop, source navigation, restored authored source and isolated document dirty indicators, alternate Save Project shortcut',
                'renderer modal Preview and Stop passed:',
              ];
}

async function runPackagedSmoke(smokeVariant) {
  const temporaryRoot = await fs.realpath(
    await fs.mkdtemp(path.join(os.tmpdir(), 'webrad-packaged-smoke-')),
  );
  const logPath = path.join(temporaryRoot, 'webrad-smoke.log');
  const projectDirectory = path.join(temporaryRoot, 'hello-webrad');
  const projectPath = path.join(projectDirectory, 'HelloWebRad.wrproj');
  try {
    await fs.access(executablePath);
    await fs.cp(fixtureDirectory, projectDirectory, { recursive: true });
    const child = spawn(
      executablePath,
      [
        '--webrad-smoke',
        '--webrad-smoke-auto-exit',
        `--webrad-smoke-log=${logPath}`,
        `--user-data-dir=${path.join(temporaryRoot, 'chromium')}`,
        ...(smokeVariant === 'standard' ? ['--webrad-smoke-packaged=ide'] : []),
        ...(smokeVariant === 'integrations' ? ['--webrad-smoke-packaged=integrations'] : []),
        ...(updateSmoke ? ['--webrad-smoke-updates'] : []),
        ...(packagesSmoke ? ['--webrad-smoke-packages'] : []),
        ...(nativeBuildSmoke ? ['--webrad-smoke-native-build'] : []),
        ...(resourceSmoke || deploySmoke
          ? [deploySmoke ? '--webrad-smoke-deploy' : '--webrad-smoke-resources']
          : []),
        `--webrad-smoke-project=${projectPath}`,
        ...(screenshotArgument === undefined ? [] : [screenshotArgument]),
      ],
      {
        cwd: packageDirectory,
        stdio: 'inherit',
        windowsHide: true,
        detached: process.platform !== 'win32',
      },
    );

    const { exitCode, timedOut, terminationError } = await waitForSmokeProcess(child, {
      logPath,
      timeoutMilliseconds: 240_000,
      processGroup: process.platform !== 'win32',
    });
    const timeoutDetails =
      (timedOut === undefined
        ? ''
        : `; timed out after ${String(timedOut.milliseconds)}ms; last progress: ${timedOut.lastProgress}`) +
      (terminationError === undefined ? '' : `; process cleanup failed: ${terminationError}`);

    const log = await fs.readFile(logPath, 'utf8').catch((error) => {
      if (error.code !== 'ENOENT') throw error;
      throw new Error(
        `Packaged smoke failed before creating its log (exit ${String(exitCode)}${timeoutDetails}; expected ${logPath}). Check the Electron startup output above. On Linux, chrome-sandbox must be owned by root and have mode 4755.`,
        { cause: error },
      );
    });
    const missingEvidence = [
      ...requiredEvidence(smokeVariant),
      'renderer workbench ready',
      'renderer workflow completed',
    ].filter((entry) => !log.includes(entry));

    if (
      exitCode !== 0 ||
      timedOut !== undefined ||
      terminationError !== undefined ||
      missingEvidence.length > 0
    ) {
      throw new Error(
        `Packaged smoke failed (exit ${String(exitCode)}${timeoutDetails}; missing ${missingEvidence.join(', ') || 'nothing'}).\n${log}`,
      );
    }

    await preserveMacOSSmokeDiagnostics(
      logPath,
      path.resolve('artifacts', 'smoke', 'packaged', smokeVariant),
    );
    if (packagesSmoke) {
      await fs.cp(
        path.join(packageDirectory, 'artifacts', 'smoke', 'packages', String(child.pid)),
        path.resolve('artifacts', 'smoke', 'packaged', 'packages', String(child.pid)),
        { recursive: true },
      );
    }
    process.stdout.write(log);
  } catch (error) {
    await preserveFailureDiagnostics(error, {
      logPath,
      projectDirectory,
      smokeVariant,
      temporaryRoot,
    }).catch((diagnosticError) => {
      process.stderr.write(
        `[IDE] Could not preserve packaged smoke diagnostics: ${diagnosticError}\n`,
      );
    });
    throw error;
  } finally {
    await fs.rm(temporaryRoot, { recursive: true, force: true });
  }
}

if (focusedVariant === undefined) {
  await runPackagedSmoke('standard');
  await runPackagedSmoke('integrations');
} else {
  await runPackagedSmoke(focusedVariant);
}
