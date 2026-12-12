export type UserRole = 'INSTITUTION' | 'OFFICER' | 'ADMIN';

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: UserRole;
  title: string;
  initials: string;
  region: string;
  institution: number | null;
  institution_name: string;
  institution_short: string;
  institution_aicte_id: string;
  is_active: boolean;
}

export interface Institution {
  id: number;
  name: string;
  short_name: string;
  aicte_id: string;
  address: string;
  region: string;
  authorized_rep: string;
  is_active: boolean;
  fdr_count: number;
}

export interface OCRExtractedField {
  id: number;
  field_key: string;
  field_label: string;
  roi_tag: string;
  extracted_value: string;
  paddle_value: string;
  tesseract_value: string;
  easyocr_value: string;
  confidence: number;
  status: string;
  status_display: string;
  has_conflict: boolean;
  is_critical: boolean;
  order_index: number;
}

export interface RuleFinding {
  ok: boolean;
  text: string;
}

export interface OCRDiagnostics {
  pdf_text_chars: number;
  tesseract_text_chars: number;
  llm_fields_extracted: number;
  conflicts_found: number;
  raw_text_preview: string;
}

export interface FDRRecord {
  id: number;
  fdr_code: string;
  fdr_number: string;
  institution: number;
  institution_name: string;
  institution_short: string;
  institution_aicte_id: string;
  bank_name: string;
  branch: string;
  deposit_amount: string;
  amount_formatted: string;
  issue_date: string;
  issue_date_display: string;
  maturity_date: string;
  maturity_date_display: string;
  remaining_days: number | null;
  interest_rate: string;
  account_holder: string;
  bank_reference: string;
  verification_status: string;
  verification_status_display: string;
  admin_status: string;
  admin_status_display: string;
  priority: string;
  priority_display: string;
  case_number: string;
  fdr_certificate: string | null;
  bank_letter: string | null;
  additional_doc: string | null;
  certificate_filename: string;
  bank_letter_filename: string;
  additional_doc_filename: string;
  rule_findings: RuleFinding[];
  ai_advisory: string;
  officer_notes: string;
  reupload_requested: boolean;
  reupload_reason: string;
  discrepancy_count: number;
  ocr_fields: OCRExtractedField[];
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Discrepancy {
  id: number;
  fdr: number;
  fdr_code: string;
  fdr_number: string;
  institution_short: string;
  discrepancy_type: string;
  type_display: string;
  field_name: string;
  extracted_value: string;
  conflicting_value: string;
  severity: string;
  severity_display: string;
  detected_date: string;
  detected_date_display: string;
  assigned_officer: string;
  status: string;
  status_display: string;
  resolution_notes: string;
  history: string[];
  is_demo: boolean;
}

export interface RenewalReplacement {
  id: number;
  previous_fdr: number;
  previous_fdr_number: string;
  previous_bank: string;
  previous_amount: string;
  previous_maturity: string;
  new_fdr: number;
  new_fdr_number: string;
  new_bank: string;
  new_amount: string;
  new_maturity: string;
  institution_short: string;
  supporting_docs_summary: string;
  verification_label: string;
  status: string;
  status_display: string;
  submitted_date: string;
  submitted_date_display: string;
  decided_date: string | null;
  decided_date_display: string;
  officer_notes: string;
  is_demo: boolean;
}

export interface ClearanceItem {
  id: string;
  label: string;
  status: string;
}

export interface ReleaseRequest {
  id: number;
  request_number: string;
  fdr: number;
  fdr_code: string;
  fdr_number: string;
  institution_name: string;
  amount_formatted: string;
  current_stage: number;
  stage_label: string;
  clearances: ClearanceItem[];
  officer_remarks: string;
  history: string[];
  status: string;
  status_display: string;
  submitted_date: string;
  submitted_date_display: string;
  is_demo: boolean;
}

export interface RegulatoryClause {
  id: number;
  doc_title: string;
  doc_filename: string;
  version: string;
  clause_ref: string;
  page_ref: string;
  content: string;
  keywords: string;
}

export interface AuditLogEntry {
  id: number;
  timestamp: string;
  timestamp_display: string;
  user_name: string;
  user_role: string;
  institution_name: string;
  action: string;
  record_id: string;
  previous_state: string;
  new_state: string;
  session_ref: string;
  ip_address: string;
}

export interface AppNotification {
  id: number;
  title: string;
  message: string;
  category: string;
  target_role: string;
  institution: number | null;
  link_path: string;
  is_read: boolean;
  created_at: string;
  created_display: string;
}

export interface RegulatorySettings {
  id: number;
  rule_profile_code: string;
  ocr_consensus_threshold: string;
  maturity_alert_days: string;
  min_deposit_ug_engg: string;
  min_tenure_years: number;
  rbac_enforced: boolean;
  ollama_url: string;
  ollama_model: string;
  updated_at: string;
}
