export const WEB_MESSAGE_DIALOG_CSS = /* @__PURE__ */ `
.wr-message-dialog-host { display: none !important; }

.wr-message-dialog-shell {
  --wr-message-dialog-variant: #1d4ed8;
  --wr-message-dialog-icon-color: light-dark(#1d4ed8, #93c5fd);
  --wr-message-dialog-gap: clamp(12px, 4vw, 24px);
  box-sizing: border-box;
  container-type: inline-size;
  color: var(--wr-theme-text, light-dark(#172033, #e5eaf2));
  background: var(--wr-theme-surface, light-dark(#ffffff, #192334));
  border: 1px solid var(--wr-theme-border, light-dark(#dbe2ed, #39465d));
  border-radius: 20px;
  box-shadow: 0 24px 80px rgb(0 0 0 / .26), 0 8px 20px rgb(0 0 0 / .11);
  font: inherit;
  padding: 0;
  overflow: auto;
  overscroll-behavior: contain;
}

.wr-message-dialog-shell[data-variant='success'] {
  --wr-message-dialog-variant: #047857;
  --wr-message-dialog-icon-color: light-dark(#047857, #6ee7b7);
}
.wr-message-dialog-shell[data-variant='warning'] {
  --wr-message-dialog-variant: #92400e;
  --wr-message-dialog-icon-color: light-dark(#92400e, #fcd34d);
}
.wr-message-dialog-shell[data-variant='danger'] {
  --wr-message-dialog-variant: #b91c1c;
  --wr-message-dialog-icon-color: light-dark(#b91c1c, #fca5a5);
}

dialog.wr-message-dialog-shell {
  position: fixed;
  inset: 0;
  margin: auto;
  inline-size: var(--wr-message-dialog-width, 480px);
  min-inline-size: 0;
  max-inline-size: calc(100% - 2 * var(--wr-message-dialog-gap));
  max-block-size: calc(100vh - 2 * var(--wr-message-dialog-gap));
  max-block-size: calc(100dvh - 2 * var(--wr-message-dialog-gap));
}
dialog.wr-message-dialog-shell[open], .wr-message-dialog-preview {
  display: flex;
  flex-direction: column;
}
dialog.wr-message-dialog-shell[open] { animation: wr-message-dialog-enter .16s ease-out both; }
dialog.wr-message-dialog-shell::backdrop {
  background: var(--wr-message-dialog-backdrop, color-mix(in srgb, var(--wr-theme-overlay, #0f172a) 65%, transparent));
}
.wr-message-dialog-preview { position: relative; inline-size: 100%; }

.wr-message-dialog-body {
  display: flex;
  flex: 1 1 auto;
  align-items: flex-start;
  gap: 16px;
  min-block-size: 0;
  padding: clamp(16px, 6cqi, 28px);
  overflow: auto;
  overscroll-behavior: contain;
}
.wr-message-dialog-shell:has(> .wr-message-dialog-close) > .wr-message-dialog-body {
  padding-inline-end: clamp(52px, 13cqi, 64px);
}
.wr-message-dialog-icon {
  display: grid;
  place-items: center;
  flex: none;
  inline-size: 46px;
  block-size: 46px;
  border-radius: 14px;
  color: var(--wr-message-dialog-accent, var(--wr-message-dialog-icon-color));
  background: color-mix(in srgb, currentColor 13%, transparent);
}
.wr-message-dialog-icon svg { inline-size: 24px; block-size: 24px; }
.wr-message-dialog-copy { flex: 1; min-inline-size: 0; align-self: center; }
.wr-message-dialog-title {
  margin: 0 0 7px;
  color: inherit;
  font-size: 1.2em;
  font-weight: 650;
  line-height: 1.25;
  overflow-wrap: anywhere;
}
.wr-message-dialog-message { line-height: 1.55; overflow-wrap: anywhere; white-space: pre-wrap; }

.wr-message-dialog-actions {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  padding: 14px clamp(16px, 6cqi, 28px);
  border-block-start: 1px solid color-mix(in srgb, currentColor 12%, transparent);
  background: color-mix(in srgb, currentColor 3%, transparent);
}
.wr-message-dialog-button, .wr-message-dialog-close {
  box-sizing: border-box;
  border: 1px solid transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  transition: background-color .14s ease, border-color .14s ease;
}
.wr-message-dialog-button {
  min-inline-size: min(72px, 100%);
  max-inline-size: 100%;
  min-block-size: 40px;
  padding: 8px 14px;
  border-color: color-mix(in srgb, currentColor 22%, transparent);
  border-radius: 9px;
  background: transparent;
  overflow-wrap: anywhere;
  font-weight: 600;
}
.wr-message-dialog-button:hover, .wr-message-dialog-close:hover {
  background: color-mix(in srgb, currentColor 9%, transparent);
}
.wr-message-dialog-button[data-primary='true'] {
  color: var(--wr-message-dialog-accent-text, #ffffff);
  border-color: transparent;
  background: var(--wr-message-dialog-accent, var(--wr-message-dialog-variant));
}
.wr-message-dialog-button[data-primary='true']:hover {
  background: color-mix(in srgb, var(--wr-message-dialog-accent, var(--wr-message-dialog-variant)) 87%, #000);
}
.wr-message-dialog-close {
  position: absolute;
  inset-block-start: 12px;
  inset-inline-end: 12px;
  display: grid;
  place-items: center;
  padding: 0;
  inline-size: 34px;
  block-size: 34px;
  background: transparent;
  border-radius: 9px;
}
.wr-message-dialog-close svg { inline-size: 18px; block-size: 18px; }
.wr-message-dialog-button:focus-visible, .wr-message-dialog-close:focus-visible,
.wr-message-dialog-body:focus-visible {
  outline: 2px solid var(--wr-theme-focus, var(--wr-message-dialog-icon-color));
  outline-offset: 2px;
}
.wr-message-dialog-body:focus-visible { outline-offset: -3px; }

@container (max-width: 350px) {
  .wr-message-dialog-body { flex-direction: column; gap: 10px; }
  .wr-message-dialog-copy { align-self: stretch; }
  .wr-message-dialog-icon { inline-size: 38px; block-size: 38px; border-radius: 11px; }
  .wr-message-dialog-icon svg { inline-size: 21px; block-size: 21px; }
  .wr-message-dialog-button { flex: 1 1 calc(50% - 4px); min-block-size: 44px; }
  .wr-message-dialog-close { inline-size: 38px; block-size: 38px; }
}
@keyframes wr-message-dialog-enter {
  from { opacity: 0; transform: translateY(5px) scale(.985); }
  to { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  dialog.wr-message-dialog-shell[open] { animation: none; }
  .wr-message-dialog-button, .wr-message-dialog-close { transition: none; }
}
`.trim();
