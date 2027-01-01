import { nativeImage, type BrowserWindow } from 'electron';
import path from 'node:path';
import { writeFile } from 'node:fs/promises';
import { z } from 'zod';
import { version } from '../../../package.json';
import type { CodexPlan } from '../shared/codex-contracts';
import { codexDocument, replaceCodexDocument } from '../shared/codex-project-edits';
import { createCodexContext } from './codex-context';
import { codexContextUpdate } from './codex-context-session';
import { startCodexMcpServer } from './codex-mcp-server';
import { armCodexPanelStreamFixture } from './codex-panel-stream-fixture';
import { buildProjectContext, CODEX_INPUT_LIMIT } from './codex-project-context';
import {
  CodexCanvasHistory,
  createCodexProjectMcpTools,
  type CodexProjectMcpSnapshot,
} from './codex-project-mcp';
import { CodexTurnProposal } from './codex-turn-proposal';
import { capturePresentedSmokePage } from './smoke-capture';

function checkLargeDocumentContext(snapshot: CodexProjectMcpSnapshot): void {
  const { request } = snapshot;
  const { page, kind, sourcePath } = codexDocument(snapshot.project, request.documentId);
  const source = request.userSources[sourcePath];
  if (source === undefined) throw new Error('Missing active Codex smoke source.');
  const label = page.components.find((component) => component.type === 'WebLabel');
  if (!label) throw new Error('The Codex panel fixture needs a Label on the active page.');
  const text = 'ç'.repeat(320_000);
  const project = replaceCodexDocument(
    snapshot.project,
    {
      ...page,
      components: page.components.map((component) =>
        component.id === label.id
          ? { ...component, props: { ...component.props, caption: text } }
          : component,
      ),
    },
    kind,
    snapshot.project.styles,
  );
  const largeRequest = {
    ...request,
    project,
    prompt: `Align ${label.name} with its parent.`,
    selection: [],
    userSources: { ...request.userSources, [sourcePath]: source + '\n//' + text },
  };
  const context = createCodexContext(largeRequest, project);
  const session = {
    key: request.requestId,
    data: context.data,
    request: largeRequest.prompt,
    projectSnapshot: snapshot,
  };
  const prompt = codexContextUpdate(undefined, session);
  if (
    Buffer.byteLength(prompt) > CODEX_INPUT_LIMIT ||
    !context.focusIds.includes(label.id) ||
    !Object.hasOwn(context.data.components, label.id) ||
    !prompt.includes(request.documentId) ||
    !prompt.includes(label.id) ||
    !prompt.includes(sourcePath)
  ) {
    throw new Error('The Codex prompt exceeded its byte budget or lost the editing target.');
  }
  const largePage = codexDocument(project, request.documentId).page;
  const width = label.bounds.width + 1;
  const resized = replaceCodexDocument(
    project,
    {
      ...largePage,
      components: largePage.components.map((node) =>
        node.id === label.id ? { ...node, bounds: { ...node.bounds, width } } : node,
      ),
    },
    kind,
    project.styles,
  );
  const next = buildProjectContext({ ...largeRequest, project: resized }, resized);
  const delta = codexContextUpdate(context.data, { ...session, data: next.data });
  const pointer = label.id.replaceAll('~', '~0').replaceAll('/', '~1');
  const patch = JSON.stringify([
    { op: 'replace', path: `/components/${pointer}/bounds/width`, value: width },
  ]);
  if (!delta.includes(`\n${patch}\n`))
    throw new Error('Changing one width must send only its component field in the context update.');
}

function countSwatchPixels(pixels: Buffer, outerChannel: number, greenChannel: number): number {
  // Both swatches use equal red and blue channels in RGBA and BGRA bitmaps.
  let count = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (
      Math.abs(pixels.readUInt8(i) - outerChannel) < 6 &&
      Math.abs(pixels.readUInt8(i + 1) - greenChannel) < 6 &&
      Math.abs(pixels.readUInt8(i + 2) - outerChannel) < 6
    )
      count++;
  }
  return count;
}

