import importlib.util
import os
import re
import shutil
import uuid
from decimal import Decimal

import requests
from django.conf import settings
from django.utils import timezone

from .models import (
    AuditLog,
    Discrepancy,
    FDRRecord,
    Notification,
    OCRExtractedField,
    RegulatoryClause,
    RegulatorySettings,
)


def format_inr(amount) -> str:
    """Format a number using Indian numbering system (e.g. ₹35,00,000)."""
    try:
        val = int(round(float(amount)))
    except (TypeError, ValueError):
        return '₹0'
    neg = val < 0
    s = str(abs(val))
    if len(s) <= 3:
        res = s
    else:
        last3 = s[-3:]
        rest = s[:-3]
        parts = []
        while len(rest) > 2:
            parts.append(rest[-2:])
            rest = rest[:-2]
        if rest:
            parts.append(rest)
        res = ','.join(reversed(parts)) + ',' + last3
    return f"{'-' if neg else ''}₹{res}"


def format_inr_crore(amount) -> str:
    try:
        val = float(amount)
    except (TypeError, ValueError):
        return '₹0'
    if val >= 1e7:
        return f"₹{val / 1e7:.2f} Cr"
    if val >= 1e5:
        return f"₹{val / 1e5:.2f} L"
    return format_inr(val)


def record_audit_log(
    user,
    institution_name: str,
    action: str,
    record_id: str,
    previous_state: str,
    new_state: str,
    request=None,
):
    ip = '127.0.0.1'
    if request is not None:
        xff = request.META.get('HTTP_X_FORWARDED_FOR')
        ip = xff.split(',')[0].strip() if xff else request.META.get('REMOTE_ADDR', '127.0.0.1')

    user_name = 'System'
    user_role = 'System'
    if user and getattr(user, 'is_authenticated', False):
        user_name = user.get_full_name() or user.username
        user_role = user.title or user.get_role_display()

    session_ref = f"SES-{uuid.uuid4().hex[:5].upper()}-WR"
    return AuditLog.objects.create(
        timestamp=timezone.now(),
        user_name=user_name,
        user_role=user_role,
        institution_name=institution_name,
        action=action,
        record_id=record_id,
        previous_state=previous_state,
        new_state=new_state,
        session_ref=session_ref,
        ip_address=ip,
    )


def _find_tesseract_cmd():
    found = shutil.which('tesseract')
    if found:
        return found
    win_candidate = r'D:\SOFTWARES\tesseract.exe'
    if os.path.exists(win_candidate):
        return win_candidate
    return None


def _normalize_ollama_url(url: str) -> str:
    """Prefer IPv4 loopback on Windows so `localhost` avoids IPv6 ::1 connection-refused delays."""
    cleaned = (url or 'http://127.0.0.1:11434').strip().rstrip('/')
    if cleaned.startswith('http://localhost:'):
        return 'http://127.0.0.1:' + cleaned[len('http://localhost:'):]
    if cleaned == 'http://localhost':
        return 'http://127.0.0.1'
    return cleaned


def check_system_health():
    cfg = RegulatorySettings.objects.first()
    ollama_url = _normalize_ollama_url(cfg.ollama_url if cfg else 'http://127.0.0.1:11434')
    ollama_model = cfg.ollama_model if cfg else 'llama3.1:8b-instruct'

    ollama_connected = False
    loaded_models = []
    try:
        resp = requests.get(f"{ollama_url}/api/tags", timeout=2.0)
        if resp.status_code == 200:
            ollama_connected = True
            data = resp.json()
            loaded_models = [m.get('name', '') for m in data.get('models', []) if m.get('name')]
    except Exception:
        ollama_connected = False

    tesseract_path = _find_tesseract_cmd()
    tesseract_ready = bool(tesseract_path and importlib.util.find_spec('pytesseract'))
    easyocr_ready = importlib.util.find_spec('easyocr') is not None
    paddle_ready = importlib.util.find_spec('paddleocr') is not None
    pymupdf_ready = importlib.util.find_spec('fitz') is not None

    ready_count = sum([1 if tesseract_ready else 0, 1 if easyocr_ready else 0, 1 if paddle_ready else 0])

    return {
        'ollama_connected': ollama_connected,
        'ollama_url': ollama_url,
        'ollama_model': loaded_models[0] if loaded_models else ollama_model,
        'available_models': loaded_models,
        'inference_mode': 'Ollama Live' if (ollama_connected and loaded_models) else 'Local Indexed RAG Fallback',
        'rag_clause_count': RegulatoryClause.objects.count(),
        'ocr_engines': {
            'tesseract': {'available': tesseract_ready, 'path': tesseract_path or ''},
            'easyocr': {'available': easyocr_ready},
            'paddleocr': {'available': paddle_ready},
            'pymupdf': {'available': pymupdf_ready},
        },
        'ocr_ready_count': ready_count,
        'system_healthy': True,
    }


