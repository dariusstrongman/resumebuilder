import { useEffect, useRef } from "react";
import { PAYWALL } from "./paywall";
export function DownloadDialog({
  name,
  format,
  onClose,
  onDownload,
}: {
  name: string;
  format: string;
  onClose: () => void;
  onDownload: () => void | Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const returnTo = useRef(document.activeElement as HTMLElement | null);
  useEffect(() => {
    if (PAYWALL.mode === "stub") dialog.current?.showModal();
    return () => {
      returnTo.current?.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="download-dialog"
      data-paywall="stub"
      aria-labelledby="paywall-heading"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <h2 id="paywall-heading">Download your resume</h2>
      <dl>
        <div>
          <dt>File name</dt>
          <dd>
            {name}.{format.toLowerCase()}
          </dd>
        </div>
        <div>
          <dt>Format</dt>
          <dd>{format}</dd>
        </div>
      </dl>
      <p>$1, one time. No subscription.</p>
      <div className="payment-actions">
        <button
          autoFocus
          type="button"
          className="primary"
          data-paywall="stub"
          onClick={() => {
            onClose();
            void onDownload();
          }}
        >
          Download free while testing
        </button>
        <small>Payment is not connected yet (test mode)</small>
        <button type="button" onClick={onClose}>
          Cancel
        </button>
      </div>
    </dialog>
  );
}
