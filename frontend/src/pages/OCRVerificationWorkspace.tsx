import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Download,
  FileText,
  Info,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { apiRequest } from '../api';
import { AppShell } from '../components/AppShell';
import { ConfirmModal } from '../components/ConfirmModal';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { FDRRecord, OCRExtractedField } from '../types';

export const OCRVerificationWorkspace: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [fdrList, setFdrList] = useState<FDRRecord[]>([]);
  const [fdr, setFdr] = useState<FDRRecord | null>(null);
  const [fields, setFields] = useState<OCRExtractedField[]>([]);
  const [selectedFieldId, setSelectedFieldId] = useState<number | null>(null);

  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [pageNum, setPageNum] = useState(1);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [flagModalOpen, setFlagModalOpen] = useState(false);
  const [flagNotes, setFlagNotes] = useState('');
  const [reuploadOpen, setReuploadOpen] = useState(false);
  const [reuploadReason, setReuploadReason] = useState('');

  const loadListAndRecord = async (targetId?: string | null) => {
    const res = await apiRequest<{ results: FDRRecord[] }>('/fdrs/');
    setFdrList(res.results);
    const chosen =
      (targetId ? res.results.find((r) => String(r.id) === targetId) : null) ||
      res.results.find((r) => r.fdr_number === 'SBI/FDR/2026/084921') ||
      res.results[0] ||
      null;
    if (chosen) {
      setFdr(chosen);
      setFields(chosen.ocr_fields || []);
      const conflictField = chosen.ocr_fields?.find((f) => f.has_conflict) || chosen.ocr_fields?.[0];
      setSelectedFieldId(conflictField?.id || null);
    }
  };

  useEffect(() => {
    loadListAndRecord(searchParams.get('fdr'));
  }, [searchParams.get('fdr')]);

  const selectedField = fields.find((f) => f.id === selectedFieldId) || fields[0] || null;

  const handleFieldChange = (id: number, val: string) => {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, extracted_value: val } : f)));
  };

  const runAction = async (payload: Record<string, unknown>, msg?: string) => {
    if (!fdr) return;
    setErrorMsg('');
    setFeedback('');
    try {
      const updated = await apiRequest<FDRRecord>(`/fdrs/${fdr.id}/ocr-action/`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setFdr(updated);
      setFields(updated.ocr_fields || []);
      if (msg) setFeedback(msg);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const conflictFields = fields.filter((f) => f.has_conflict);
  const agreedCount = fields.length - conflictFields.length;
  const amountField = fields.find((f) => f.field_key === 'deposit_amount');
  const maturityField = fields.find((f) => f.field_key === 'maturity_date');

  const fileUrl = fdr?.fdr_certificate || null;
  const isImageFile = fileUrl ? /\.(png|jpe?g|webp|bmp)$/i.test(fileUrl) : false;

  return (
    <AppShell
      sectionLabel="FDR Management"
      pageLabel={`Document Verification (${fdr?.fdr_number || 'Loading...'})`}
      headerBadge={fdr?.is_demo ? 'SYNTHETIC DEMO RECORD' : 'UPLOADED RECORD'}
      showSearch={false}
    >
      <main className="flex-1 p-gutter-lg max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
        {/* Top Verification Guardrail & Status Legend */}
        <section className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-md flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
          <div className="flex items-start sm:items-center gap-gutter-sm text-body-sm">
            <Info className="w-4 h-4 text-warm-yellow shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span>
              <strong>Verification Notice:</strong> Multi-engine OCR agreement assists data entry and is{' '}
              <em>not</em> proof of bank authenticity.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm text-label-sm">
            <select
              aria-label="Select FDR to inspect"
              value={fdr?.id || ''}
              onChange={(e) => setSearchParams({ fdr: e.target.value })}
              className="px-2 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low font-mono text-mono-sm"
            >
              {fdrList.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.fdr_code} — {item.fdr_number}
                </option>
              ))}
            </select>
            <StatusBadge label="Machine Extracted" variant="secondary" />
            <StatusBadge label="Institution Confirmed" variant="primary" />
            <StatusBadge label="Officer Reviewed" variant="success" />
            <StatusBadge label="Bank Confirmed" variant="bank" />
          </div>
        </section>

        {feedback && (
          <div className="p-gutter-md rounded bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container text-body-sm">
            {feedback}
          </div>
        )}
        {errorMsg && (
          <div className="p-gutter-md rounded bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container text-body-sm">
            {errorMsg}
          </div>
        )}

        {/* Two-Panel OCR Scrutiny Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* LEFT PANEL: Original Uploaded Document Viewer */}
          <section className="lg:col-span-5 bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md overflow-hidden flex flex-col">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm min-w-0">
                <FileText className="w-4 h-4 text-light-primary dark:text-dark-primary shrink-0" aria-hidden="true" />
                <span className="font-title text-title-md truncate">
                  {fdr?.certificate_filename || `${fdr?.fdr_code || 'FDR'}.pdf`}
                </span>
              </div>
              <div className="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(70, z - 10))}
                  aria-label="Zoom out"
                  className="p-1.5 rounded border border-light-outline dark:border-dark-outline hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-mono-sm px-1.5">{zoom}%</span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(140, z + 10))}
                  aria-label="Zoom in"
                  className="p-1.5 rounded border border-light-outline dark:border-dark-outline hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  aria-label="Rotate page"
                  className="p-1.5 rounded border border-light-outline dark:border-dark-outline hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
                {fileUrl ? (
                  <a
                    href={fileUrl}
                    download
                    aria-label="Download authorized copy"
                    className="p-1.5 rounded border border-light-outline dark:border-dark-outline hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <button
                    type="button"
                    aria-label="Download verification record"
                    onClick={() => {
                      if (!fdr) return;
                      const summary = [
                        `FDR360 Verification Copy (${fdr.fdr_code})`,
                        `FDR Number: ${fdr.fdr_number}`,
                        `Institution: ${fdr.institution_name} (${fdr.institution_aicte_id})`,
                        `Bank: ${fdr.bank_name} (${fdr.branch})`,
                        `Amount: ${fdr.amount_formatted}`,
                        `Issue Date: ${fdr.issue_date_display}`,
                        `Maturity Date: ${fdr.maturity_date_display}`,
                        `Verification Status: ${fdr.verification_status_display}`,
                      ].join('\n');
                      const blob = new Blob([summary], { type: 'text/plain;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${fdr.fdr_code}_summary.txt`;
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                      URL.revokeObjectURL(url);
                    }}
                    className="p-1.5 rounded border border-light-outline dark:border-dark-outline hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="p-gutter-lg bg-light-surface-container-high dark:bg-dark-surface-container-low flex flex-col items-center gap-gutter-md overflow-auto">
              <div
                className="w-full transition-transform duration-150 origin-center"
                style={{ transform: `scale(${zoom / 100}) rotate(${rotation}deg)` }}
              >
                {fileUrl && isImageFile ? (
                  <img
                    src={fileUrl}
                    alt="Uploaded FDR Certificate"
                    className="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant"
                  />
                ) : fileUrl && fileUrl.endsWith('.pdf') ? (
                  <iframe
                    src={fileUrl}
                    title="Uploaded FDR PDF"
                    className="w-full h-[440px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-white"
                  />
                ) : pageNum === 1 ? (
                  <div className="w-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-lg">
                    <div className="flex items-start justify-between border-b border-light-outline dark:border-dark-outline pb-gutter-md">
                      <div>
                        <p className="font-headline text-title-lg text-light-primary dark:text-dark-primary uppercase">
                          {fdr?.bank_name || 'STATE BANK OF INDIA'}
                        </p>
                        <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {fdr?.branch || 'Shivajinagar Main Branch, Pune'}
                        </p>
                      </div>
                      <span className="font-mono text-mono-sm px-2 py-0.5 rounded border border-light-secondary text-light-secondary dark:text-dark-secondary">
                        TERM DEPOSIT RECEIPT
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-gutter-md text-body-sm">
                      <div className="p-2 rounded border-2 border-success/60 bg-light-success-container/20">
                        <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                          FDR NO. (ROI-01)
                        </span>
                        <span className="font-mono text-mono-md font-semibold">{fdr?.fdr_number}</span>
                      </div>
                      <div className="p-2 rounded border-2 border-success/60 bg-light-success-container/20">
                        <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                          PRINCIPAL AMOUNT (ROI-06)
                        </span>
                        <span className="font-mono text-mono-md font-semibold">{fdr?.amount_formatted}</span>
                      </div>
                      <div className="col-span-2 p-2 rounded border border-light-outline dark:border-dark-outline">
                        <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                          ACCOUNT HOLDER
                        </span>
                        <span className="font-medium">{fdr?.account_holder}</span>
                      </div>
                      <div className="p-2 rounded border border-light-outline dark:border-dark-outline">
                        <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                          ISSUE DATE
                        </span>
                        <span className="font-mono">{fdr?.issue_date_display}</span>
                      </div>
                      <div
                        className={`p-2 rounded ${
                          maturityField?.has_conflict
                            ? 'border-2 border-warm-yellow bg-light-warning-container/40 dark:bg-dark-warning-container/40'
                            : 'border border-light-outline dark:border-dark-outline'
                        }`}
                      >
                        <span className="text-label-sm text-light-on-warning-container dark:text-dark-on-warning-container font-semibold block">
                          MATURITY DATE {maturityField?.has_conflict ? '(ROI-08 CONFLICT)' : ''}
                        </span>
                        <span className="font-mono font-semibold">{fdr?.maturity_date_display}</span>
                      </div>
                      <div className="p-2 rounded border border-light-outline dark:border-dark-outline">
                        <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                          INTEREST RATE
                        </span>
                        <span className="font-mono">{fdr?.interest_rate}% p.a.</span>
                      </div>
                      <div className="p-2 rounded border border-light-outline dark:border-dark-outline">
                        <span className="text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                          BANK REFERENCE
                        </span>
                        <span className="font-mono">{fdr?.bank_reference}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="w-full bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded p-gutter-xl flex flex-col gap-gutter-md text-body-sm">
                    <p className="font-title text-title-md text-light-primary dark:text-dark-primary">
                      SUPPORTING BANK CONFIRMATION LETTER
                    </p>
                    <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      File: {fdr?.bank_letter_filename || 'Not Attached'}
                    </p>
                    <p>
                      This confirms that Fixed Deposit Receipt <strong className="font-mono">{fdr?.fdr_number}</strong> for{' '}
                      <strong className="font-mono">{fdr?.amount_formatted}</strong> is held jointly under lien to the Regional Officer, AICTE ({fdr?.institution_aicte_id}).
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between w-full text-body-sm text-light-on-surface dark:text-dark-on-surface">
                <span>
                  Page {pageNum} of 2 ({pageNum === 1 ? 'FDR Certificate' : 'Bank Letter'})
                </span>
                <div className="flex items-center gap-gutter-xs">
                  <button
                    type="button"
                    disabled={pageNum === 1}
                    onClick={() => setPageNum(1)}
                    className="px-2 py-1 rounded border border-light-outline dark:border-dark-outline disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={pageNum === 2}
                    onClick={() => setPageNum(2)}
                    className="px-2 py-1 rounded border border-light-outline dark:border-dark-outline disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* RIGHT PANEL: Structured Extracted Information & 3-Engine Comparison */}
          <section className="lg:col-span-7 flex flex-col gap-gutter-lg">
            {/* Multi-Engine OCR Comparison Matrix */}
            <div className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between border-b border-light-outline dark:border-dark-outline pb-gutter-sm">
                <h2 className="font-title text-title-md">
                  Multi-Engine OCR Comparison (Critical Fields)
                </h2>
                <span className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary">
                  PaddleOCR | Tesseract | EasyOCR
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md text-body-sm">
                <div className="p-gutter-md rounded border border-success/40 bg-light-success-container/30 dark:bg-dark-success-container/20 flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Deposit Amount</span>
                    <span className="text-light-on-success-container dark:text-dark-on-success-container font-label text-label-sm">
                      {amountField?.has_conflict ? 'Requires review' : 'Engines agree'}
                    </span>
                  </div>
                  <div className="font-mono text-mono-sm grid grid-cols-1 gap-0.5 mt-1">
                    <span>
                      PaddleOCR: <strong>{amountField?.paddle_value || fdr?.amount_formatted}</strong>
                    </span>
                    <span>
                      Tesseract: <strong>{amountField?.tesseract_value || fdr?.amount_formatted}</strong>
                    </span>
                    <span>
                      EasyOCR: <strong>{amountField?.easyocr_value || fdr?.amount_formatted}</strong>
                    </span>
                  </div>
                </div>

                <div
                  className={`p-gutter-md rounded flex flex-col gap-1 ${
                    maturityField?.has_conflict
                      ? 'border border-warm-yellow bg-light-warning-container/40 dark:bg-dark-warning-container/30'
                      : 'border border-success/40 bg-light-success-container/30 dark:bg-dark-success-container/20'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Maturity Date</span>
                    <span className="font-label text-label-sm">
                      {maturityField?.has_conflict ? 'Requires human verification' : 'Engines agree'}
                    </span>
                  </div>
                  <div className="font-mono text-mono-sm grid grid-cols-1 gap-0.5 mt-1">
                    <span>
                      PaddleOCR: <strong>{maturityField?.paddle_value || fdr?.maturity_date_display}</strong>
                    </span>
                    <span className={maturityField?.has_conflict ? 'text-error dark:text-dark-on-error-container' : ''}>
                      Tesseract: <strong>{maturityField?.tesseract_value || fdr?.maturity_date_display}</strong>{' '}
                      {maturityField?.has_conflict ? '(Mismatch)' : ''}
                    </span>
                    <span>
                      EasyOCR: <strong>{maturityField?.easyocr_value || fdr?.maturity_date_display}</strong>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Extracted Fields Table */}
            <div className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md overflow-hidden">
              <div className="px-gutter-lg py-gutter-md border-b border-light-outline dark:border-dark-outline flex items-center justify-between">
                <h2 className="font-title text-title-md">Extracted Fields ({fields.length})</h2>
                <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant flex items-center gap-2">
                  <span>{agreedCount} Agreed</span>
                  <span>/</span>
                  <span>{conflictFields.length} Requires Review</span>
                </span>
              </div>
              <div className="divide-y divide-light-outline dark:divide-dark-outline text-body-sm">
                {fields.map((field) => {
                  const isSel = selectedField?.id === field.id;
                  return (
                    <div
                      key={field.id}
                      onClick={() => setSelectedFieldId(field.id)}
                      className={`px-gutter-lg py-gutter-sm grid grid-cols-12 gap-gutter-sm items-center cursor-pointer ${
                        field.has_conflict
                          ? 'bg-light-warning-container/25 dark:bg-dark-warning-container/20'
                          : isSel
                          ? 'bg-light-primary-container/25 dark:bg-dark-primary-container/20'
                          : ''
                      }`}
                    >
                      <span
                        className={`col-span-3 font-medium ${
                          field.has_conflict ? 'font-semibold text-light-on-warning-container dark:text-dark-on-warning-container' : ''
                        }`}
                      >
                        {field.field_label}
                      </span>
                      <input
                        type="text"
                        value={field.extracted_value}
                        onChange={(e) => handleFieldChange(field.id, e.target.value)}
                        className={`col-span-4 px-2 py-1 rounded border font-mono text-mono-sm ${
                          field.has_conflict
                            ? 'border-warm-yellow bg-light-surface-container dark:bg-dark-surface-container'
                            : 'border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container-low'
                        }`}
                      />
                      <span
                        className={`col-span-2 font-mono text-mono-sm ${
                          field.confidence < 85
                            ? 'text-light-on-warning-container dark:text-dark-on-warning-container'
                            : 'text-success'
                        }`}
                      >
                        {field.confidence.toFixed(1)}%
                      </span>
                      <span className="col-span-3 text-right">
                        <StatusBadge label={field.status_display} />
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Verification Controls */}
            <div className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <button
                  type="button"
                  disabled={!selectedField}
                  onClick={() =>
                    selectedField &&
                    runAction(
                      {
                        action: 'update_field',
                        field_id: selectedField.id,
                        value: selectedField.extracted_value,
                        status: user?.role === 'INSTITUTION' ? 'INSTITUTION_CONFIRMED' : 'OFFICER_REVIEWED',
                      },
                      `Confirmed field "${selectedField.field_label}".`
                    )
                  }
                  className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
                >
                  Confirm Field
                </button>
                <button
                  type="button"
                  disabled={!selectedField}
                  onClick={() =>
                    selectedField &&
                    runAction(
                      {
                        action: 'update_field',
                        field_id: selectedField.id,
                        value: selectedField.extracted_value,
                      },
                      `Saved edited value for "${selectedField.field_label}".`
                    )
                  }
                  className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high"
                >
                  Edit Extracted Value
                </button>
                <button
                  type="button"
                  onClick={() => setFlagModalOpen(true)}
                  className="px-gutter-md py-1.5 rounded bg-error text-light-on-primary text-label-md hover:opacity-90"
                >
                  Flag Discrepancy
                </button>
                <button
                  type="button"
                  onClick={() => setReuploadOpen(true)}
                  className="px-gutter-md py-1.5 rounded text-light-secondary dark:text-dark-secondary text-label-md hover:bg-light-secondary-container dark:hover:bg-dark-secondary-container"
                >
                  Request Re-upload
                </button>
              </div>
              <div className="flex items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={() =>
                    runAction(
                      {
                        action: 'save_review',
                        fields: fields.map((f) => ({ id: f.id, extracted_value: f.extracted_value })),
                      },
                      'OCR review draft saved to database.'
                    )
                  }
                  className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-label-md"
                >
                  Save Review
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await runAction({
                      action: 'complete_verification',
                      fields: fields.map((f) => ({ id: f.id, extracted_value: f.extracted_value })),
                    });
                    if (fdr) navigate(`/scrutiny?fdr=${fdr.id}`);
                  }}
                  className="px-gutter-lg py-1.5 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-md hover:opacity-90"
                >
                  Complete Verification
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Flag Discrepancy Modal */}
      <ConfirmModal
        open={flagModalOpen}
        title={`Flag Discrepancy (${selectedField?.field_label || 'Field'})`}
        variant="danger"
        confirmLabel="Flag Discrepancy"
        description={
          <div className="flex flex-col gap-gutter-sm">
            <p>
              Record a discrepancy on <strong>{fdr?.fdr_number}</strong> for{' '}
              <strong>{selectedField?.field_label}</strong> (current: {selectedField?.extracted_value}).
            </p>
            <textarea
              rows={3}
              value={flagNotes}
              onChange={(e) => setFlagNotes(e.target.value)}
              placeholder="Describe the discrepancy observed on the physical certificate..."
              className="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm p-gutter-sm"
            />
          </div>
        }
        onCancel={() => setFlagModalOpen(false)}
        onConfirm={async () => {
          await runAction(
            {
              action: 'flag_discrepancy',
              field_name: selectedField?.field_label || 'Maturity Date',
              extracted_value: selectedField?.extracted_value || '',
              conflicting_value: 'Officer flagged mismatch',
              severity: 'HIGH',
              notes: flagNotes || 'Discrepancy flagged during OCR review.',
            },
            'Discrepancy logged and routed to Discrepancy Management.'
          );
          setFlagModalOpen(false);
          setFlagNotes('');
        }}
      />

      {/* Request Re-upload Modal */}
      <ConfirmModal
        open={reuploadOpen}
        title="Request Document Re-upload"
        confirmLabel="Send Re-upload Request"
        description={
          <div className="flex flex-col gap-gutter-sm">
            <p>
              Notify the institution to re-upload a clearer 300 DPI scan for{' '}
              <strong>{fdr?.fdr_number}</strong>.
            </p>
            <textarea
              rows={3}
              value={reuploadReason}
              onChange={(e) => setReuploadReason(e.target.value)}
              placeholder="Specify page blur, cropped seal, or missing bank stamp..."
              className="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm p-gutter-sm"
            />
          </div>
        }
        onCancel={() => setReuploadOpen(false)}
        onConfirm={async () => {
          await runAction(
            {
              action: 'request_reupload',
              reason: reuploadReason || 'Please re-upload a clear 300 DPI scan of the FDR certificate.',
            },
            'Re-upload request sent to institution.'
          );
          setReuploadOpen(false);
          setReuploadReason('');
        }}
      />
    </AppShell>
  );
};