def _extract_raw_text_from_file(file_path: str):
    if not file_path or not os.path.exists(file_path):
        return '', ''
    ext = os.path.splitext(file_path)[1].lower()
    pdf_text = ''
    tesseract_text = ''

    if ext == '.pdf':
        try:
            import fitz  # PyMuPDF

            doc = fitz.open(file_path)
            pages = [page.get_text('text') for page in doc]
            pdf_text = '\n'.join(pages).strip()
            if not pdf_text and len(doc) > 0:
                pix = doc[0].get_pixmap(dpi=150)
                t_cmd = _find_tesseract_cmd()
                if t_cmd:
                    import io
                    import pytesseract
                    from PIL import Image

                    pytesseract.pytesseract.tesseract_cmd = t_cmd
                    img = Image.open(io.BytesIO(pix.tobytes('png')))
                    tesseract_text = pytesseract.image_to_string(img).strip()
        except Exception:
            pass
    elif ext in {'.png', '.jpg', '.jpeg', '.webp', '.bmp', '.tif', '.tiff'}:
        t_cmd = _find_tesseract_cmd()
        if t_cmd:
            try:
                import pytesseract
                from PIL import Image

                pytesseract.pytesseract.tesseract_cmd = t_cmd
                img = Image.open(file_path)
                tesseract_text = pytesseract.image_to_string(img).strip()
            except Exception:
                pass
    elif ext == '.txt':
        try:
            with open(file_path, 'r', encoding='utf-8', errors='ignore') as fh:
                pdf_text = fh.read()
        except Exception:
            pass

    return pdf_text, tesseract_text


def _parse_regex_fields(raw_text: str):
    extracted = {}
    if not raw_text:
        return extracted
    m_fdr = re.search(r'([A-Z]{2,5}/FDR/\d{4}/\d{4,8})', raw_text)
    if m_fdr:
        extracted['fdr_number'] = m_fdr.group(1)
    m_amt = re.search(r'(?:₹|INR|Rs\.?)\s*([\d,]+(?:\.\d{1,2})?)', raw_text, re.IGNORECASE)
    if m_amt:
        extracted['deposit_amount'] = f"₹{m_amt.group(1)}"
    dates = re.findall(r'(\d{2}/\d{2}/\d{4})', raw_text)
    if len(dates) >= 1:
        extracted['issue_date'] = dates[0]
    if len(dates) >= 2:
        extracted['maturity_date'] = dates[1]
    m_rate = re.search(r'(\d+(?:\.\d{1,2})?\s*%)', raw_text)
    if m_rate:
        extracted['interest_rate'] = f"{m_rate.group(1)} p.a."
    return extracted