async function reviewWithProjectTools(
  snapshot: CodexProjectMcpSnapshot,
  signal: AbortSignal,
  plan: CodexPlan,
  onCanvasResult: (sentImage: boolean) => void,
  removeSwatches: () => Promise<void>,
  screenshotPath?: string,
): Promise<CodexPlan> {
  const canvasHistory = new CodexCanvasHistory();
  const proposal = new CodexTurnProposal();
  let projectRead = false;
  const tools = createCodexProjectMcpTools(() => ({
    snapshot,
    canvasHistory,
    onCanvasResult,
    onProjectRead: () => {
      projectRead = true;
    },
    onReviewAccepted: (reviewed) => proposal.accept(reviewed),
  }));
  const server = await startCodexMcpServer(tools, version);
  let sequence = 0;
  const call = async (name: string, args: Record<string, unknown>) => {
    const response = await fetch(server.url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${server.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: ++sequence,
        method: 'tools/call',
        params: { name, arguments: args },
      }),
      signal,
    });
    if (!response.ok) throw new Error(`${name} returned HTTP ${response.status}.`);
    const imageBlock = z.object({
      type: z.literal('image'),
      mimeType: z.literal('image/jpeg'),
      data: z.string(),
    });
    const textBlock = z.object({ type: z.literal('text'), text: z.string() });
    const reply = z.object({
      result: z.object({
        isError: z.literal(false).optional(),
        content: z.array(z.discriminatedUnion('type', [imageBlock, textBlock])),
      }),
    });
    const { result } = reply.parse(await response.json());
    const metadata = result.content.find((block) => block.type === 'text');
    if (!metadata) throw new Error(`Missing MCP metadata from ${name}.`);
    return { content: result.content, metadata: JSON.parse(metadata.text) as unknown };
  };
  try {
    const project = await call('webrad_get_project', {});
    z.object({
      id: z.literal(snapshot.project.id),
      documents: z.number(),
      styles: z.number(),
    }).parse(project.metadata);
    if (!projectRead) throw new Error('The Codex fixture did not read the project.');
    const first = await call('webrad_capture_canvas', { overview: true });
    const image = first.content.find((block) => block.type === 'image');
    if (!image) throw new Error(`Missing Codex canvas image: ${JSON.stringify(first.metadata)}`);
    const geometry = z.object({
      documentId: z.literal(snapshot.request.documentId),
      revision: z.literal(snapshot.request.revision),
      imageId: z.uuid(),
      width: z.number().int().positive(),
      height: z.number().int().positive(),
    });
    const info = geometry.parse(first.metadata);
    const bytes = Buffer.from(image.data, 'base64');
    if (screenshotPath) {
      await writeFile(path.join(path.dirname(screenshotPath), 'webrad-codex-canvas.jpg'), bytes);
    }
    const frame = nativeImage.createFromBuffer(bytes);
    const size = frame.getSize();
    if (frame.isEmpty() || size.width !== info.width || size.height !== info.height) {
      throw new Error('Codex canvas metadata does not match the decoded image.');
    }
    const pixels = frame.toBitmap();
    const pagePixels = countSwatchPixels(pixels, 83, 197);
    const chatPixels = countSwatchPixels(pixels, 184, 51);
    if (pagePixels < 100 || chatPixels >= 100)
      throw new Error(`Unexpected canvas crop (${pagePixels} page / ${chatPixels} chat pixels).`);
    const reused = await call('webrad_capture_canvas', {
      overview: true,
      previousImageId: info.imageId,
    });
    if (reused.content.some((block) => block.type === 'image'))
      throw new Error(`Canvas changed between captures: ${JSON.stringify(reused.metadata)}`);
    geometry
      .extend({
        imageId: z.literal(info.imageId),
        unchanged: z.literal(true),
      })
      .parse(reused.metadata);
    await removeSwatches();
    const changed = await call('webrad_capture_canvas', {
      overview: true,
      previousImageId: info.imageId,
    });
    const changedImage = changed.content.find((block) => block.type === 'image');
    const changedInfo = geometry.parse(changed.metadata);
    if (!changedImage || changedInfo.imageId === info.imageId || changedImage.data === image.data) {
      throw new Error(
        `Removing the canvas swatch must deliver a new image and ID. Previous ID: ${info.imageId}. ` +
          `Image received: ${Boolean(changedImage)}. Response: ${JSON.stringify(changed.metadata)}`,
      );
    }
    const changedFrame = nativeImage.createFromBuffer(Buffer.from(changedImage.data, 'base64'));
    if (changedFrame.isEmpty()) throw new Error('Updated Codex canvas image is empty.');
    const remainingPixels = countSwatchPixels(changedFrame.toBitmap(), 83, 197);
    if (remainingPixels >= 100)
      throw new Error(`Updated Codex canvas image still has ${remainingPixels} swatch pixels.`);

    const checked = await call('webrad_check_proposal', { proposalJson: JSON.stringify(plan) });
    const receipt = z
      .object({ valid: z.literal(true), reviewedProposalId: z.string().min(1) })
      .safeParse(checked.metadata);
    if (!receipt.success)
      throw new Error(`MCP did not accept the smoke proposal: ${JSON.stringify(checked.metadata)}`);
    return proposal.resolve(
      JSON.stringify({
        summary: plan.summary,
        reviewedProposalId: receipt.data.reviewedProposalId,
        operations: [],
        styles: [],
        methods: [],
      }),
    );
  } finally {
    server.close();
  }
}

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
      const extensions = document.querySelector('button[aria-label="Extensions"]');
      const spacer = document.querySelector('.wr-activity-bar > .wr-activity-spacer');
      const settings = document.querySelector('.wr-activity-bar [aria-label="Project Settings"]');
      const update = document.querySelector('.wr-activity-bar .wr-activity-update');
      if (!(panel instanceof HTMLElement && prompt instanceof HTMLTextAreaElement &&
          model instanceof HTMLSelectElement && effort instanceof HTMLSelectElement &&
          send instanceof HTMLButtonElement && button instanceof HTMLButtonElement)) return false;
      const bounds = panel.getBoundingClientRect();
      const inLowerGroup = integration instanceof HTMLButtonElement && spacer instanceof HTMLElement &&
        extensions instanceof HTMLButtonElement && settings instanceof HTMLButtonElement &&
        integration.nextElementSibling === extensions && extensions.nextElementSibling === spacer &&
        (update ?? spacer).nextElementSibling === button && button.nextElementSibling === settings &&
        extensions.getBoundingClientRect().bottom <= spacer.getBoundingClientRect().top &&
        button.getBoundingClientRect().top >= spacer.getBoundingClientRect().bottom &&
        button.getBoundingClientRect().bottom <= settings.getBoundingClientRect().top;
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
        allowedModels && aligned && usageVisible && inLowerGroup && minimalChrome &&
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
    const removeSwatches = "document.getElementById('webrad-codex-smoke-swatches')?.remove()";
    let expectedOutline = '';
    const stream = armCodexPanelStreamFixture(
      window.webContents.id,
      async (snapshot, signal, plan, onCanvasResult) => {
        checkLargeDocumentContext(snapshot);
        const { data } = buildProjectContext(snapshot.request, snapshot.project);
        const included = Object.keys(data.components).length;
        const total = codexDocument(snapshot.project, snapshot.request.documentId).page.components
          .length;
        expectedOutline = `Context outline: ${included} of ${total} component instances`;
        return reviewWithProjectTools(
          snapshot,
          signal,
          plan,
          onCanvasResult,
          async () => {
            await window.webContents.executeJavaScript(removeSwatches);
            await capturePresentedSmokePage(window, deadline, 'Codex canvas after swatch removal');
          },
          screenshotPath,
        );
      },
    );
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
      // The project stylesheet is compiled asynchronously after the renderer reloads.
      await waitFor(
        `Boolean(document.querySelector('.wr-page-surface style[data-webrad-project-styles]')?.textContent)`,
      );
      await window.webContents.executeJavaScript(
        `(() => {
          const transitions = document.createElement('style');
          transitions.id = 'webrad-codex-smoke-transitions';
          transitions.textContent = '.wr-page-surface, .wr-page-surface * { transition: none !important }';
          const style = document.createElement('style');
          style.id = 'webrad-codex-smoke-swatches';
          style.textContent = [
            '.wr-page-surface::after, .wr-codex-panel::after { content:""; position:absolute;',
            'width:42px; height:42px; top:24px; left:24px; pointer-events:none; z-index:99999 }',
            '.wr-page-surface::after { background:rgb(83,197,83) }',
            '.wr-codex-panel { position:relative }',
            '.wr-codex-panel::after { background:rgb(184,51,184) }',
          ].join(' ');
          document.head.append(transitions, style);
          document.querySelector('button[aria-label="Send to Codex"]').click();
        })()`,
        true,
      );
      await waitFor(`(() => {
        const error = document.querySelector('.wr-codex-panel .is-error');
        if (error) throw new Error(error.textContent);
        const live = document.querySelector('.wr-codex-activity');
        return live?.querySelector('[data-kind="reasoning"] p')?.textContent === 'Inspecting the project' &&
          live.querySelector('[data-kind="commentary"]') === null &&
          document.querySelector('button[aria-label="Stop Codex"]') !== null;
      })()`);
      stream.extend();
      await waitFor(`(() => {
        const live = document.querySelector('.wr-codex-activity');
        return document.getElementById('webrad-codex-smoke-swatches') === null &&
          live?.querySelector('[data-kind="reasoning"] p')?.textContent === 'Inspecting the project and existing styles.' &&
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
      await waitFor(`(() => {
        const error = document.querySelector('.wr-codex-panel .is-error');
        if (error) throw new Error(error.textContent);
        return document.querySelector('.wr-codex-activity') === null &&
          document.querySelector('.wr-codex-message.is-assistant > p')?.textContent === 'The proposal is ready.';
      })()`);
      await window.webContents.executeJavaScript(
        `document.querySelector('.wr-codex-message-activity:not(.wr-codex-request-usage) > summary').click()`,
        true,
      );
      await waitFor(`(() => {
        const details = document.querySelector('.wr-codex-message-activity:not(.wr-codex-request-usage)[open]');
        return details?.querySelector('[data-kind="reasoning"] p')?.textContent === 'Inspecting the project and existing styles.' &&
          details.querySelector('[data-kind="commentary"] p')?.textContent === 'I found a compatible style.' &&
          details.querySelector('[data-kind="draft"]') === null;
      })()`);
      await window.webContents.executeJavaScript(
        `document.querySelector('.wr-codex-message.is-assistant .wr-codex-request-usage > summary').click()`,
        true,
      );
      await waitFor(`(() => {
        const usage = document.querySelector('.wr-codex-message.is-assistant .wr-codex-request-usage[open]');
        return usage?.querySelector('summary')?.textContent === 'Request usage' &&
          [...usage.querySelectorAll('p')].some((p) => p.textContent === ${JSON.stringify(expectedOutline)}) &&
          usage.textContent.includes('Token usage unavailable') &&
          usage.textContent.includes('Canvas images sent: 2') &&
          usage.textContent.includes('Reused: 1') && usage.textContent.includes('Repair attempts: 0');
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
      await window.webContents.executeJavaScript(removeSwatches);
      await window.webContents.executeJavaScript(
        "document.getElementById('webrad-codex-smoke-transitions')?.remove()",
      );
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
