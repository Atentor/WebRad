import { Icon } from './Icon';
import { useContext, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ProjectAssetsContext } from '@webrad/components';
import { projectAssetPath, type ProjectAsset } from '@webrad/project-model';

interface PickerProps {
  children: ReactNode;
  assets?: readonly ProjectAsset[];
  disabled?: boolean;
  allFiles?: boolean;
  formats?: readonly string[];
  value?: string;
  onChange?: (value: string) => void;
  onFile?: (file: File) => void;
  onFiles?: (files: File[]) => void;
  fileLabel?: string;
}

function assetUrl(asset: ProjectAsset): string {
  return projectAssetPath(asset).split('/').map(encodeURIComponent).join('/');
}

export function AssetPicker(props: PickerProps) {
  const [open, setOpen] = useState(false);
  const context = useContext(ProjectAssetsContext);
  if (props.disabled) return <>{props.children}</>;
  return (
    <>
      <span
        className="wr-asset-trigger"
        style={{ display: 'contents' }}
        onClick={() => setOpen(true)}
        onKeyDownCapture={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing && !event.defaultPrevented) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(true);
          }
        }}
      >
        {props.children}
      </span>
      {open &&
        createPortal(
          <AssetDialog {...props} assets={props.assets ?? context} close={() => setOpen(false)} />,
          document.body,
        )}
    </>
  );
}

function AssetDialog({
  assets = [],
  allFiles,
  formats,
  value = '',
  onChange,
  onFile,
  onFiles,
  fileLabel,
  close,
}: PickerProps & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const browser = useRef<HTMLInputElement>(null);
  const title = useId();
  const [query, setQuery] = useState('');
  const [source, setSource] = useState(value);
  const [files, setFiles] = useState<File[]>([]);
  const [selected, setSelected] = useState(() =>
    assets.find((asset) => value === assetUrl(asset) || value === projectAssetPath(asset)),
  );
  useLayoutEffect(() => {
    const element = dialog.current!;
    if (typeof element.showModal === 'function') element.showModal();
    else element.open = true;
    element.querySelector('input')?.focus();
    return () => element.close?.();
  }, []);
  const needle = query.trim().toLowerCase();
  const results = assets.filter((asset) => {
    const compatible =
      allFiles ||
      (formats ? formats.includes(asset.mediaType) : asset.mediaType.startsWith('image/'));
    return compatible && projectAssetPath(asset).toLowerCase().includes(needle);
  });
  function select(asset: ProjectAsset) {
    setSelected(asset);
    setSource(assetUrl(asset));
    setFiles([]);
  }
  function editSource(next: string) {
    setSelected(undefined);
    setSource(next);
  }
  function apply() {
    if (onChange) onChange(source.trim());
    else if (selected && onFile) {
      const bytes = Uint8Array.from(atob(selected.base64), (char) => char.charCodeAt(0));
      onFile(new File([bytes], selected.fileName, { type: selected.mediaType }));
    } else if (files.length && onFiles) onFiles(files);
    else if (files[0]) onFile?.(files[0]);
    close();
  }
  const selection = selected?.fileName ?? files.map((file) => file.name).join(', ');
  return (
    <dialog
      className="wr-modal wr-icon-picker-dialog wr-asset-picker"
      ref={dialog}
      aria-labelledby={title}
      onCancel={close}
      onKeyDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <header className="wr-modal-header">
        <div>
          <span className="wr-modal-eyebrow">Project Assets</span>
          <h2 id={title}>Choose an asset</h2>
        </div>
        <button
          type="button"
          className="wr-modal-close"
          aria-label="Close asset picker"
          onClick={close}
        >
          <Icon name="close" />
        </button>
      </header>
      <div className="wr-icon-picker-content">
        <label className="wr-icon-picker-search">
          <span>Search project assets</span>
          <input
            type="search"
            placeholder="Search by file name or path"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing && results.length === 1)
                select(results[0]!);
            }}
          />
        </label>
        <div className="wr-icon-picker-grid wr-asset-results">
          {results.map((asset) => (
            <button
              type="button"
              className="wr-icon-picker-option"
              key={asset.id}
              title={projectAssetPath(asset)}
              aria-pressed={selected?.id === asset.id}
              onClick={() => select(asset)}
            >
              {asset.mediaType.startsWith('image/') ? (
                <img loading="lazy" src={`data:${asset.mediaType};base64,${asset.base64}`} alt="" />
              ) : (
                <strong>{asset.fileName.split('.').pop()?.toUpperCase()}</strong>
              )}
              <span>{asset.fileName}</span>
            </button>
          ))}
          {!results.length && (
            <div className="wr-icon-picker-empty">
              {allFiles
                ? 'No matching assets.'
                : needle
                  ? 'No matching images.'
                  : 'No compatible images. Import images in Project Assets.'}
            </div>
          )}
        </div>
        {onChange ? (
          <label className="wr-icon-picker-search">
            <span>{allFiles ? 'Link or asset path' : 'Image URL or asset path'}</span>
            <input value={source} onChange={(event) => editSource(event.target.value)} />
          </label>
        ) : (
          <div className="wr-asset-selection" title={selection} aria-live="polite">
            {selection || 'No file selected'}
          </div>
        )}
      </div>
      <footer className="wr-modal-actions wr-icon-picker-actions">
        {onFile && (
          <>
            <input
              ref={browser}
              type="file"
              hidden
              multiple={!!onFiles}
              accept={formats?.join(',')}
              aria-label={fileLabel}
              onChange={(event) => {
                const next = Array.from(event.currentTarget.files ?? []);
                if (!next.length) return;
                setSelected(undefined);
                setFiles(next);
              }}
            />
            <button
              type="button"
              className="wr-asset-secondary"
              onClick={() => browser.current?.click()}
            >
              Browse computer…
            </button>
          </>
        )}
        {onChange && (
          <button type="button" className="wr-asset-secondary" onClick={() => editSource('')}>
            Clear
          </button>
        )}
        <button type="button" onClick={close}>
          Cancel
        </button>
        <button
          type="button"
          className="primary"
          disabled={!onChange && !selection}
          onClick={apply}
        >
          Apply
        </button>
      </footer>
    </dialog>
  );
}