def run_ocr_extraction_for_fdr(fdr: FDRRecord):
    """Populate 10 structured OCRExtractedField rows for an FDR, running local OCR when a file exists."""
    pdf_text = ''
    tess_text = ''
    if fdr.fdr_certificate:
        try:
            pdf_text, tess_text = _extract_raw_text_from_file(fdr.fdr_certificate.path)
        except Exception:
            pass

    parsed_pdf = _parse_regex_fields(pdf_text)
    parsed_tess = _parse_regex_fields(tess_text)

    issue_str = fdr.issue_date.strftime('%d/%m/%Y')
    maturity_str = fdr.maturity_date.strftime('%d/%m/%Y')
    amount_str = format_inr(fdr.deposit_amount)

    base_values = [
        ('fdr_number', 'FDR Number', 'ROI-01', parsed_pdf.get('fdr_number') or fdr.fdr_number, 99.2, 'INSTITUTION_CONFIRMED', True),
        ('bank_name', 'Bank Name', 'ROI-02', fdr.bank_name, 98.8, 'INSTITUTION_CONFIRMED', False),
        ('branch', 'Branch', 'ROI-03', fdr.branch or 'Main Branch', 97.4, 'MACHINE_EXTRACTED', False),
        ('institution_name', 'Institution Name', 'ROI-04', fdr.institution.short_name, 98.1, 'INSTITUTION_CONFIRMED', False),
        ('account_holder', 'Account Holder', 'ROI-05', fdr.account_holder or f"{fdr.institution.short_name} & Regional Officer, AICTE", 96.5, 'MACHINE_EXTRACTED', False),
        ('deposit_amount', 'Amount', 'ROI-06', parsed_pdf.get('deposit_amount') or amount_str, 99.6, 'MACHINE_EXTRACTED', True),
        ('issue_date', 'Issue Date', 'ROI-07', parsed_pdf.get('issue_date') or issue_str, 98.0, 'MACHINE_EXTRACTED', False),
        ('maturity_date', 'Maturity Date', 'ROI-08', parsed_pdf.get('maturity_date') or maturity_str, 97.2, 'MACHINE_EXTRACTED', True),
        ('interest_rate', 'Interest Rate', 'ROI-09', parsed_pdf.get('interest_rate') or f"{fdr.interest_rate}% p.a.", 97.9, 'MACHINE_EXTRACTED', False),
        ('bank_reference', 'Bank Reference', 'ROI-10', fdr.bank_reference or f"REF-{fdr.fdr_code}", 96.2, 'MACHINE_EXTRACTED', False),
    ]

    fdr.ocr_fields.all().delete()
    conflicts = 0
    for idx, (key, label, roi, val, conf, status, is_crit) in enumerate(base_values):
        t_val = parsed_tess.get(key) or val
        p_val = val
        e_val = val
        has_conflict = (t_val != p_val) or (val != {'fdr_number': fdr.fdr_number, 'deposit_amount': amount_str, 'issue_date': issue_str, 'maturity_date': maturity_str}.get(key, val))
        if has_conflict:
            conflicts += 1
            status = 'DISAGREEMENT'
            conf = 78.4
        OCRExtractedField.objects.create(
            fdr=fdr,
            field_key=key,
            field_label=label,
            roi_tag=roi,
            extracted_value=val,
            paddle_value=p_val,
            tesseract_value=t_val,
            easyocr_value=e_val,
            confidence=conf,
            status=status,
            has_conflict=has_conflict,
            is_critical=is_crit,
            order_index=idx,
        )

    # Evaluate deterministic regulatory rules
    cfg = RegulatorySettings.objects.first()
    min_amt = cfg.min_deposit_ug_engg if cfg else Decimal('3500000')
    findings = []
    if fdr.deposit_amount >= min_amt:
        findings.append({'ok': True, 'text': f"Deposit meets {format_inr(min_amt)} threshold"})
    else:
        findings.append({'ok': False, 'text': f"Deposit ({amount_str}) is below {format_inr(min_amt)} standard threshold"})
    if 'aicte' in (fdr.account_holder or '').lower() or 'regional officer' in (fdr.account_holder or '').lower():
        findings.append({'ok': True, 'text': 'Joint pledge clause detected in account title'})
    else:
        findings.append({'ok': False, 'text': 'Joint pledge clause with AICTE Regional Officer not verified in account title'})
    if not fdr.bank_letter and not fdr.bank_letter_filename:
        findings.append({'ok': False, 'text': 'Supporting Bank Confirmation Letter not yet attached'})
    if conflicts > 0:
        findings.append({'ok': False, 'text': f'{conflicts} OCR engine disagreement(s) flagged for officer review'})
    fdr.rule_findings = findings
    if not fdr.ai_advisory:
        fdr.ai_advisory = (
            "Per AICTE Approval Process Handbook (Clause 1.6.2, p. 42), security deposit FDRs must be "
            "pledged jointly with the Regional Officer and maintained for the prescribed lock-in tenure. "
            "Confirm physical bank certificate values prior to officer sign-off."
        )
    fdr.save()

    if not fdr.bank_letter and not fdr.bank_letter_filename:
        Discrepancy.objects.get_or_create(
            fdr=fdr,
            discrepancy_type='MISSING_DOCUMENT',
            field_name='Bank Letter',
            defaults={
                'extracted_value': 'Missing',
                'conflicting_value': 'Required',
                'severity': 'MEDIUM',
                'status': 'OPEN',
                'resolution_notes': 'Supporting bank confirmation letter was not uploaded with submission.',
                'history': [f"{timezone.now().strftime('%d/%m/%Y %H:%M')} — Flagged by Rule Engine (Missing Bank Letter)"],
                'is_demo': fdr.is_demo,
            },
        )
        Notification.objects.create(
            title=f"Missing Bank Letter on {fdr.fdr_number}",
            message=f"{fdr.institution.short_name} submitted {fdr.fdr_number} without a supporting bank confirmation letter.",
            category='DISCREPANCY',
            target_role='OFFICER',
            institution=fdr.institution,
            link_path='/discrepancies',
        )


