import csv
import io
from datetime import date, datetime, timedelta
from decimal import Decimal

from django.contrib.auth import authenticate
from django.db.models import Count, Q, Sum
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .models import (
    AuditLog,
    Discrepancy,
    FDRRecord,
    Institution,
    Notification,
    OCRExtractedField,
    RegulatoryClause,
    RegulatorySettings,
    ReleaseRequest,
    RenewalReplacement,
    User,
)
from .permissions import IsAdminRole, IsOfficerOrAdmin
from .serializers import (
    AuditLogSerializer,
    DiscrepancySerializer,
    FDRRecordSerializer,
    InstitutionSerializer,
    NotificationSerializer,
    RegulatoryClauseSerializer,
    RegulatorySettingsSerializer,
    ReleaseRequestSerializer,
    RenewalReplacementSerializer,
    UserSerializer,
)
from .services import (
    check_system_health,
    format_inr,
    format_inr_crore,
    query_regulatory_rag,
    record_audit_log,
    run_ocr_extraction_for_fdr,
)


def _scoped_fdrs(user):
    qs = FDRRecord.objects.select_related('institution').prefetch_related('ocr_fields', 'discrepancies')
    if user.role == User.ROLE_INSTITUTION and user.institution_id:
        qs = qs.filter(institution_id=user.institution_id)
    return qs


def _scoped_discrepancies(user):
    qs = Discrepancy.objects.select_related('fdr', 'fdr__institution')
    if user.role == User.ROLE_INSTITUTION and user.institution_id:
        qs = qs.filter(fdr__institution_id=user.institution_id)
    return qs


def _parse_date(val: str):
    if not val:
        return None
    for fmt in ('%Y-%m-%d', '%d/%m/%Y'):
        try:
            return datetime.strptime(val.strip(), fmt).date()
        except ValueError:
            continue
    return None


