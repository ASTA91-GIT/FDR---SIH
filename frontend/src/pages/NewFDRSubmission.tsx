import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, CheckCircle2, FileCheck, Files, Lock, UploadCloud } from 'lucide-react';
import { apiRequest } from '../api';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { FDRRecord, Institution, RegulatorySettings } from '../types';

const NEW_INSTITUTION_OPTION = '__NEW__';

export const NewFDRSubmission: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isInstitutionUser = user?.role === 'INSTITUTION';

  const [ruleProfile, setRuleProfile] = useState('AICTE-STD-2026');
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [selectedInstId, setSelectedInstId] = useState<string>('');
  const [institutionName, setInstitutionName] = useState('');
  const [aicteId, setAicteId] = useState('');
  const [address, setAddress] = useState('');
  const [authorizedRep, setAuthorizedRep] = useState('');

  const [fdrNumber, setFdrNumber] = useState('');
  const [bankName, setBankName] = useState('');
  const [branch, setBranch] = useState('');
  const [depositAmount, setDepositAmount] = useState('');
  const [issueDate, setIssueDate] = useState('');
  const [maturityDate, setMaturityDate] = useState('');
  const [interestRate, setInterestRate] = useState('7.15%');
  const [accountHolder, setAccountHolder] = useState(
    'Jointly in name of Institution & Regional Officer, AICTE'
  );

  const [certFile, setCertFile] = useState<File | null>(null);
  const [letterFile, setLetterFile] = useState<File | null>(null);
  const [addFile, setAddFile] = useState<File | null>(null);
  const [activeUploadSlot, setActiveUploadSlot] = useState<'cert' | 'letter' | 'additional' | null>(
    null
  );

  const certRef = useRef<HTMLInputElement>(null);
  const letterRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLInputElement>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const applyInstitution = (inst: Institution) => {
    setSelectedInstId(String(inst.id));
    setInstitutionName(inst.name);
    setAicteId(inst.aicte_id);
    setAddress(inst.address || '');
    setAuthorizedRep(inst.authorized_rep || '');
    setAccountHolder(
      `Jointly in name of ${inst.short_name || inst.name} & Regional Officer, AICTE`
    );
  };

  useEffect(() => {
    apiRequest<{ settings: RegulatorySettings; institutions: Institution[] }>('/admin/overview/')
      .then((res) => {
        setRuleProfile(res.settings.rule_profile_code);
        const list = res.institutions || [];
        setInstitutions(list);
        if (list.length > 0) {
          const matched =
            (user?.institution ? list.find((i) => i.id === user.institution) : null) || list[0];
          applyInstitution(matched);
        } else {
          setSelectedInstId(NEW_INSTITUTION_OPTION);
        }
      })
      .catch(() => {});
  }, [user?.institution]);

  const handleInstitutionSelect = (val: string) => {
    setSelectedInstId(val);
    if (val === NEW_INSTITUTION_OPTION) {
      setInstitutionName('');
      setAicteId('');
      setAddress('');
      setAuthorizedRep('');
      setAccountHolder('Jointly in name of Institution & Regional Officer, AICTE');
      return;
    }
    const found = institutions.find((i) => String(i.id) === val);
    if (found) applyInstitution(found);
  };

  const handleSubmit = async (isDraft: boolean) => {
    setError('');
    setNotice('');
    if (!institutionName.trim() || !aicteId.trim()) {
      setError('Please provide both Institution Name and AICTE Permanent ID.');
      return;
    }
    if (!fdrNumber.trim() || !bankName.trim() || !issueDate || !maturityDate) {
      setError('Please complete FDR Number, Bank Name, Issue Date, and Maturity Date.');
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('institution_name', institutionName);
      fd.append('aicte_id', aicteId);
      fd.append('institution_address', address);
      fd.append('authorized_rep', authorizedRep);
      fd.append('fdr_number', fdrNumber.trim());
      fd.append('bank_name', bankName.trim());
      fd.append('branch', branch.trim());
      fd.append('deposit_amount', depositAmount.trim() || '3500000');
      fd.append('issue_date', issueDate);
      fd.append('maturity_date', maturityDate);
      fd.append('interest_rate', interestRate.trim() || '7.15');
      fd.append('account_holder', accountHolder.trim());
      fd.append('is_draft', String(isDraft));
      if (certFile) fd.append('fdr_certificate', certFile);
      if (letterFile) fd.append('bank_letter', letterFile);
      if (addFile) fd.append('additional_doc', addFile);

      const created = await apiRequest<FDRRecord>('/fdrs/', {
        method: 'POST',
        body: fd,
      });

      if (isDraft) {
        setNotice(`Draft ${created.fdr_code} (${created.fdr_number}) saved to repository.`);
      } else {
        navigate(`/ocr-verification?fdr=${created.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell sectionLabel="FDR Management" pageLabel="Submit New FDR" showSearch={false}>
      <main className="flex-1 p-gutter-xl max-w-5xl w-full mx-auto flex flex-col gap-gutter-xl">
        <div>
          <div className="flex items-center gap-gutter-sm">
            <h1 className="font-headline text-headline-lg">Submit New Fixed Deposit Receipt</h1>
            <span className="px-gutter-sm py-0.5 rounded bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-mono text-mono-sm">
              LIVE SUBMISSION
            </span>
          </div>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
            Rule-dependent fields are configured per your active AICTE regulatory profile in System Administration.
          </p>
        </div>

        {error && (
          <div role="alert" className="p-gutter-md rounded bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container text-body-sm">
            {error}
          </div>
        )}
        {notice && (
          <div className="p-gutter-md rounded bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container text-body-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{notice}</span>
          </div>
        )}

        {/* Section A: Institution Details */}
        <section className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm border-b border-light-outline dark:border-dark-outline pb-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <Building2 className="w-4 h-4 text-light-primary dark:text-dark-primary" aria-hidden="true" />
              <h2 className="font-title text-title-lg">A. Institution Details</h2>
            </div>
            {isInstitutionUser ? (
              <span className="inline-flex items-center gap-1.5 text-label-sm font-mono px-2 py-0.5 rounded bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant self-start sm:self-auto">
                <Lock className="w-3 h-3" aria-hidden="true" />
                <span>Assigned Institution</span>
              </span>
            ) : (
              <select
                aria-label="Select institution or register new"
                value={selectedInstId}
                onChange={(e) => handleInstitutionSelect(e.target.value)}
                className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm"
              >
                {institutions.map((inst) => (
                  <option key={inst.id} value={String(inst.id)}>
                    {inst.short_name} ({inst.aicte_id})
                  </option>
                ))}
                <option value={NEW_INSTITUTION_OPTION}>+ Register New Institution</option>
              </select>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Institution Name</span>
              <input
                type="text"
                value={institutionName}
                readOnly={isInstitutionUser}
                onChange={(e) => setInstitutionName(e.target.value)}
                placeholder="e.g. National Institute of Engineering & Technology"
                className={`px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-md ${
                  isInstitutionUser ? 'opacity-80 cursor-not-allowed' : ''
                }`}
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">AICTE Permanent ID / Institution ID</span>
              <input
                type="text"
                value={aicteId}
                readOnly={isInstitutionUser}
                onChange={(e) => setAicteId(e.target.value)}
                placeholder="e.g. 1-4829104821"
                className={`px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-mono text-mono-md ${
                  isInstitutionUser ? 'opacity-80 cursor-not-allowed' : ''
                }`}
              />
            </label>
            <label className="flex flex-col gap-gutter-xs md:col-span-2">
              <span className="font-label text-label-md">Institution Address</span>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Campus street address, city, state, PIN code"
                className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Authorized Representative</span>
              <input
                type="text"
                value={authorizedRep}
                onChange={(e) => setAuthorizedRep(e.target.value)}
                placeholder="e.g. Institutional Nodal Officer / Principal"
                className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-body-md"
              />
            </label>
          </div>
        </section>

        {/* Section B: FDR Details */}
        <section className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
          <div className="flex items-center justify-between border-b border-light-outline dark:border-dark-outline pb-gutter-sm">
            <h2 className="font-title text-title-lg">B. FDR Details</h2>
            <span className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Configurable Rule Set:{' '}
              <strong className="text-light-primary dark:text-dark-primary">{ruleProfile}</strong>
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">FDR Number</span>
              <input
                type="text"
                value={fdrNumber}
                onChange={(e) => setFdrNumber(e.target.value)}
                placeholder="e.g. SBI/FDR/2026/099124"
                className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low font-mono text-mono-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Bank Name</span>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g. State Bank of India"
                className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Branch</span>
              <input
                type="text"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="e.g. Shivajinagar Main"
                className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Deposit Amount (INR)</span>
              <input
                type="text"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                placeholder="35,00,000"
                className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low font-mono text-mono-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Issue Date</span>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low font-mono text-mono-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Maturity Date</span>
              <input
                type="date"
                value={maturityDate}
                onChange={(e) => setMaturityDate(e.target.value)}
                className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low font-mono text-mono-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md">Interest Rate (% p.a.)</span>
              <input
                type="text"
                value={interestRate}
                onChange={(e) => setInterestRate(e.target.value)}
                placeholder="7.15%"
                className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low font-mono text-mono-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs md:col-span-2">
              <span className="font-label text-label-md">Account Holder (Joint / Pledge Clause)</span>
              <input
                type="text"
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-md"
              />
            </label>
          </div>
        </section>

        {/* Section C: Document Upload */}
        <section className="bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-xl flex flex-col gap-gutter-lg">
          <h2 className="font-title text-title-lg border-b border-light-outline dark:border-dark-outline pb-gutter-sm">
            C. Document Upload
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
            {[
              {
                key: 'cert' as const,
                title: 'FDR Certificate (Required)',
                hint: 'PDF or 300 DPI scan, max 10 MB',
                cta: 'Select Certificate',
                file: certFile,
                setFile: setCertFile,
                inputRef: certRef,
                Icon: UploadCloud,
              },
              {
                key: 'letter' as const,
                title: 'Supporting Bank Certificate',
                hint: 'Drop PDF here or browse workstation',
                cta: 'Select File',
                file: letterFile,
                setFile: setLetterFile,
                inputRef: letterRef,
                Icon: FileCheck,
              },
              {
                key: 'additional' as const,
                title: 'Additional Documents',
                hint: 'Board resolution or affidavit (optional)',
                cta: 'Select File',
                file: addFile,
                setFile: setAddFile,
                inputRef: addRef,
                Icon: Files,
              },
            ].map(({ key, title, hint, cta, file, setFile, inputRef, Icon }) => {
              const isActive = activeUploadSlot === key;
              return (
                <div
                  key={key}
                  onClick={() => {
                    setActiveUploadSlot(key);
                    inputRef.current?.click();
                  }}
                  className={`cursor-pointer border border-dashed rounded-md p-gutter-lg flex flex-col items-center text-center gap-gutter-sm transition-colors ${
                    isActive
                      ? 'border-light-secondary dark:border-dark-secondary bg-light-primary-container/30 dark:bg-dark-primary-container/20'
                      : 'border-light-outline-variant dark:border-dark-outline-variant hover:border-light-secondary/60 dark:hover:border-dark-secondary/60'
                  }`}
                >
                  <input
                    ref={inputRef}
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.txt"
                    className="hidden"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                  />
                  <Icon
                    className={`w-6 h-6 ${
                      isActive
                        ? 'text-light-primary dark:text-dark-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                    aria-hidden="true"
                  />
                  <p className="font-title text-title-md">{title}</p>
                  <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {hint}
                  </p>
                  {file ? (
                    <div className="w-full mt-gutter-xs p-gutter-sm rounded bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline text-left">
                      <div className="flex items-center justify-between text-body-sm gap-2">
                        <span className="font-mono truncate">{file.name}</span>
                        <span className="text-success font-medium shrink-0">Ready</span>
                      </div>
                      <div className="h-1.5 w-full bg-light-surface-container-high dark:bg-dark-surface-container-high rounded mt-1">
                        <div className="h-full bg-success rounded" style={{ width: '100%' }} />
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className={`mt-auto px-gutter-md py-1.5 rounded border text-label-md transition-colors ${
                        isActive
                          ? 'border-light-secondary text-light-secondary dark:text-dark-secondary'
                          : 'border-light-outline-variant dark:border-dark-outline-variant'
                      }`}
                    >
                      {cta}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Form Actions */}
        <div className="flex items-center justify-end gap-gutter-md">
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit(true)}
            className="px-gutter-lg py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container text-label-lg"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit(false)}
            className="inline-flex items-center gap-gutter-sm px-gutter-xl py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-lg hover:opacity-90 disabled:opacity-50"
          >
            <span>{submitting ? 'Submitting & Running OCR...' : 'Submit for Scrutiny'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </main>
    </AppShell>
  );
};
