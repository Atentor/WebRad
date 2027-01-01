import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/roboto/wght.css';
import '@fontsource-variable/roboto/wght-italic.css';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/inter/wght-italic.css';
import '@fontsource-variable/open-sans/wght.css';
import '@fontsource-variable/open-sans/wght-italic.css';
import '@fontsource/jetbrains-mono/300.css';
import '@fontsource/jetbrains-mono/300-italic.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/400-italic.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/500-italic.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/jetbrains-mono/600-italic.css';
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/jetbrains-mono/700-italic.css';
import { App } from './App';
import { loadStartupFonts } from './font-preferences';
import { applicationIconUrl } from './application-assets';
import './theme.css';
import './layout.css';
import './panels.css';
import './designer-chrome.css';
import './designer-placement.css';
import './workbench-ux.css';

const iconLink = document.createElement('link');
iconLink.rel = 'icon';
iconLink.type = 'image/svg+xml';
iconLink.href = applicationIconUrl;
iconLink.setAttribute('sizes', 'any');
document.head.append(iconLink);

const container = document.getElementById('root');
if (!container) {
  throw new Error('WebRAD renderer root was not found.');
}

const root = createRoot(container);
void loadStartupFonts().then((initialFonts) => {
  root.render(
    <StrictMode>
      <App initialFonts={initialFonts} />
    </StrictMode>,
  );
});
