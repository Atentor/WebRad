import { useContext, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { ProjectAssetsContext, resolveProjectImageSource } from '@webrad/components';
import { reportSampleSource } from '@webrad/designer';
import type { ComponentNode } from '@webrad/project-model';
import {
  generateReportPdf,
  layoutReportPages,
  type ReportDataSnapshot,
  type ReportPagePlacement,
} from '@webrad/runtime/report-pdf';
import { reportPaperSize, type WebReportTemplate } from '@webrad/runtime/report-template';
import { Icon } from './Icon';
import { ReportProofPage } from './ReportProofPage';
import { useReportScale } from './useReportScale';
import './report-print-preview.css';

interface ReportProof {
  readonly data: ReportDataSnapshot;
  readonly pages: readonly (readonly ReportPagePlacement[])[];
}

interface Props {
  readonly template: WebReportTemplate;
  readonly components: readonly ComponentNode[];
  readonly zoom: number;
  readonly sample: string | null;
  readonly onSample: (value: string | null) => void;
}

function failure(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function ReportPrintPreview({
  template,
  components,
  zoom,
  sample,
  onSample,
}: Props): ReactElement {
  const assets = useContext(ProjectAssetsContext);
  const source = useMemo(() => reportSampleSource(template, components), [template, components]);
  const applied = sample ?? source.json;
  const [input, setInput] = useState(applied);
  const [proof, setProof] = useState<ReportProof | null>(null);
  const [issue, setIssue] = useState('');
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const download = useRef<AbortController | null>(null);
  const paper = reportPaperSize(template);
  const { scale, viewport } = useReportScale(zoom, paper.width);
  useEffect(() => {
    viewport.current?.scrollTo({ top: 0 });
  }, [index, viewport]);

  const [context, setContext] = useState({ source, applied });
  if (context.source !== source || context.applied !== applied) {
    setContext({ source, applied });
    setProof(null);
    setIndex(0);
    setIssue('');
    setBusy(false);
  }
  useEffect(() => {
    const controller = new AbortController();
    const prepare = async (): Promise<void> => {
      const data = source.read(applied);
      const pages = await layoutReportPages(template, data, controller.signal);
      if (!controller.signal.aborted) setProof({ pages, data });
    };
    void prepare().catch((error: unknown) => {
      if (!controller.signal.aborted) setIssue(failure(error));
    });
    return () => {
      controller.abort();
      download.current?.abort();
    };
  }, [template, source, applied]);

  const savePdf = async (): Promise<void> => {
    if (!proof || busy) return;
    const controller = new AbortController();
    download.current = controller;
    setBusy(true);
    setIssue('');
    try {
      const result = await generateReportPdf(template, proof.data, controller.signal, (url) =>
        resolveProjectImageSource(url, assets),
      );
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(result.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download =
        (template.name.replace(/[\\/:*?"<>|]/gu, '-').trim() || 'report') + '-preview.pdf';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (error) {
      if (!controller.signal.aborted) setIssue(failure(error));
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  };
  const count = proof?.pages.length ?? 0;
  const page = proof?.pages[index];
  const changed = input !== applied;
  return (
    <section className="wr-report-proof" aria-label="Print preview">
      <aside>
        <h3>
          <Icon name="file-text" /> Print preview
        </h3>
        <p className="wr-report-hint">
          {template.paper.size} · {paper.width} × {paper.height} mm · {template.paper.orientation}
        </p>
        <div className="wr-report-pager">
          <button
            type="button"
            aria-label="Previous report page"
            disabled={index === 0}
            onClick={() => setIndex(index - 1)}
          >
            <Icon name="chevron-left" />
          </button>
          <span aria-live="polite">{count ? `Page ${index + 1} of ${count}` : '—'}</span>
          <button
            type="button"
            aria-label="Next report page"
            disabled={index + 1 >= count}
            onClick={() => setIndex(index + 1)}
          >
            <Icon name="chevron-right" />
          </button>
        </div>
        <button
          type="button"
          className="wr-report-pdf-button"
          disabled={!proof || busy || changed}
          onClick={() => void savePdf()}
        >
          <Icon name="download" /> {busy ? 'Generating…' : 'Download preview PDF'}
        </button>
        {source.editable || sample !== null ? (
          <fieldset>
            <legend>Sample data</legend>
            <p className="wr-report-hint">
              Local JSON from parameter defaults and API schemas. No API calls. Changes stay in this
              editor session.
            </p>
            <textarea
              aria-label="Report sample data"
              value={input}
              spellCheck={false}
              onChange={(event) => setInput(event.currentTarget.value)}
            />
            <div className="wr-report-sample-actions">
              <button type="button" disabled={busy || !changed} onClick={() => onSample(input)}>
                Apply data
              </button>
              <button
                type="button"
                disabled={busy || (!changed && sample === null)}
                onClick={() => {
                  setInput(source.json);
                  onSample(null);
                }}
              >
                Reset
              </button>
            </div>
          </fieldset>
        ) : (
          <p className="wr-report-hint">This draft uses fixed content and system values.</p>
        )}
      </aside>
      <div className="wr-report-proof-scroll" ref={viewport}>
        {issue && (
          <p role="alert" className="wr-report-error">
            {issue}
          </p>
        )}
        {page ? (
          <ReportProofPage
            placements={page}
            width={paper.width}
            height={paper.height}
            scale={scale}
          />
        ) : (
          !issue && <p role="status">Preparing pages…</p>
        )}
      </div>
    </section>
  );
}
