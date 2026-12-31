import { createContext, useContext, useLayoutEffect, useMemo, useState } from 'react';
import { defaultFonts, type FontPreferences } from '../../shared/font-preferences';

export const EditorFontContext = createContext(defaultFonts.editor);

const bundledFaces: ReadonlyMap<string, string> = new Map([
  ['Roboto', 'Roboto Variable'],
  ['Inter', 'Inter Variable'],
  ['Open Sans', 'Open Sans Variable'],
]);

export function generalFontFamily(family: string): string {
  // Designer styles register "Roboto" asynchronously in the same document.
  // Use the shell's bundled face for both Default and explicit Roboto.
  if (!family || family === 'Default') family = 'Roboto';
  if (family === 'System') return 'system-ui, sans-serif';
  return `'${bundledFaces.get(family) ?? family}', system-ui, sans-serif`;
}

export function editorFontOptions(font: FontPreferences['editor'], defaultSize = 13) {
  return {
    fontFamily:
      !font.family || font.family === 'Monospace' ? 'monospace' : `'${font.family}', monospace`,
    fontWeight: String(font.weight),
    fontSize: font.size ?? defaultSize,
    fontLigatures: font.ligatures,
    lineHeight: font.size === null ? 20 : Math.round((font.size * 20) / 13),
  };
}

export function useEditorFont(defaultSize = 13) {
  const font = useContext(EditorFontContext);
  return useMemo(() => editorFontOptions(font, defaultSize), [font, defaultSize]);
}

export async function loadStartupFonts(): Promise<FontPreferences> {
  let fonts = defaultFonts;
  try {
    fonts = await window.webrad.commands.loadFonts();
  } catch (error) {
    console.error('[IDE] Could not load font preferences.', error);
  }

  // Wait for the selected web fonts too, since font-display: swap can otherwise
  // show a fallback even when the profile is available before the first render.
  const { general } = fonts;
  const editor = editorFontOptions(fonts.editor);
  await Promise.all(
    [
      `${general.weight} ${general.size ?? 13}px ${generalFontFamily(general.family)}`,
      `${editor.fontWeight} ${editor.fontSize}px ${editor.fontFamily}`,
    ].map(async (face) => {
      try {
        await document.fonts.load(face, 'WebRAD ação 0123');
      } catch (error) {
        console.warn('[IDE] Could not preload font.', face, error);
      }
    }),
  );
  return fonts;
}

export function useFontPreferences(initialFonts: FontPreferences) {
  const [fonts, setFonts] = useState(initialFonts);
  const general = fonts.general;
  useLayoutEffect(() => {
    const style = document.documentElement.style;
    style.setProperty('--wr-font-ui', generalFontFamily(general.family));
    if (general.size !== null) {
      style.setProperty('--wr-font-size-ui', `${general.size}px`);
      style.setProperty('--wr-ui-size-offset', `${general.size - 12}px`);
    }
    style.setProperty('--wr-ui-weight', String(general.weight));
    return () => {
      style.removeProperty('--wr-font-ui');
      style.removeProperty('--wr-font-size-ui');
      style.removeProperty('--wr-ui-size-offset');
      style.removeProperty('--wr-ui-weight');
    };
  }, [general]);
  return { fonts, setFonts };
}
