import { promises as fs } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const destination = process.argv[2];

if (!destination) {
  throw new Error('Provide the output path for THIRD_PARTY_LICENSES.txt.');
}

const lock = JSON.parse(await fs.readFile(path.join(root, 'package-lock.json'), 'utf8'));

const packages = Object.entries(lock.packages)
  .filter(
    ([location, metadata]) =>
      location.startsWith('node_modules/') &&
      !metadata.link &&
      (!metadata.dev || location === 'node_modules/electron'),
  )
  .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));

const sections = [
  'WebRAD third-party licenses',
  'Original WebRAD code: MIT; see LICENSE.',
  'Installed production dependencies and Electron for this build.',
  'Electron/Chromium also retain their bundled LICENSE and LICENSES.chromium.html.',
  '',
];

const missingLicenses = [];

// Explicit upstream license fallbacks for packages that do not
// include their license text in the published npm distribution.
const licenseFallbacks = {
  '@tailwindcss/oxide-wasm32-wasi': {
    license: 'MIT',
    version: '4.3.5',
    file: path.join(root, 'node_modules', 'tailwindcss', 'LICENSE'),
  },
  '@napi-rs/wasm-runtime': {
    license: 'MIT',
    version: '1.2.2',
    file: path.join(root, 'licenses', 'NapiRS.txt'),
  },
  '@tybys/wasm-util': {
    license: 'MIT',
    version: '0.10.3',
    file: path.join(root, 'licenses', 'TybysWasmUtil-0.10.3.txt'),
  },
};

for (const [location, metadata] of packages) {
  const directory = path.join(root, location);

  let manifest;

  try {
    manifest = JSON.parse(await fs.readFile(path.join(directory, 'package.json'), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT' && metadata.optional) {
      continue;
    }

    throw error;
  }

  if (manifest.version !== metadata.version) {
    throw new Error(`Installed version differs from package-lock.json: ${location}`);
  }

  const packageIdentifier = `${manifest.name}@${manifest.version} (${location})`;

  const declaredLicense = manifest.license ?? metadata.license ?? 'See license text';

  const entries = await fs.readdir(directory, {
    withFileTypes: true,
  });

  const files = entries
    .filter(
      (entry) =>
        entry.isFile() &&
        /^(licen[cs]e|notice|copying|copyright|third[-_ ]?party)/i.test(entry.name),
    )
    .map((entry) => entry.name)
    .sort();

  const licensePaths = files.map((name) => path.join(directory, name));

  // esbuild platform binary packages share the upstream license.
  if (licensePaths.length === 0 && manifest.name.startsWith('@esbuild/')) {
    licensePaths.push(path.join(root, 'node_modules', 'esbuild', 'LICENSE.md'));
  }

  // libvips binary packages publish their licensing table in README.md.
  if (
    licensePaths.length === 0 &&
    manifest.name.startsWith('@img/sharp-libvips-') &&
    entries.some((entry) => entry.isFile() && entry.name === 'README.md')
  ) {
    const readmePath = path.join(directory, 'README.md');

    if (/^## Licensing\r?$/m.test(await fs.readFile(readmePath, 'utf8'))) {
      licensePaths.push(readmePath);
    }
  }

  // Apply explicit upstream license fallbacks.
  if (licensePaths.length === 0) {
    const fallback = Object.hasOwn(licenseFallbacks, manifest.name)
      ? licenseFallbacks[manifest.name]
      : undefined;

    if (fallback && fallback.license === declaredLicense && fallback.version === manifest.version) {
      licensePaths.push(fallback.file);
    }
  }

  // Record missing licenses instead of stopping at the first error.
  if (licensePaths.length === 0) {
    missingLicenses.push(`${packageIdentifier}: no license text found.`);

    continue;
  }

  const packageSections = [
    '='.repeat(72),
    `${manifest.name} ${manifest.version}`,
    `License: ${declaredLicense}`,
    '',
  ];

  let packageHasMissingLicense = false;

  for (const licensePath of licensePaths) {
    try {
      const licenseText = (await fs.readFile(licensePath, 'utf8')).replaceAll('\r\n', '\n').trim();

      if (licenseText.length === 0) {
        missingLicenses.push(`${packageIdentifier}: empty license file: ${licensePath}`);

        packageHasMissingLicense = true;
        continue;
      }

      packageSections.push(`--- ${path.basename(licensePath)} ---`, licenseText, '');
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }

      missingLicenses.push(`${packageIdentifier}: missing license file: ${licensePath}`);

      packageHasMissingLicense = true;
    }
  }

  if (!packageHasMissingLicense) {
    sections.push(...packageSections);
  }
}

// Never generate an incomplete third-party license document.
if (missingLicenses.length > 0) {
  throw new Error(
    `Missing ${missingLicenses.length} third-party license(s):\n\n` +
      missingLicenses.map((item) => ` - ${item}`).join('\n'),
  );
}

await fs.mkdir(path.dirname(path.resolve(destination)), {
  recursive: true,
});

await fs.writeFile(destination, `${sections.join('\n')}\n`, 'utf8');

process.stdout.write(`[WebRAD] Third-party licenses generated successfully: ${destination}\n`);