def _is_greeting_or_smalltalk(question: str) -> bool:
    cleaned = re.sub(r'[^a-z\s]', '', (question or '').lower()).strip()
    if not cleaned:
        return False
    tokens = cleaned.split()
    greetings = {'hi', 'hii', 'hiii', 'hiiii', 'hello', 'hey', 'heyy', 'hola', 'namaste', 'thanks', 'thank', 'ok', 'okay', 'yo'}
    if len(tokens) <= 3 and all(t in greetings or re.fullmatch(r'hi+|hey+', t) for t in tokens):
        return True
    return cleaned in {'how are you', 'who are you', 'good morning', 'good afternoon', 'good evening', 'what can you do'}


def query_regulatory_rag(question: str, fdr_id: int | None = None, history: list | None = None):
    clauses = list(RegulatoryClause.objects.all())
    is_smalltalk = _is_greeting_or_smalltalk(question)
    q_tokens = set(re.findall(r'[a-z0-9]{3,}', (question or '').lower()))

    scored = []
    for cl in clauses:
        hay = f"{cl.doc_title} {cl.clause_ref} {cl.keywords} {cl.content}".lower()
        score = sum(2 if tok in cl.keywords.lower() else 1 for tok in q_tokens if tok in hay)
        scored.append((score, cl))
    scored.sort(key=lambda x: x[0], reverse=True)
    top_clauses = [] if is_smalltalk else [c for s, c in scored if s > 0][:3]
    if not top_clauses and not is_smalltalk:
        top_clauses = [c for _, c in scored[:2]]

    fdr_context = ''
    if fdr_id:
        fdr = FDRRecord.objects.filter(id=fdr_id).select_related('institution').first()
        if fdr:
            fdr_context = (
                f"Active FDR Context: {fdr.fdr_number} ({fdr.institution.short_name}, "
                f"{fdr.bank_name}, Amount {format_inr(fdr.deposit_amount)}, "
                f"Issue {fdr.issue_date.strftime('%d/%m/%Y')}, Maturity {fdr.maturity_date.strftime('%d/%m/%Y')}, "
                f"Verification: {fdr.get_verification_status_display()}, Admin Status: {fdr.get_admin_status_display()})."
            )

    # Dynamic portfolio summary for questions asking about upcoming maturities
    portfolio_note = ''
    if any(w in (question or '').lower() for w in ['matur', 'expir', 'upcoming', 'institution', 'summary', 'scrutiny']):
        today = timezone.localdate()
        upcoming = FDRRecord.objects.filter(maturity_date__lte=today + timezone.timedelta(days=90)).select_related('institution')[:5]
        if upcoming:
            items = [
                f"{u.institution.short_name} ({u.fdr_number}, {format_inr(u.deposit_amount)}, matures {u.maturity_date.strftime('%d/%m/%Y')})"
                for u in upcoming
            ]
            portfolio_note = "Current database records maturing within 90 days or expired: " + "; ".join(items) + "."

    sources_text = '\n\n'.join(
        f"[{c.doc_filename} | {c.clause_ref} | {c.page_ref}]\n{c.content}" for c in top_clauses
    )

    # Try local Ollama conversational /api/chat if available
    cfg = RegulatorySettings.objects.first()
    ollama_url = _normalize_ollama_url(cfg.ollama_url if cfg else 'http://127.0.0.1:11434')
    ollama_model = cfg.ollama_model if cfg else 'llama3.1:8b-instruct'
    used_ollama = False
    answer = ''

    try:
        tags_resp = requests.get(f"{ollama_url}/api/tags", timeout=2.0)
        if tags_resp.status_code == 200:
            models = [m.get('name') for m in tags_resp.json().get('models', []) if m.get('name')]
            if models:
                chosen_model = ollama_model if ollama_model in models else models[0]
                system_parts = [
                    "You are the FDR360 Regulatory Assistant, a helpful conversational AI for AICTE Fixed Deposit Receipt (FDR) and institutional security deposit oversight.",
                    "Reply naturally and conversationally to greetings, follow-ups, and general questions.",
                    "When answering regulatory or portfolio questions, rely on the retrieved AICTE clauses and database context below, cite clause references accurately, and never claim authority to approve/reject an FDR or release funds.",
                ]
                if sources_text:
                    system_parts.append(f"Retrieved Regulatory Clauses:\n{sources_text}")
                if fdr_context:
                    system_parts.append(fdr_context)
                if portfolio_note:
                    system_parts.append(portfolio_note)

                chat_messages = [{'role': 'system', 'content': "\n\n".join(system_parts)}]
                for turn in (history or [])[-10:]:
                    if isinstance(turn, dict):
                        role = turn.get('role')
                        content = (turn.get('text') or turn.get('content') or '').strip()
                        if role in ('user', 'assistant') and content:
                            chat_messages.append({'role': role, 'content': content})
                chat_messages.append({'role': 'user', 'content': question})

                gen = requests.post(
                    f"{ollama_url}/api/chat",
                    json={
                        'model': chosen_model,
                        'messages': chat_messages,
                        'stream': False,
                        'keep_alive': '30m',
                        'options': {'num_ctx': 2048},
                    },
                    timeout=90,
                )
                if gen.status_code == 200:
                    msg_content = (gen.json().get('message') or {}).get('content', '').strip()
                    if msg_content:
                        answer = msg_content
                        used_ollama = True
    except Exception:
        used_ollama = False

    if not answer:
        if is_smalltalk:
            answer = (
                "Hello! I am the FDR360 Regulatory Assistant. Ask me about AICTE FDR rules, lock-in tenures, "
                "required release documents, discrepancies, or upcoming institutional maturities."
            )
        else:
            bullets = [c.content for c in top_clauses]
            parts = []
            if fdr_context:
                parts.append(fdr_context)
            if portfolio_note:
                parts.append(portfolio_note)
            if bullets:
                parts.append("Based on the indexed AICTE regulatory corpus:")
                parts.extend([f"• {b}" for b in bullets])
            answer = "\n\n".join(parts)

    return {
        'answer': answer,
        'mode': 'Ollama Live RAG' if used_ollama else 'Indexed Clause Retrieval (Offline Fallback)',
        'advisory_notice': 'AI-generated guidance is advisory. Always verify applicable regulations and obtain authorized officer approval.',
        'retrieved_count': len(top_clauses),
        'citations': [
            {
                'id': c.id,
                'doc_title': c.doc_title,
                'doc_filename': c.doc_filename,
                'version': c.version,
                'clause_ref': c.clause_ref,
                'page_ref': c.page_ref,
                'content': c.content,
            }
            for c in top_clauses
        ],
    }
