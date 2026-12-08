import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { ForgeConfig } from '@electron-forge/shared-types';
import { promises as fs, readFileSync } from 'node:fs';
import path from 'node:path';
import { FuseV1Options, FuseVersion } from '@electron/fuses';
import { MakerDeb } from '@electron-forge/maker-deb';
import { MakerRpm } from '@electron-forge/maker-rpm';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { MakerZIP } from '@electron-forge/maker-zip';
import { FusesPlugin } from '@electron-forge/plugin-fuses';
import { VitePlugin } from '@electron-forge/plugin-vite';

const iconBasePath = path.resolve('Icon');
const iconIcoPath = path.resolve('Icon.ico');
const iconPngPath = path.resolve('Icon.png');
const jetBrainsMonoLicensePath = path.resolve('licenses', 'JetBrainsMono-OFL.txt');
const projectTypeId = 'com.atentor.webrad.project';
const projectMimeType = 'application/x-webrad-project';
const linuxAssociationScript = path.resolve('scripts', 'linux-project-association.sh');
const linuxProjectOptions = {
  mimeType: [projectMimeType],
  desktopTemplate: path.resolve('scripts', 'linux-webrad.desktop.ejs'),
};
const rpmProjectOptions = {
  ...linuxProjectOptions,
  scripts: { post: linuxAssociationScript, postun: linuxAssociationScript },
};

const productionNodeModulesPath = path.resolve('node_modules');
// Electron ships checksums for its own version; retain SHA-256 verification
// without fetching SHASUMS256.txt again when Forge packages a cached archive.
const electronChecksums = JSON.parse(
  readFileSync(path.join(productionNodeModulesPath, 'electron', 'checksums.json'), 'utf8'),
) as Record<string, string>;

function packageDirectory(packageName: string): string {
  return path.join(productionNodeModulesPath, ...packageName.split('/'));
}

async function copyNativeRuntimeDependencies(buildPath: string): Promise<void> {
  const pending = ['@tailwindcss/postcss', 'postcss', 'sharp'];
  const copied = new Set<string>();

  while (pending.length > 0) {
    const packageName = pending.pop();
    if (packageName === undefined || copied.has(packageName)) continue;

    const source = packageDirectory(packageName);

    try {
      const manifest = JSON.parse(await fs.readFile(path.join(source, 'package.json'), 'utf8')) as {
        readonly dependencies?: Readonly<Record<string, string>>;
        readonly optionalDependencies?: Readonly<Record<string, string>>;
      };

      const target = path.join(buildPath, 'node_modules', ...packageName.split('/'));

      const preserveBundledDependencies = packageName === '@tailwindcss/oxide-wasm32-wasi';

      await fs.mkdir(path.dirname(target), { recursive: true });

      await fs.cp(source, target, {
        recursive: true,
        dereference: true,
        filter: (candidate) =>
          preserveBundledDependencies || !candidate.startsWith(path.join(source, 'node_modules')),
      });

      copied.add(packageName);

      for (const dependency of Object.keys(manifest.dependencies ?? {})) {
        if (preserveBundledDependencies) {
          try {
            await fs.access(
              path.join(source, 'node_modules', ...dependency.split('/'), 'package.json'),
            );

            // Already copied with the bundled package.
            continue;
          } catch {
            // Resolve from the root node_modules instead.
          }
        }

        pending.push(dependency);
      }

      for (const optionalPackage of Object.keys(manifest.optionalDependencies ?? {})) {
        try {
          await fs.access(packageDirectory(optionalPackage));
          pending.push(optionalPackage);
        } catch {
          // Platform-specific optional packages are omitted.
        }
      }
    } catch (error) {
      throw new Error(`Unable to package runtime dependency "${packageName}": ${String(error)}`, {
        cause: error,
      });
    }
  }
}

