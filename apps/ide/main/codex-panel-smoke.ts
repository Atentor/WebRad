import type { BrowserWindow } from 'electron';
import path from 'node:path';
import { writeFile } from 'node:fs/promises';
import { armCodexPanelStreamFixture } from './codex-panel-stream-fixture';
import { capturePresentedSmokePage } from './smoke-capture';

/** Real panel interactions; no login or paid inference is performed by a smoke. */
export async function runCodexPanelSmoke(
  window: BrowserWindow,
  screenshotPath?: string,
): Promise<void> {
  const deadline = Date.now() + 90_000;

  const waitFor = async (expression: string, timeout: number = 15_000): Promise<void> => {
    const stepDeadline = Math.min(Date.now() + timeout, deadline);

    while (Date.now() < stepDeadline) {
      if ((await window.webContents.executeJavaScript(expression, true)) === true) return;

      await new Promise<void>((resolve) => setTimeout(resolve, 40));
    }

    throw new Error(
      `Codex panel did not reach its expected UI state.\nFailed condition: ${expression}`,
    );
  };
  await window.webContents.executeJavaScript(
    `document.querySelector('button[aria-label="Codex assistant"]').click()`,
    true,
  );
  try {
    await waitFor(`(() => {
      const panel = document.querySelector('.wr-codex-panel');
      const prompt = panel?.querySelector('textarea[aria-label="Message Codex"]');
      const model = panel?.querySelector('select[aria-label="Codex model"]');
      const effort = panel?.querySelector('select[aria-label="Reasoning effort"]');
      const send = panel?.querySelector('button[aria-label="Send to Codex"]');
      const button = document.querySelector('button[aria-label="Codex assistant"]');
      const integration = document.querySelector('button[aria-label="RestGo integration"]');
      const spacer = document.querySelector('.wr-activity-bar > .wr-activity-spacer');
      if (!(panel instanceof HTMLElement && prompt instanceof HTMLTextAreaElement &&
          model instanceof HTMLSelectElement && effort instanceof HTMLSelectElement &&
          send instanceof HTMLButtonElement && button instanceof HTMLButtonElement)) return false;
      const bounds = panel.getBoundingClientRect();
      const inUpperGroup = integration instanceof HTMLButtonElement && spacer instanceof HTMLElement &&
        integration.nextElementSibling === button && button.nextElementSibling === spacer &&
        button.getBoundingClientRect().top >= integration.getBoundingClientRect().bottom &&
        button.getBoundingClientRect().bottom <= spacer.getBoundingClientRect().top;
      const promptBounds = prompt.getBoundingClientRect();
      const composer = panel.querySelector('.wr-codex-composer');
      const suggestion = panel.querySelector('.wr-codex-suggestions button');
      const minimalChrome = composer instanceof HTMLElement && suggestion instanceof HTMLButtonElement &&
        getComputedStyle(composer).borderRadius === '8px' &&
        getComputedStyle(suggestion).borderTopWidth === '0px' &&
        panel.querySelector('.wr-codex-title svg')?.getAttribute('data-brand-icon') === 'openai';
      const usage = panel.querySelector('[aria-label="Codex usage limits"]');
      const usageVisible = usage instanceof HTMLElement && usage.getBoundingClientRect().height > 0 &&
        usage.querySelectorAll('.wr-codex-usage-track').length === 2 &&
        usage.querySelector('.wr-codex-usage-window small') === null &&
        usage.getBoundingClientRect().bottom <= bounds.bottom;
      const header = panel.querySelector('.wr-codex-header');
      const tabs = document.querySelector('.wr-view-tabs');
      const aligned = header instanceof HTMLElement && tabs instanceof HTMLElement &&
        Math.abs(header.getBoundingClientRect().bottom - tabs.getBoundingClientRect().bottom) <= 1;
      const allowedModels = [...model.options].every((option) =>
        !option.value || /^gpt-6\\.(?:1-(?:terra|sol)|2-(?:sol|astra))(?:$|-)/i.test(option.value));
      return button.getAttribute('aria-pressed') === 'true' && send.disabled &&
        allowedModels && aligned && usageVisible && inUpperGroup && minimalChrome &&
        button.querySelector('svg')?.getAttribute('data-brand-icon') === 'openai' &&
        button.querySelector('svg')?.getAttribute('viewBox') === '1.5 1.5 13 13' &&
        panel.querySelectorAll('.wr-codex-suggestions button').length === 3 &&
        bounds.width >= 220 && bounds.height > 200 &&
        promptBounds.left >= bounds.left && promptBounds.right <= bounds.right &&
        promptBounds.top >= bounds.top && promptBounds.bottom <= bounds.bottom;
    })()`);
    await window.webContents.executeJavaScript(
      `document.querySelector('.wr-codex-suggestions button').click()`,
      true,
    );
    await waitFor(`(() => {
      const prompt = document.querySelector('.wr-codex-panel textarea');
      return prompt instanceof HTMLTextAreaElement && prompt.value.includes('registration form');
    })()`);
    await waitFor(`document.querySelector('.wr-codex-project-context') === null`);
    await window.webContents.executeJavaScript(
      `document.querySelector('button[aria-label="Close Codex"]').click()`,
      true,
    );
    await waitFor(`document.querySelector('.wr-codex-panel') === null`);
    await window.webContents.executeJavaScript(
      `document.querySelector('button[aria-label="Codex assistant"]').click()`,
      true,
    );
    await waitFor(`(() => {
      const prompt = document.querySelector('.wr-codex-panel textarea');
      return prompt instanceof HTMLTextAreaElement && prompt.value.includes('registration form');
    })()`);
    // Observe the real disk-backed draft before reloading the renderer.
    await waitFor(`(async () => {
      const groups = Object.values(await window.webrad.codex.readHistory());
      return groups.some(group => group.chats.some(chat => chat.draft.includes('registration form')));
    })()`);
    await new Promise<void>((resolve) => {
      window.webContents.once('did-finish-load', () => resolve());
      window.webContents.reload();
    });
    await waitFor(`document.querySelector('button[aria-label="Codex assistant"]') !== null`);
    await window.webContents.executeJavaScript(
      `document.querySelector('button[aria-label="Codex assistant"]').click()`,
      true,
    );
    await waitFor(
      `document.querySelector('.wr-codex-panel textarea')?.value.includes('registration form') === true`,
    );
    await window.webContents.executeJavaScript(
      `document.querySelector('button[aria-label="New Codex conversation"]').click()`,
      true,
    );
    await waitFor(`(() => {
      const prompt = document.querySelector('.wr-codex-panel textarea');
      const send = document.querySelector('.wr-codex-panel button[aria-label="Send to Codex"]');
      return prompt instanceof HTMLTextAreaElement && prompt.value === '' &&
        send instanceof HTMLButtonElement && send.disabled;
    })()`);
    await window.webContents.executeJavaScript(
      `document.querySelector('button[aria-label="Codex conversation history"]').click()`,
      true,
    );
    await waitFor(`(() => {
      const chats = document.querySelectorAll('.wr-codex-chat-row > button:first-child');
      return chats.length === 2 && [...chats].some((chat) => chat.textContent.includes('registration form')) &&
        document.querySelector('button[aria-label="Codex conversation history"] svg')?.getAttribute('data-lucide-icon') === 'messages-square' &&
        document.querySelector('.wr-codex-chat-row button[title="Delete conversation"] svg')?.getAttribute('data-lucide-icon') === 'trash';
    })()`);
    await window.webContents.executeJavaScript(
      `(() => {
      const chat = [...document.querySelectorAll('.wr-codex-chat-row > button:first-child')].find((item) => item.textContent.includes('registration form'));
      chat.click();
    })()`,
      true,
    );
    await waitFor(
      `document.querySelector('.wr-codex-panel textarea')?.value.includes('registration form') === true`,
    );
    await window.webContents.executeJavaScript(
      `document.querySelector('button[aria-label="New Codex conversation"]').click()`,
      true,
    );
    await window.webContents.executeJavaScript(
      `document.querySelector('button[aria-label="Codex connection settings"]').click()`,
      true,
    );
    await waitFor(`document.querySelector('.wr-codex-settings') !== null`);
    if (screenshotPath) {
      const image = await capturePresentedSmokePage(
        window,
        Math.min(Date.now() + 15_000, deadline),
        'Codex panel',
      );
      await writeFile(
        path.join(path.dirname(screenshotPath), 'webrad-codex-panel.png'),
        image.toPNG(),
      );
    }
    const stream = armCodexPanelStreamFixture(window.webContents.id);
    try {
      await window.webContents.executeJavaScript(
        `(() => {
          const settings = document.querySelector('.wr-codex-settings');
          [...settings.querySelectorAll('button')].find((button) => button.textContent.trim() === 'Refresh').click();
          document.querySelector('button[aria-label="Codex connection settings"]').click();
          document.querySelector('.wr-codex-suggestions button').click();
        })()`,
        true,
      );
      await waitFor(
        `document.querySelector('button[aria-label="Send to Codex"]')?.disabled === false`,
      );
      await window.webContents.executeJavaScript(
        `document.querySelector('button[aria-label="Send to Codex"]').click()`,
        true,
      );
      await waitFor(`(() => {
        const live = document.querySelector('.wr-codex-activity');
        return live?.querySelector('[data-kind="reasoning"] p')?.textContent === 'Inspecting the project' &&
          live.querySelector('[data-kind="commentary"]') === null &&
          document.querySelector('button[aria-label="Stop Codex"]') !== null;
      })()`);
      stream.extend();
      await waitFor(`(() => {
        const live = document.querySelector('.wr-codex-activity');
        return live?.querySelector('[data-kind="reasoning"] p')?.textContent === 'Inspecting the project and existing styles.' &&
          live.querySelector('[data-kind="commentary"] p')?.textContent === 'I found a compatible style.' &&
          live.querySelector('[data-kind="draft"] p')?.textContent === 'The proposal is ready.' &&
          live.querySelector('[data-kind="draft"] .wr-codex-live-cursor') !== null;
      })()`);
      if (screenshotPath) {
        const image = await capturePresentedSmokePage(
          window,
          Math.min(Date.now() + 15_000, deadline),
          'Codex live transcript',
        );
        await writeFile(
          path.join(path.dirname(screenshotPath), 'webrad-codex-live.png'),
          image.toPNG(),
        );
      }
      stream.finish();
      await waitFor(`document.querySelector('.wr-codex-activity') === null &&
        document.querySelector('.wr-codex-message.is-assistant > p')?.textContent === 'The proposal is ready.'`);
      await window.webContents.executeJavaScript(
        `document.querySelector('.wr-codex-message-activity > summary').click()`,
        true,
      );
      await waitFor(`(() => {
        const details = document.querySelector('.wr-codex-message-activity[open]');
        return details?.querySelector('[data-kind="reasoning"] p')?.textContent === 'Inspecting the project and existing styles.' &&
          details.querySelector('[data-kind="commentary"] p')?.textContent === 'I found a compatible style.' &&
          details.querySelector('[data-kind="draft"]') === null;
      })()`);
      await waitFor(`(() => {
        const controls = [...document.querySelectorAll('.wr-codex-review-actions button')];
        return controls.find((button) => button.textContent.trim() === 'Apply changes')?.disabled === true &&
          controls.find((button) => button.textContent.trim() === 'Preview changes')?.disabled === false;
      })()`);
      await window.webContents.executeJavaScript(
        `[...document.querySelectorAll('.wr-codex-review-actions button')]
          .find((button) => button.textContent.trim() === 'Preview changes').click()`,
        true,
      );
      await waitFor(`(() => {
        const preview = document.querySelector('.wr-codex-proposal-preview[open]');
        const proposed = preview?.querySelector('.wr-designer-page-content');
        const editor = document.querySelector('.wr-ide-modal-host .wr-designer-page-content');
        return proposed?.textContent.includes('Codex preview smoke label') === true &&
          editor?.textContent.includes('Codex preview smoke label') === false;
      })()`);
      // The proposal is acknowledged on an animation frame while Proposed is mounted.
      // Wait for that acknowledgement before switching versions or closing the dialog.
      await waitFor(`document.querySelector('.wr-codex-proposal-preview[open]') !== null &&
        [...document.querySelectorAll('.wr-codex-review-actions button')]
          .find((button) => button.textContent.trim() === 'Apply changes')?.disabled === false`);
      if (screenshotPath) {
        const image = await capturePresentedSmokePage(
          window,
          Math.min(Date.now() + 15_000, deadline),
          'Codex visual preview',
        );
        await writeFile(
          path.join(path.dirname(screenshotPath), 'webrad-codex-preview.png'),
          image.toPNG(),
        );
      }
      await window.webContents.executeJavaScript(
        `[...document.querySelectorAll('.wr-codex-proposal-preview [aria-label="Preview version"] button')]
          .find((button) => button.textContent.trim() === 'Current').click()`,
        true,
      );
      await waitFor(`(() => {
        const preview = document.querySelector('.wr-codex-proposal-preview[open]');
        return preview?.querySelector('[aria-pressed="true"]')?.textContent.trim() === 'Current' &&
          preview.querySelector('.wr-designer-page-content')?.textContent.includes('Codex preview smoke label') === false;
      })()`);
      await window.webContents.executeJavaScript(
        `document.querySelector('button[aria-label="Close Codex preview"]').click()`,
        true,
      );
      await waitFor(`document.querySelector('.wr-codex-proposal-preview') === null &&
        [...document.querySelectorAll('.wr-codex-review-actions button')]
          .find((button) => button.textContent.trim() === 'Apply changes')?.disabled === false &&
        document.querySelector('.wr-ide-modal-host .wr-designer-page-content')?.textContent.includes('Codex preview smoke label') === false`);
    } finally {
      await window.webContents.executeJavaScript(
        `document.querySelector('button[aria-label="Close Codex preview"]')?.click()`,
        true,
      );
      stream.dispose();
    }
  } finally {
    await window.webContents.executeJavaScript(
      `document.querySelector('button[aria-label="Close Codex"]')?.click()`,
      true,
    );
  }
  await waitFor(
    `document.querySelector('.wr-codex-panel') === null && document.querySelector('button[aria-label="Codex assistant"]').getAttribute('aria-pressed') === 'false'`,
  );
}