@api_view(['POST'])
@permission_classes([AllowAny])
def login_view(request):
    identifier = (request.data.get('identifier') or request.data.get('username') or '').strip()
    password = (request.data.get('password') or '').strip()

    if not identifier or not password:
        return Response(
            {'detail': 'Please enter both a valid Email / User ID and password.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    user = User.objects.filter(Q(email__iexact=identifier) | Q(username__iexact=identifier)).first()
    if user is None:
        return Response(
            {'detail': 'Invalid institutional or regulatory credentials.'},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    auth_user = authenticate(username=user.username, password=password)
    if auth_user is None or not auth_user.is_active:
        return Response(
            {'detail': 'Invalid institutional or regulatory credentials.'},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    token, _ = Token.objects.get_or_create(user=auth_user)
    record_audit_log(
        auth_user,
        auth_user.institution.short_name if auth_user.institution else auth_user.region,
        'Portal Sign-In',
        auth_user.username,
        'Unauthenticated',
        f"Authenticated ({auth_user.role})",
        request=request,
    )
    return Response({'token': token.key, 'user': UserSerializer(auth_user).data})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_view(request):
    Token.objects.filter(user=request.user).delete()
    return Response({'detail': 'Signed out successfully.'})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def me_view(request):
    return Response({'user': UserSerializer(request.user).data})


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def dashboard_summary(request):
    qs = _scoped_fdrs(request.user)
    disc_qs = _scoped_discrepancies(request.user)
    today = timezone.localdate()

    total_fdrs = qs.count()
    total_amount = qs.aggregate(s=Sum('deposit_amount'))['s'] or Decimal('0')
    verified_fdrs = qs.filter(verification_status__in=['OFFICER_REVIEWED', 'BANK_CONFIRMED']).count()
    pending_scrutiny = qs.filter(admin_status='PENDING_SCRUTINY').count()
    upcoming_maturities = qs.filter(
        maturity_date__gte=today,
        maturity_date__lte=today + timedelta(days=60),
    ).count()
    open_discrepancies = disc_qs.exclude(status='RESOLVED').count()

    # Status distribution
    discrepancy_count = qs.filter(
        Q(verification_status='DISCREPANCY_FLAGGED') | Q(admin_status='CLARIFICATION_REQUESTED')
    ).count()
    other_pending = max(total_fdrs - verified_fdrs - discrepancy_count, 0)

    # Maturity buckets
    expired_cnt = qs.filter(maturity_date__lt=today).count()
    le_30_cnt = qs.filter(maturity_date__gte=today, maturity_date__lte=today + timedelta(days=30)).count()
    d31_90_cnt = qs.filter(
        maturity_date__gt=today + timedelta(days=30),
        maturity_date__lte=today + timedelta(days=90),
    ).count()
    gt_90_cnt = qs.filter(maturity_date__gt=today + timedelta(days=90)).count()

    # Deposit amount over time by issue year
    year_totals = {}
    for rec in qs:
        yr = rec.issue_date.year
        year_totals[yr] = year_totals.get(yr, Decimal('0')) + rec.deposit_amount
    # Ensure 4-year series ending in current year
    years = sorted(set(list(year_totals.keys()) + [2023, 2024, 2025, 2026]))[-4:]
    deposit_series = [
        {
            'year': str(y),
            'amount': float(year_totals.get(y, Decimal('0'))),
            'label': format_inr_crore(year_totals.get(y, Decimal('0'))),
        }
        for y in years
    ]

    # Table filtering for recent submissions
    table_qs = qs
    q = (request.query_params.get('q') or '').strip()
    status_filter = (request.query_params.get('status') or '').strip()
    if q:
        table_qs = table_qs.filter(
            Q(fdr_number__icontains=q)
            | Q(bank_name__icontains=q)
            | Q(institution__name__icontains=q)
            | Q(institution__aicte_id__icontains=q)
        )
    if status_filter and status_filter != 'All Statuses':
        if status_filter == 'Officer Reviewed':
            table_qs = table_qs.filter(verification_status='OFFICER_REVIEWED')
        elif status_filter == 'Pending Scrutiny':
            table_qs = table_qs.filter(admin_status='PENDING_SCRUTINY')
        elif status_filter == 'Discrepancy Flagged':
            table_qs = table_qs.filter(verification_status='DISCREPANCY_FLAGGED')

    page = int(request.query_params.get('page', 1))
    page_size = int(request.query_params.get('page_size', 6))
    total_filtered = table_qs.count()
    start = (page - 1) * page_size
    recent = FDRRecordSerializer(table_qs[start : start + page_size], many=True).data

    return Response(
        {
            'kpis': {
                'total_fdrs': total_fdrs,
                'total_deposited_raw': float(total_amount),
                'total_deposited_short': format_inr_crore(total_amount),
                'total_deposited_full': format_inr(total_amount),
                'verified_fdrs': verified_fdrs,
                'pending_scrutiny': pending_scrutiny,
                'upcoming_maturities': upcoming_maturities,
                'open_discrepancies': open_discrepancies,
            },
            'status_distribution': [
                {'label': 'Officer Reviewed', 'count': verified_fdrs, 'pct': round((verified_fdrs / total_fdrs * 100), 1) if total_fdrs else 0, 'color': 'success'},
                {'label': 'Pending Scrutiny', 'count': other_pending, 'pct': round((other_pending / total_fdrs * 100), 1) if total_fdrs else 0, 'color': 'warm-yellow'},
                {'label': 'Discrepancy Flagged', 'count': discrepancy_count, 'pct': round((discrepancy_count / total_fdrs * 100), 1) if total_fdrs else 0, 'color': 'error'},
            ],
            'maturity_timeline': [
                {'label': 'Expired', 'count': expired_cnt, 'color': 'error'},
                {'label': '≤30d', 'count': le_30_cnt, 'color': 'warm-yellow'},
                {'label': '31-90d', 'count': d31_90_cnt, 'color': 'coral-red'},
                {'label': '>90d', 'count': gt_90_cnt, 'color': 'primary'},
            ],
            'deposit_series': deposit_series,
            'recent_fdrs': recent,
            'pagination': {
                'page': page,
                'page_size': page_size,
                'total': total_filtered,
                'total_pages': max((total_filtered + page_size - 1) // page_size, 1),
            },
        }
    )


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def fdr_list_create(request):
    if request.method == 'GET':
        qs = _scoped_fdrs(request.user)
        q = (request.query_params.get('q') or '').strip()
        inst = (request.query_params.get('institution') or '').strip()
        bank = (request.query_params.get('bank') or '').strip()
        maturity = (request.query_params.get('maturity') or '').strip()
        verification = (request.query_params.get('verification') or '').strip()
        admin_st = (request.query_params.get('admin_status') or '').strip()
        amount_band = (request.query_params.get('amount_band') or '').strip()
        date_range = (request.query_params.get('issue_date') or '').strip()

        if q:
            qs = qs.filter(
                Q(fdr_number__icontains=q)
                | Q(fdr_code__icontains=q)
                | Q(bank_name__icontains=q)
                | Q(institution__name__icontains=q)
                | Q(institution__aicte_id__icontains=q)
            )
        if inst and inst != 'All Institutions':
            qs = qs.filter(Q(institution__name__icontains=inst) | Q(institution__short_name__icontains=inst))
        if bank and bank != 'All Banks':
            qs = qs.filter(bank_name__icontains=bank)
        today = timezone.localdate()
        if maturity == 'Expired':
            qs = qs.filter(maturity_date__lt=today)
        elif maturity == 'Maturing ≤ 30 Days':
            qs = qs.filter(maturity_date__gte=today, maturity_date__lte=today + timedelta(days=30))
        elif maturity == 'Maturing ≤ 90 Days':
            qs = qs.filter(maturity_date__gte=today, maturity_date__lte=today + timedelta(days=90))

        ver_map = {
            'Machine Extracted': 'MACHINE_EXTRACTED',
            'Institution Confirmed': 'INSTITUTION_CONFIRMED',
            'Officer Reviewed': 'OFFICER_REVIEWED',
            'Bank Confirmed': 'BANK_CONFIRMED',
            'Discrepancy Flagged': 'DISCREPANCY_FLAGGED',
            'Requires Verification': 'REQUIRES_VERIFICATION',
        }
        if verification in ver_map:
            qs = qs.filter(verification_status=ver_map[verification])

        adm_map = {
            'Active': 'ACTIVE',
            'Pending Scrutiny': 'PENDING_SCRUTINY',
            'Clarification Requested': 'CLARIFICATION_REQUESTED',
            'Release Requested': 'RELEASE_REQUESTED',
            'Renewal Due': 'RENEWAL_DUE',
            'Approved': 'APPROVED',
            'Draft': 'DRAFT',
        }
        if admin_st in adm_map:
            qs = qs.filter(admin_status=adm_map[admin_st])

        if amount_band == '₹10L – ₹25L':
            qs = qs.filter(deposit_amount__gte=1000000, deposit_amount__lte=2500000)
        elif amount_band == '₹25L – ₹50L':
            qs = qs.filter(deposit_amount__gt=2500000, deposit_amount__lte=5000000)
        elif amount_band == '> ₹50L':
            qs = qs.filter(deposit_amount__gt=5000000)

        if date_range:
            d = _parse_date(date_range)
            if d:
                qs = qs.filter(issue_date__gte=d)

        return Response({'results': FDRRecordSerializer(qs, many=True).data})

    # POST: Create new FDR submission
    data = request.data
    aicte_id = (data.get('aicte_id') or '').strip()
    inst_name = (data.get('institution_name') or '').strip()
    inst_addr = (data.get('institution_address') or '').strip()
    auth_rep = (data.get('authorized_rep') or '').strip()
    institution = None
    if request.user.role == User.ROLE_INSTITUTION and request.user.institution:
        institution = request.user.institution
    elif aicte_id:
        institution = Institution.objects.filter(aicte_id=aicte_id).first()
    if institution is None and inst_name:
        institution = Institution.objects.filter(Q(name__icontains=inst_name) | Q(short_name__icontains=inst_name)).first()
    if institution is None:
        institution = Institution.objects.create(
            name=inst_name or 'New AICTE Institution',
            short_name=(inst_name[:30] if inst_name else 'New Institution'),
            aicte_id=aicte_id or f"1-{timezone.now().strftime('%H%M%S%f')[:10]}",
            address=inst_addr,
            authorized_rep=auth_rep,
        )
    else:
        changed = False
        if inst_addr and inst_addr != institution.address:
            institution.address = inst_addr
            changed = True
        if auth_rep and auth_rep != institution.authorized_rep:
            institution.authorized_rep = auth_rep
            changed = True
        if changed:
            institution.save()

    fdr_number = (data.get('fdr_number') or '').strip()
    bank_name = (data.get('bank_name') or '').strip()
    raw_amt = str(data.get('deposit_amount') or '0').replace('₹', '').replace(',', '').strip()
    issue_date = _parse_date(data.get('issue_date') or '')
    maturity_date = _parse_date(data.get('maturity_date') or '')

    if not fdr_number or not bank_name or not issue_date or not maturity_date:
        return Response(
            {'detail': 'FDR Number, Bank Name, Issue Date, and Maturity Date are required.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if FDRRecord.objects.filter(fdr_number=fdr_number).exists():
        return Response(
            {'detail': f'An FDR with number {fdr_number} already exists in the repository.'},
            status=status.HTTP_400_BAD_REQUEST,
        )
    try:
        deposit_amount = Decimal(raw_amt)
    except Exception:
        return Response({'detail': 'Invalid deposit amount.'}, status=status.HTTP_400_BAD_REQUEST)

    raw_rate = str(data.get('interest_rate') or '7.15').replace('%', '').replace('p.a.', '').strip()
    try:
        interest_rate = Decimal(raw_rate or '7.15')
    except Exception:
        interest_rate = Decimal('7.15')

    is_draft = str(data.get('is_draft', 'false')).lower() == 'true'
    next_num = FDRRecord.objects.count() + 943
    fdr_code = f"FDR-{next_num:04d}"
    while FDRRecord.objects.filter(fdr_code=fdr_code).exists():
        next_num += 1
        fdr_code = f"FDR-{next_num:04d}"

    cert_file = request.FILES.get('fdr_certificate')
    letter_file = request.FILES.get('bank_letter')
    add_file = request.FILES.get('additional_doc')

    fdr = FDRRecord.objects.create(
        fdr_code=fdr_code,
        fdr_number=fdr_number,
        institution=institution,
        bank_name=bank_name,
        branch=(data.get('branch') or '').strip(),
        deposit_amount=deposit_amount,
        issue_date=issue_date,
        maturity_date=maturity_date,
        interest_rate=interest_rate,
        account_holder=(data.get('account_holder') or f"{institution.short_name} & Regional Officer, AICTE").strip(),
        bank_reference=(data.get('bank_reference') or f"TXN-{timezone.now().strftime('%m%d%H%M')}").strip(),
        verification_status='MACHINE_EXTRACTED' if not is_draft else 'REQUIRES_VERIFICATION',
        admin_status='DRAFT' if is_draft else 'PENDING_SCRUTINY',
        case_number=f"SCR-2026-{next_num}",
        fdr_certificate=cert_file,
        bank_letter=letter_file,
        additional_doc=add_file,
        certificate_filename=cert_file.name if cert_file else (data.get('certificate_filename') or ''),
        bank_letter_filename=letter_file.name if letter_file else (data.get('bank_letter_filename') or ''),
        additional_doc_filename=add_file.name if add_file else (data.get('additional_doc_filename') or ''),
        is_demo=False,
        created_by=request.user,
    )

    run_ocr_extraction_for_fdr(fdr)
    record_audit_log(
        request.user,
        institution.short_name,
        'Saved FDR Draft' if is_draft else 'Submitted New FDR',
        fdr.fdr_code,
        'New Submission',
        fdr.get_admin_status_display(),
        request=request,
    )
    if not is_draft:
        Notification.objects.create(
            title=f"New FDR Submitted: {fdr.fdr_number}",
            message=f"{institution.short_name} submitted {fdr.fdr_number} ({format_inr(fdr.deposit_amount)}) for OCR verification & scrutiny.",
            category='SCRUTINY',
            target_role='OFFICER',
            institution=institution,
            link_path=f"/ocr-verification?fdr={fdr.id}",
        )

    return Response(FDRRecordSerializer(fdr).data, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def fdr_detail(request, pk):
    fdr = get_object_or_404(_scoped_fdrs(request.user), pk=pk)
    return Response(FDRRecordSerializer(fdr).data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def fdr_ocr_action(request, pk):
    fdr = get_object_or_404(_scoped_fdrs(request.user), pk=pk)
    action = request.data.get('action')

    if action == 'update_field':
        field_id = request.data.get('field_id')
        field_obj = get_object_or_404(OCRExtractedField, pk=field_id, fdr=fdr)
        prev_val = field_obj.extracted_value
        prev_st = field_obj.get_status_display()
        new_val = request.data.get('value', prev_val)
        new_status = request.data.get('status')

        if new_status in ('OFFICER_REVIEWED', 'BANK_CONFIRMED') and request.user.role == User.ROLE_INSTITUTION:
            return Response(
                {'detail': 'Only authorized AICTE officers may mark a field as Officer Reviewed or Bank Confirmed.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        field_obj.extracted_value = new_val
        if new_status:
            field_obj.status = new_status
        elif request.user.role in ('OFFICER', 'ADMIN'):
            field_obj.status = 'OFFICER_REVIEWED'
        else:
            field_obj.status = 'INSTITUTION_CONFIRMED'
        field_obj.has_conflict = False
        field_obj.save()

        # Sync key fields back to FDRRecord when edited
        if field_obj.field_key == 'bank_name':
            fdr.bank_name = new_val
        elif field_obj.field_key == 'branch':
            fdr.branch = new_val
        elif field_obj.field_key == 'account_holder':
            fdr.account_holder = new_val
        elif field_obj.field_key == 'bank_reference':
            fdr.bank_reference = new_val
        elif field_obj.field_key == 'issue_date':
            d = _parse_date(new_val)
            if d:
                fdr.issue_date = d
        elif field_obj.field_key == 'maturity_date':
            d = _parse_date(new_val)
            if d:
                fdr.maturity_date = d
        fdr.save()

        record_audit_log(
            request.user,
            fdr.institution.short_name,
            f"Updated OCR Field ({field_obj.field_label})",
            fdr.fdr_code,
            f"{prev_val} ({prev_st})",
            f"{new_val} ({field_obj.get_status_display()})",
            request=request,
        )

    elif action == 'flag_discrepancy':
        field_name = request.data.get('field_name') or 'Maturity Date'
        extracted_value = request.data.get('extracted_value') or ''
        conflicting_value = request.data.get('conflicting_value') or 'Mismatch flagged during review'
        severity = request.data.get('severity') or 'MEDIUM'
        notes = request.data.get('notes') or 'Flagged during OCR verification workspace inspection.'
        disc_type = request.data.get('discrepancy_type') or 'OCR_DISAGREEMENT'

        Discrepancy.objects.create(
            fdr=fdr,
            discrepancy_type=disc_type,
            field_name=field_name,
            extracted_value=extracted_value,
            conflicting_value=conflicting_value,
            severity=severity,
            assigned_officer=request.user.get_full_name() or request.user.title or 'Scrutiny Officer',
            status='OPEN',
            resolution_notes=notes,
            history=[f"{timezone.now().strftime('%d/%m/%Y %H:%M')} — Flagged in OCR Workspace by {request.user.get_full_name() or request.user.username}"],
            is_demo=fdr.is_demo,
        )
        prev = fdr.get_verification_status_display()
        fdr.verification_status = 'DISCREPANCY_FLAGGED'
        fdr.admin_status = 'CLARIFICATION_REQUESTED'
        fdr.save()
        record_audit_log(
            request.user,
            fdr.institution.short_name,
            f"Flagged OCR Discrepancy ({field_name})",
            fdr.fdr_code,
            prev,
            fdr.get_verification_status_display(),
            request=request,
        )
        Notification.objects.create(
            title=f"Discrepancy Flagged on {fdr.fdr_number}",
            message=f"{field_name} flagged ({severity}): {notes}",
            category='DISCREPANCY',
            target_role='ALL',
            institution=fdr.institution,
            link_path='/discrepancies',
        )

    elif action == 'request_reupload':
        reason = (request.data.get('reason') or 'Scanned document clarity insufficient for verification.').strip()
        prev = fdr.get_admin_status_display()
        fdr.reupload_requested = True
        fdr.reupload_reason = reason
        fdr.admin_status = 'CLARIFICATION_REQUESTED'
        fdr.save()
        record_audit_log(
            request.user,
            fdr.institution.short_name,
            'Requested Document Re-upload',
            fdr.fdr_code,
            prev,
            'Clarification Requested',
            request=request,
        )
        Notification.objects.create(
            title=f"Re-upload Requested: {fdr.fdr_number}",
            message=reason,
            category='DISCREPANCY',
            target_role='INSTITUTION',
            institution=fdr.institution,
            link_path=f"/ocr-verification?fdr={fdr.id}",
        )

    elif action == 'rerun_ocr':
        prev = fdr.get_verification_status_display()
        diagnostics = run_ocr_extraction_for_fdr(fdr, use_llm=True)
        fdr.verification_status = (
            'DISCREPANCY_FLAGGED' if diagnostics.get('conflicts_found', 0) > 0 else 'MACHINE_EXTRACTED'
        )
        fdr.save()
        record_audit_log(
            request.user,
            fdr.institution.short_name,
            'Re-ran Multi-Engine OCR Scan',
            fdr.fdr_code,
            prev,
            fdr.get_verification_status_display(),
            request=request,
        )
        fdr.refresh_from_db()
        payload = FDRRecordSerializer(fdr).data
        payload['ocr_diagnostics'] = diagnostics
        return Response(payload)

    elif action == 'reupload_files':
        cert_file = request.FILES.get('fdr_certificate')
        letter_file = request.FILES.get('bank_letter')
        if not cert_file and not letter_file:
            return Response(
                {'detail': 'Please attach a replacement FDR certificate or supporting bank letter.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        prev = fdr.get_admin_status_display()
        if cert_file:
            fdr.fdr_certificate = cert_file
            fdr.certificate_filename = cert_file.name
        if letter_file:
            fdr.bank_letter = letter_file
            fdr.bank_letter_filename = letter_file.name
        fdr.reupload_requested = False
        fdr.reupload_reason = ''
        fdr.admin_status = 'PENDING_SCRUTINY'
        fdr.save()
        diagnostics = run_ocr_extraction_for_fdr(fdr, use_llm=True)
        fdr.verification_status = (
            'DISCREPANCY_FLAGGED' if diagnostics.get('conflicts_found', 0) > 0 else 'MACHINE_EXTRACTED'
        )
        fdr.save()
        record_audit_log(
            request.user,
            fdr.institution.short_name,
            'Uploaded Replacement Document & Re-ran OCR',
            fdr.fdr_code,
            prev,
            fdr.get_verification_status_display(),
            request=request,
        )
        Notification.objects.create(
            title=f"Replacement Scan Uploaded: {fdr.fdr_number}",
            message=f"Updated document uploaded for {fdr.fdr_number} and queued for verification.",
            category='OCR_COMPLETE',
            target_role='OFFICER',
            institution=fdr.institution,
            link_path=f"/ocr-verification?fdr={fdr.id}",
        )
        fdr.refresh_from_db()
        payload = FDRRecordSerializer(fdr).data
        payload['ocr_diagnostics'] = diagnostics
        return Response(payload)

    elif action in ('save_review', 'complete_verification'):
        # Bulk save edited field values if provided
        fields_payload = request.data.get('fields') or []
        for item in fields_payload:
            f_obj = fdr.ocr_fields.filter(id=item.get('id')).first()
            if f_obj and item.get('extracted_value') is not None:
                f_obj.extracted_value = item['extracted_value']
                f_obj.save()

        prev = fdr.get_verification_status_display()
        if action == 'complete_verification':
            if request.user.role in ('OFFICER', 'ADMIN'):
                fdr.verification_status = 'OFFICER_REVIEWED'
                fdr.ocr_fields.filter(has_conflict=False, status='MACHINE_EXTRACTED').update(status='OFFICER_REVIEWED')
            else:
                fdr.verification_status = 'INSTITUTION_CONFIRMED'
            if fdr.admin_status == 'DRAFT':
                fdr.admin_status = 'PENDING_SCRUTINY'
            fdr.save()
            record_audit_log(
                request.user,
                fdr.institution.short_name,
                'Completed OCR Verification',
                fdr.fdr_code,
                prev,
                fdr.get_verification_status_display(),
                request=request,
            )
        else:
            record_audit_log(
                request.user,
                fdr.institution.short_name,
                'Saved OCR Review Draft',
                fdr.fdr_code,
                prev,
                prev,
                request=request,
            )

    fdr.refresh_from_db()
    return Response(FDRRecordSerializer(fdr).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def discrepancy_list(request):
    qs = _scoped_discrepancies(request.user)
    dtype = (request.query_params.get('type') or '').strip()
    if dtype and dtype != 'All Discrepancy Types':
        type_map = {v: k for k, v in Discrepancy.TYPE_CHOICES}
        if dtype in type_map:
            qs = qs.filter(discrepancy_type=type_map[dtype])

    all_scoped = _scoped_discrepancies(request.user)
    kpis = {
        'open': all_scoped.exclude(status='RESOLVED').count(),
        'critical': all_scoped.filter(severity='CRITICAL').exclude(status='RESOLVED').count(),
        'resolved': all_scoped.filter(status='RESOLVED').count(),
        'pending_institution': all_scoped.filter(status__in=['PENDING_INSTITUTION', 'CLARIFICATION_SENT']).count(),
    }
    return Response({'kpis': kpis, 'results': DiscrepancySerializer(qs, many=True).data})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def discrepancy_action(request, pk):
    disc = get_object_or_404(_scoped_discrepancies(request.user), pk=pk)
    action = request.data.get('action')
    notes = (request.data.get('resolution_notes') or disc.resolution_notes or '').strip()
    prev_status = disc.get_status_display()
    actor = request.user.get_full_name() or request.user.username
    stamp = timezone.now().strftime('%d/%m/%Y %H:%M')

    if action == 'resolve':
        if request.user.role == User.ROLE_INSTITUTION:
            return Response(
                {'detail': 'Only an authorized AICTE officer can mark a discrepancy as Resolved.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        disc.status = 'RESOLVED'
        disc.resolution_notes = notes
        disc.history = list(disc.history or []) + [f"{stamp} — Marked Resolved by {actor}"]
        disc.save()
        # Check if any unresolved discrepancies remain on this FDR
        if not disc.fdr.discrepancies.exclude(status='RESOLVED').exists():
            disc.fdr.verification_status = 'OFFICER_REVIEWED'
            if disc.fdr.admin_status == 'CLARIFICATION_REQUESTED':
                disc.fdr.admin_status = 'PENDING_SCRUTINY'
            disc.fdr.save()
    elif action == 'escalate':
        disc.status = 'ESCALATED'
        disc.severity = 'CRITICAL'
        disc.resolution_notes = notes
        disc.history = list(disc.history or []) + [f"{stamp} — Escalated to Regional Officer by {actor}"]
        disc.save()
    elif action == 'submit_clarification':
        disc.status = 'OPEN'
        disc.resolution_notes = notes
        disc.history = list(disc.history or []) + [f"{stamp} — Institution clarification submitted by {actor}"]
        disc.save()

    record_audit_log(
        request.user,
        disc.fdr.institution.short_name,
        f"Discrepancy {action.replace('_', ' ').title()} ({disc.field_name})",
        disc.fdr.fdr_code,
        prev_status,
        disc.get_status_display(),
        request=request,
    )
    return Response(DiscrepancySerializer(disc).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def scrutiny_queue(request):
    qs = _scoped_fdrs(request.user).filter(
        admin_status__in=['PENDING_SCRUTINY', 'CLARIFICATION_REQUESTED', 'ACTIVE']
    ).order_by('priority', '-created_at')

    kpis = {
        'pending_queue': _scoped_fdrs(request.user).filter(admin_status='PENDING_SCRUTINY').count(),
        'high_priority': _scoped_fdrs(request.user).filter(priority='HIGH').count(),
        'clarification': _scoped_fdrs(request.user).filter(admin_status='CLARIFICATION_REQUESTED').count(),
        'overdue': _scoped_fdrs(request.user).filter(priority='OVERDUE').count(),
    }
    return Response({'kpis': kpis, 'results': FDRRecordSerializer(qs, many=True).data})


@api_view(['POST'])
@permission_classes([IsOfficerOrAdmin])
def scrutiny_decide(request, pk):
    fdr = get_object_or_404(FDRRecord, pk=pk)
    decision = request.data.get('decision')
    notes = (request.data.get('officer_notes') or '').strip()

    if not notes and decision in ('approve', 'reject', 'clarification'):
        return Response(
            {'detail': 'Mandatory Officer Scrutiny Notes must be entered before recording a regulatory decision.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    prev_state = fdr.get_admin_status_display()
    fdr.officer_notes = notes

    if decision == 'approve':
        fdr.admin_status = 'ACTIVE'
        fdr.verification_status = 'OFFICER_REVIEWED'
        action_label = 'Approved FDR (Officer Sign-Off)'
    elif decision == 'clarification':
        fdr.admin_status = 'CLARIFICATION_REQUESTED'
        action_label = 'Requested Institutional Clarification'
    elif decision == 'escalate':
        fdr.priority = 'HIGH'
        action_label = 'Escalated Scrutiny Case'
    elif decision == 'reject':
        fdr.admin_status = 'REJECTED'
        action_label = 'Rejected FDR Submission'
    else:
        return Response({'detail': 'Unsupported decision action.'}, status=status.HTTP_400_BAD_REQUEST)

    fdr.save()
    record_audit_log(
        request.user,
        fdr.institution.short_name,
        action_label,
        fdr.fdr_code,
        prev_state,
        fdr.get_admin_status_display(),
        request=request,
    )
    Notification.objects.create(
        title=f"Scrutiny Update: {fdr.fdr_number}",
        message=f"{action_label} by {request.user.get_full_name() or request.user.username}.",
        category='SCRUTINY',
        target_role='INSTITUTION',
        institution=fdr.institution,
        link_path='/fdr-repository',
    )
    return Response(FDRRecordSerializer(fdr).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def maturity_summary(request):
    qs = _scoped_fdrs(request.user)
    inst = (request.query_params.get('institution') or '').strip()
    bucket = (request.query_params.get('bucket') or '').strip()
    if inst and inst != 'All Institutions':
        qs = qs.filter(Q(institution__name__icontains=inst) | Q(institution__short_name__icontains=inst))

    today = timezone.localdate()
    buckets = {
        'expired': qs.filter(maturity_date__lt=today).count(),
        'within_30': qs.filter(maturity_date__gte=today, maturity_date__lte=today + timedelta(days=30)).count(),
        'within_60': qs.filter(maturity_date__gt=today + timedelta(days=30), maturity_date__lte=today + timedelta(days=60)).count(),
        'within_90': qs.filter(maturity_date__gt=today + timedelta(days=60), maturity_date__lte=today + timedelta(days=90)).count(),
        'longer_term': qs.filter(maturity_date__gt=today + timedelta(days=90)).count(),
    }

    obligations_qs = qs.order_by('maturity_date')
    if bucket == 'expired':
        obligations_qs = obligations_qs.filter(maturity_date__lt=today)
    elif bucket == 'within_30':
        obligations_qs = obligations_qs.filter(maturity_date__gte=today, maturity_date__lte=today + timedelta(days=30))
    elif bucket == 'within_60':
        obligations_qs = obligations_qs.filter(maturity_date__gt=today + timedelta(days=30), maturity_date__lte=today + timedelta(days=60))
    elif bucket == 'within_90':
        obligations_qs = obligations_qs.filter(maturity_date__gt=today + timedelta(days=60), maturity_date__lte=today + timedelta(days=90))
    elif bucket == 'longer_term':
        obligations_qs = obligations_qs.filter(maturity_date__gt=today + timedelta(days=90))
    else:
        obligations_qs = obligations_qs.filter(maturity_date__lte=today + timedelta(days=120))

    calendar_events = [
        {
            'date': rec.maturity_date.strftime('%Y-%m-%d'),
            'day': rec.maturity_date.day,
            'month': rec.maturity_date.month,
            'year': rec.maturity_date.year,
            'fdr_number': rec.fdr_number,
            'institution': rec.institution.short_name,
            'expired': rec.maturity_date < today,
        }
        for rec in qs
    ]

    return Response(
        {
            'buckets': buckets,
            'obligations': FDRRecordSerializer(obligations_qs, many=True).data,
            'calendar_events': calendar_events,
        }
    )


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def renewal_list_create(request):
    if request.method == 'GET':
        qs = RenewalReplacement.objects.select_related(
            'previous_fdr', 'previous_fdr__institution', 'new_fdr', 'new_fdr__institution'
        )
        if request.user.role == User.ROLE_INSTITUTION and request.user.institution_id:
            qs = qs.filter(previous_fdr__institution_id=request.user.institution_id)
        return Response({'results': RenewalReplacementSerializer(qs, many=True).data})

    prev_id = request.data.get('previous_fdr')
    prev_fdr = get_object_or_404(_scoped_fdrs(request.user), pk=prev_id)
    new_fdr_id = request.data.get('new_fdr')
    if new_fdr_id:
        new_fdr = get_object_or_404(_scoped_fdrs(request.user), pk=new_fdr_id)
    else:
        # Create replacement FDR record inline
        new_number = (request.data.get('new_fdr_number') or '').strip()
        new_maturity = _parse_date(request.data.get('new_maturity_date') or '')
        if not new_number or not new_maturity:
            return Response({'detail': 'Replacement FDR number and maturity date are required.'}, status=400)
        next_num = FDRRecord.objects.count() + 950
        new_fdr = FDRRecord.objects.create(
            fdr_code=f"FDR-{next_num:04d}",
            fdr_number=new_number,
            institution=prev_fdr.institution,
            bank_name=request.data.get('new_bank_name') or prev_fdr.bank_name,
            branch=prev_fdr.branch,
            deposit_amount=Decimal(str(request.data.get('new_amount') or prev_fdr.deposit_amount).replace('₹', '').replace(',', '')),
            issue_date=_parse_date(request.data.get('new_issue_date') or '') or timezone.localdate(),
            maturity_date=new_maturity,
            interest_rate=prev_fdr.interest_rate,
            account_holder=prev_fdr.account_holder,
            verification_status='INSTITUTION_CONFIRMED',
            admin_status='PENDING_SCRUTINY',
            is_demo=False,
            created_by=request.user,
        )
        run_ocr_extraction_for_fdr(new_fdr)

    ren = RenewalReplacement.objects.create(
        previous_fdr=prev_fdr,
        new_fdr=new_fdr,
        supporting_docs_summary=request.data.get('supporting_docs_summary') or 'Renewal Advice + Bank Confirmation Letter',
        verification_label=new_fdr.get_verification_status_display(),
        status='PENDING_REVIEW',
        is_demo=False,
    )
    record_audit_log(
        request.user,
        prev_fdr.institution.short_name,
        'Submitted FDR Renewal Replacement',
        new_fdr.fdr_code,
        prev_fdr.fdr_number,
        new_fdr.fdr_number,
        request=request,
    )
    return Response(RenewalReplacementSerializer(ren).data, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsOfficerOrAdmin])
def renewal_action(request, pk):
    ren = get_object_or_404(RenewalReplacement, pk=pk)
    action = request.data.get('action')
    notes = (request.data.get('officer_notes') or '').strip()
    prev = ren.get_status_display()

    if action == 'approve':
        ren.status = 'APPROVED'
        ren.decided_date = timezone.localdate()
        ren.officer_notes = notes
        ren.previous_fdr.admin_status = 'REPLACED'
        ren.previous_fdr.save()
        ren.new_fdr.admin_status = 'ACTIVE'
        ren.new_fdr.verification_status = 'OFFICER_REVIEWED'
        ren.new_fdr.save()
        act_msg = 'Approved FDR Replacement'
    elif action == 'clarification':
        ren.status = 'CLARIFICATION_REQUESTED'
        ren.officer_notes = notes
        act_msg = 'Requested Renewal Clarification'
    else:
        return Response({'detail': 'Invalid action.'}, status=400)

    ren.save()
    record_audit_log(
        request.user,
        ren.previous_fdr.institution.short_name,
        act_msg,
        ren.new_fdr.fdr_code,
        prev,
        ren.get_status_display(),
        request=request,
    )
    return Response(RenewalReplacementSerializer(ren).data)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def release_list_create(request):
    if request.method == 'GET':
        qs = ReleaseRequest.objects.select_related('fdr', 'fdr__institution')
        if request.user.role == User.ROLE_INSTITUTION and request.user.institution_id:
            qs = qs.filter(fdr__institution_id=request.user.institution_id)
        return Response({'results': ReleaseRequestSerializer(qs, many=True).data})

    fdr = get_object_or_404(_scoped_fdrs(request.user), pk=request.data.get('fdr'))
    req_num = f"REQ-REL-2026-{ReleaseRequest.objects.count() + 20:03d}"
    rel = ReleaseRequest.objects.create(
        request_number=req_num,
        fdr=fdr,
        current_stage=2,
        stage_label='Stage 2: Document Review',
        clearances=[
            {'id': 'tenure', 'label': '10-Year Tenure Completion Certificate', 'status': 'Verified'},
            {'id': 'nodues', 'label': 'No-Dues & Zero-Discrepancy Clearance', 'status': 'Pending'},
            {'id': 'ro_sign', 'label': 'Regional Officer Counter-Signature', 'status': 'Awaiting Sign-Off'},
        ],
        officer_remarks=request.data.get('officer_remarks') or '',
        history=[f"{timezone.localdate().strftime('%d/%m/%Y')}: Release request initiated by {request.user.get_full_name() or request.user.username}."],
        status='IN_PROGRESS',
        is_demo=False,
    )
    fdr.admin_status = 'RELEASE_REQUESTED'
    fdr.save()
    record_audit_log(
        request.user,
        fdr.institution.short_name,
        'Initiated Release Request',
        rel.request_number,
        'Active',
        'Stage 2',
        request=request,
    )
    return Response(ReleaseRequestSerializer(rel).data, status=status.HTTP_201_CREATED)


@api_view(['POST'])
@permission_classes([IsOfficerOrAdmin])
def release_action(request, pk):
    rel = get_object_or_404(ReleaseRequest, pk=pk)
    action = request.data.get('action')
    remarks = (request.data.get('officer_remarks') or rel.officer_remarks or '').strip()
    prev_stage = rel.stage_label
    actor = request.user.get_full_name() or request.user.username
    stamp = timezone.localdate().strftime('%d/%m/%Y')

    if request.data.get('clearances'):
        rel.clearances = request.data['clearances']

    if action == 'review':
        rel.current_stage = max(rel.current_stage, 3)
        rel.stage_label = 'Stage 3: Required Clearances'
        rel.history = list(rel.history or []) + [f"{stamp}: Document review updated by {actor}."]
    elif action == 'clarification':
        rel.status = 'CLARIFICATION_REQUESTED'
        rel.history = list(rel.history or []) + [f"{stamp}: Clarification requested by {actor}."]
    elif action == 'escalate':
        rel.status = 'ESCALATED'
        rel.current_stage = 4
        rel.stage_label = 'Stage 4: Officer Decision (Escalated)'
        rel.history = list(rel.history or []) + [f"{stamp}: Escalated to Regional Directorate by {actor}."]
    elif action == 'reject':
        rel.status = 'REJECTED'
        rel.current_stage = 5
        rel.stage_label = 'Stage 5: Release Rejected'
        rel.history = list(rel.history or []) + [f"{stamp}: Release rejected by {actor}."]
    elif action == 'approve':
        rel.status = 'APPROVED'
        rel.current_stage = 5
        rel.stage_label = 'Stage 5: Final Release Authorized'
        rel.clearances = [
            {**c, 'status': 'Verified' if c.get('id') == 'tenure' else 'Cleared'}
            for c in (rel.clearances or [])
        ]
        rel.history = list(rel.history or []) + [f"{stamp}: Release formally authorized by {actor}."]
        rel.fdr.admin_status = 'APPROVED'
        rel.fdr.save()
    else:
        return Response({'detail': 'Invalid release action.'}, status=400)

    rel.officer_remarks = remarks
    rel.save()
    record_audit_log(
        request.user,
        rel.fdr.institution.short_name,
        f"Release {action.title()}",
        rel.request_number,
        prev_stage,
        rel.stage_label,
        request=request,
    )
    return Response(ReleaseRequestSerializer(rel).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def ai_corpus(request):
    q = (request.query_params.get('q') or '').strip()
    qs = RegulatoryClause.objects.all()
    if q:
        qs = qs.filter(
            Q(doc_title__icontains=q)
            | Q(clause_ref__icontains=q)
            | Q(content__icontains=q)
            | Q(keywords__icontains=q)
        )
    return Response({'results': RegulatoryClauseSerializer(qs, many=True).data})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def ai_query(request):
    question = (request.data.get('question') or '').strip()
    fdr_id = request.data.get('fdr_id')
    history = request.data.get('history')
    if not question:
        return Response({'detail': 'Please enter a regulatory question.'}, status=400)
    result = query_regulatory_rag(question, fdr_id=fdr_id, history=history if isinstance(history, list) else None)
    record_audit_log(
        request.user,
        request.user.institution.short_name if request.user.institution else request.user.region,
        'Queried Regulatory AI Assistant',
        f"RAG-{timezone.now().strftime('%H%M%S')}",
        'Prompt Submitted',
        result['mode'],
        request=request,
    )
    return Response(result)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def reports_summary(request):
    qs = _scoped_fdrs(request.user)
    start_date = _parse_date(request.query_params.get('start_date') or '')
    end_date = _parse_date(request.query_params.get('end_date') or '')
    inst = (request.query_params.get('institution') or '').strip()

    if start_date:
        qs = qs.filter(issue_date__gte=start_date)
    if end_date:
        qs = qs.filter(issue_date__lte=end_date)
    if inst and inst != 'All Institutions':
        qs = qs.filter(Q(institution__name__icontains=inst) | Q(institution__short_name__icontains=inst))

    today = timezone.localdate()
    inst_count = qs.values('institution').distinct().count()
    bank_groups = list(qs.values('bank_name').annotate(cnt=Count('id'), total=Sum('deposit_amount')).order_by('-cnt'))
    total_amt = qs.aggregate(s=Sum('deposit_amount'))['s'] or Decimal('0')
    mat_90 = qs.filter(maturity_date__lte=today + timedelta(days=90))
    mat_90_amt = mat_90.aggregate(s=Sum('deposit_amount'))['s'] or Decimal('0')

    ocr_total = OCRExtractedField.objects.filter(fdr__in=qs).count()
    ocr_agreed = OCRExtractedField.objects.filter(fdr__in=qs, has_conflict=False).count()
    consensus_pct = round((ocr_agreed / ocr_total * 100), 1) if ocr_total else 100.0

    pending_cnt = qs.filter(admin_status='PENDING_SCRUTINY').count()
    open_disc_cnt = Discrepancy.objects.filter(fdr__in=qs).exclude(status='RESOLVED').count()
    rel_auth_cnt = ReleaseRequest.objects.filter(fdr__in=qs, status='APPROVED').count()

    top_bank = bank_groups[0]['bank_name'] if bank_groups else 'N/A'
    top_bank_pct = round((bank_groups[0]['cnt'] / qs.count() * 100)) if bank_groups and qs.count() else 0

    return Response(
        {
            'modules': [
                {'key': 'institutions', 'title': 'Institution-wise FDR Summary', 'value': f"{inst_count} Institutions", 'subtitle': '100% mapped to AICTE IDs'},
                {'key': 'banks', 'title': 'Bank-wise Distribution', 'value': f"{len(bank_groups)} Public/Scheduled Banks", 'subtitle': f"{top_bank} leads at {top_bank_pct}% share"},
                {'key': 'exposure', 'title': 'Total Deposit Exposure', 'value': format_inr_crore(total_amt), 'subtitle': f"{format_inr(total_amt)} active corpus"},
                {'key': 'maturity', 'title': 'Maturity Forecast', 'value': f"{mat_90.count()} FDRs ≤ 90d", 'subtitle': f"{format_inr_crore(mat_90_amt)} due for renewal"},
                {'key': 'ocr', 'title': 'Verification Performance', 'value': f"{consensus_pct}% Consensus", 'subtitle': '3-engine OCR field agreement'},
                {'key': 'scrutiny', 'title': 'Pending Scrutiny', 'value': f"{pending_cnt} Cases", 'subtitle': 'Active regulatory review queue'},
                {'key': 'discrepancy', 'title': 'Discrepancy Analysis', 'value': f"{open_disc_cnt} Open", 'subtitle': 'Flagged fields & missing letters'},
                {'key': 'releases', 'title': 'Release / Refund History', 'value': f"{rel_auth_cnt} Authorized", 'subtitle': 'Completed release clearances'},
            ],
            'bank_breakdown': [
                {'bank_name': b['bank_name'], 'count': b['cnt'], 'total_formatted': format_inr(b['total'])}
                for b in bank_groups
            ],
            'records': FDRRecordSerializer(qs[:25], many=True).data,
        }
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def reports_export(request):
    fmt = (request.query_params.get('fmt') or 'csv').lower()
    qs = _scoped_fdrs(request.user)
    inst = (request.query_params.get('institution') or '').strip()
    if inst and inst != 'All Institutions':
        qs = qs.filter(Q(institution__name__icontains=inst) | Q(institution__short_name__icontains=inst))

    if fmt == 'pdf':
        buf = io.BytesIO()
        doc = SimpleDocTemplate(buf, pagesize=A4)
        styles = getSampleStyleSheet()
        elements = [
            Paragraph('FDR360 — Regulatory Deposit & Compliance Report', styles['Heading2']),
            Paragraph(f"Generated: {timezone.localtime().strftime('%d/%m/%Y %H:%M')} | Records: {qs.count()}", styles['Normal']),
            Spacer(1, 12),
        ]
        table_data = [['FDR Code', 'FDR Number', 'Institution', 'Bank', 'Amount', 'Maturity', 'Verification']]
        for r in qs:
            table_data.append([
                r.fdr_code,
                r.fdr_number,
                r.institution.short_name,
                r.bank_name,
                format_inr(r.deposit_amount),
                r.maturity_date.strftime('%d/%m/%Y'),
                r.get_verification_status_display(),
            ])
        t = Table(table_data, repeatRows=1)
        t.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#330072')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('FONTSIZE', (0, 0), (-1, -1), 8),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#D4CDD9')),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#F8F7FA')]),
        ]))
        elements.append(t)
        doc.build(elements)
        buf.seek(0)
        resp = HttpResponse(buf.getvalue(), content_type='application/pdf')
        resp['Content-Disposition'] = 'attachment; filename="fdr360_regulatory_report.pdf"'
        return resp

    resp = HttpResponse(content_type='text/csv')
    resp['Content-Disposition'] = 'attachment; filename="fdr360_regulatory_report.csv"'
    writer = csv.writer(resp)
    writer.writerow(['FDR ID', 'FDR Number', 'Institution', 'AICTE ID', 'Bank', 'Amount (INR)', 'Issue Date', 'Maturity Date', 'Verification Status', 'Admin Status'])
    for r in qs:
        writer.writerow([
            r.fdr_code,
            r.fdr_number,
            r.institution.name,
            r.institution.aicte_id,
            r.bank_name,
            str(r.deposit_amount),
            r.issue_date.strftime('%d/%m/%Y'),
            r.maturity_date.strftime('%d/%m/%Y'),
            r.get_verification_status_display(),
            r.get_admin_status_display(),
        ])
    return resp


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def audit_log_list(request):
    qs = AuditLog.objects.all()
    q = (request.query_params.get('q') or '').strip()
    date_str = (request.query_params.get('date') or '').strip()
    if q:
        qs = qs.filter(
            Q(record_id__icontains=q)
            | Q(user_name__icontains=q)
            | Q(action__icontains=q)
            | Q(institution_name__icontains=q)
        )
    if date_str:
        d = _parse_date(date_str)
        if d:
            qs = qs.filter(timestamp__date=d)
    if request.query_params.get('export') == 'csv':
        resp = HttpResponse(content_type='text/csv')
        resp['Content-Disposition'] = 'attachment; filename="fdr360_audit_logs.csv"'
        writer = csv.writer(resp)
        writer.writerow(['Timestamp', 'User', 'Role', 'Institution', 'Action', 'Record ID', 'Previous State', 'New State', 'Session Ref'])
        for row in qs:
            writer.writerow([
                timezone.localtime(row.timestamp).strftime('%d/%m/%Y %H:%M:%S'),
                row.user_name,
                row.user_role,
                row.institution_name,
                row.action,
                row.record_id,
                row.previous_state,
                row.new_state,
                row.session_ref,
            ])
        return resp
    return Response({'results': AuditLogSerializer(qs[:100], many=True).data})


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def notification_list(request):
    if request.method == 'POST':
        action = request.data.get('action')
        if action == 'mark_all_read':
            Notification.objects.update(is_read=True)
        elif request.data.get('id'):
            Notification.objects.filter(pk=request.data['id']).update(is_read=True)
        return Response({'ok': True})

    qs = Notification.objects.all()
    if request.user.role == User.ROLE_INSTITUTION and request.user.institution_id:
        qs = qs.filter(Q(institution_id=request.user.institution_id) | Q(institution__isnull=True))
    return Response({
        'unread_count': qs.filter(is_read=False).count(),
        'results': NotificationSerializer(qs[:20], many=True).data,
    })


@api_view(['GET', 'PUT'])
@permission_classes([IsAuthenticated])
def admin_overview(request):
    cfg = RegulatorySettings.objects.first() or RegulatorySettings.objects.create()
    if request.method == 'PUT':
        if request.user.role != User.ROLE_ADMIN:
            return Response(
                {'detail': 'Only Platform Administrators may update regulatory settings.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        ser = RegulatorySettingsSerializer(cfg, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        record_audit_log(
            request.user,
            'System',
            'Updated Regulatory Rule Settings',
            cfg.rule_profile_code,
            'Previous Config',
            f"{cfg.rule_profile_code} | {cfg.ocr_consensus_threshold}",
            request=request,
        )
        return Response(ser.data)

    health = check_system_health()
    institutions = InstitutionSerializer(Institution.objects.all(), many=True).data
    users = UserSerializer(User.objects.select_related('institution').all(), many=True).data
    return Response(
        {
            'health': health,
            'settings': RegulatorySettingsSerializer(cfg).data,
            'institutions': institutions,
            'users': users,
        }
    )


@api_view(['POST'])
@permission_classes([IsAdminRole])
def admin_create_institution(request):
    ser = InstitutionSerializer(data=request.data)
    ser.is_valid(raise_exception=True)
    inst = ser.save()
    record_audit_log(
        request.user,
        inst.short_name,
        'Registered AICTE Institution',
        inst.aicte_id,
        'None',
        'Active',
        request=request,
    )
    return Response(InstitutionSerializer(inst).data, status=201)


@api_view(['PATCH'])
@permission_classes([IsAdminRole])
def admin_toggle_user(request, pk):
    target = get_object_or_404(User, pk=pk)
    prev = f"{target.role} ({'Active' if target.is_active else 'Disabled'})"
    if 'role' in request.data and request.data['role'] in ('INSTITUTION', 'OFFICER', 'ADMIN'):
        target.role = request.data['role']
        target.title = dict(User.ROLE_CHOICES).get(target.role, target.title)
    if 'is_active' in request.data:
        target.is_active = bool(request.data['is_active'])
    target.save()
    record_audit_log(
        request.user,
        target.institution.short_name if target.institution else target.region,
        'Updated User Permissions',
        target.username,
        prev,
        f"{target.role} ({'Active' if target.is_active else 'Disabled'})",
        request=request,
    )
    return Response(UserSerializer(target).data)