const config: ForgeConfig = {
  packagerConfig: {
    appBundleId: 'com.atentor.webrad',
    extendInfo: {
      CFBundleIconFile: 'Icon.icns',
      CFBundleDocumentTypes: [
        {
          CFBundleTypeName: 'WebRAD Project',
          CFBundleTypeRole: 'Editor',
          CFBundleTypeIconFile: 'Icon.icns',
          LSHandlerRank: 'Owner',
          LSItemContentTypes: [projectTypeId],
        },
      ],
      UTExportedTypeDeclarations: [
        {
          UTTypeIdentifier: projectTypeId,
          UTTypeDescription: 'WebRAD Project',
          UTTypeConformsTo: ['public.json', 'public.content'],
          UTTypeIconFile: 'Icon.icns',
          UTTypeTagSpecification: {
            'public.filename-extension': ['wrproj'],
            'public.mime-type': [projectMimeType],
          },
        },
      ],
    },
    download: { checksums: electronChecksums },
    ...(process.platform === 'darwin' && process.env.WEBRAD_MAC_SIGNED === 'true'
      ? {
          osxSign: {
            identity: process.env.APPLE_SIGNING_IDENTITY,
            keychain: process.env.WEBRAD_MAC_KEYCHAIN,
            optionsForFile: () => ({
              hardenedRuntime: true,
              entitlements: path.resolve('scripts', 'macos-entitlements.plist'),
            }),
          },
          osxNotarize: {
            appleId: process.env.APPLE_ID!,
            appleIdPassword: process.env.APPLE_APP_SPECIFIC_PASSWORD!,
            teamId: process.env.APPLE_TEAM_ID!,
          },
        }
      : {}),
    asar: { unpack: '{**/*.node,**/node_modules/@img/**/*}' },
    icon: iconBasePath,
    extraResource: [
      path.resolve('LICENSE'),
      path.resolve('THIRD_PARTY_NOTICES.md'),
      iconIcoPath,
      iconPngPath,
      ...(process.platform === 'linux' ? [path.resolve('scripts', 'webrad-project.xml')] : []),
      jetBrainsMonoLicensePath,
      path.resolve('node_modules', 'esbuild'),
      path.resolve('node_modules', '@esbuild', `${process.platform}-${process.arch}`),
      path.resolve('node_modules', 'typescript'),
    ],
  },
  rebuildConfig: {},
  hooks: {
    packageAfterPrune: async (_forgeConfig, buildPath) => {
      await copyNativeRuntimeDependencies(buildPath);
      await promisify(execFile)(process.execPath, [
        path.resolve('scripts/generate-third-party-notices.mjs'),
        path.join(buildPath, 'THIRD_PARTY_LICENSES.txt'),
      ]);
    },
  },
  makers: [
    new MakerSquirrel({
      authors: 'WebRAD',
      setupExe: 'WebRAD-Dev Setup.exe',
      setupIcon: iconIcoPath,
      nuspecTemplate: path.resolve('scripts', 'windows-installer.nuspectemplate'),
    }),
    new MakerZIP({}, ['darwin']),
    new MakerDeb({
      options: {
        ...linuxProjectOptions,
        depends: ['shared-mime-info', 'desktop-file-utils'],
        scripts: { postinst: linuxAssociationScript, postrm: linuxAssociationScript },
        name: 'webrad',
        productName: 'WebRad',
        bin: 'WebRad',
        icon: iconPngPath,
        homepage: 'https://webrad.atentor.com',
        maintainer: 'Atentor',
        categories: ['Development'],
      },
    }),
    new MakerRpm({
      options: {
        ...rpmProjectOptions,
        requires: ['shared-mime-info', 'desktop-file-utils'],
        name: 'webrad',
        productName: 'WebRad',
        bin: 'WebRad',
        icon: iconPngPath,
        homepage: 'https://webrad.atentor.com',
        license: 'MIT',
        categories: ['Development'],
      },
    }),
  ],
  plugins: [
    new VitePlugin({
      build: [
        {
          entry: 'apps/ide/main/main.ts',
          config: 'vite.main.config.ts',
          target: 'main',
        },
        {
          entry: 'apps/ide/preload/preload.ts',
          config: 'vite.preload.config.ts',
          target: 'preload',
        },
        {
          entry: 'apps/ide/main/compiler-process.ts',
          config: 'vite.main.config.ts',
          target: 'main',
        },
      ],
      renderer: [
        {
          name: 'main_window',
          config: 'vite.renderer.config.ts',
        },
      ],
    }),
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};

export default config;
