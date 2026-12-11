from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone


class Institution(models.Model):
    name = models.CharField(max_length=255)
    short_name = models.CharField(max_length=100)
    aicte_id = models.CharField(max_length=64, unique=True)
    address = models.TextField(blank=True, default='')
    region = models.CharField(max_length=100, default='AICTE Western Region')
    authorized_rep = models.CharField(max_length=255, blank=True, default='')
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return f"{self.short_name} ({self.aicte_id})"


class User(AbstractUser):
    ROLE_INSTITUTION = 'INSTITUTION'
    ROLE_OFFICER = 'OFFICER'
    ROLE_ADMIN = 'ADMIN'
    ROLE_CHOICES = [
        (ROLE_INSTITUTION, 'Institutional Nodal Officer'),
        (ROLE_OFFICER, 'Scrutiny Officer'),
        (ROLE_ADMIN, 'Platform Administrator'),
    ]

    role = models.CharField(max_length=24, choices=ROLE_CHOICES, default=ROLE_INSTITUTION)
    title = models.CharField(max_length=120, default='Institutional Nodal Officer')
    institution = models.ForeignKey(
        Institution, null=True, blank=True, on_delete=models.SET_NULL, related_name='users'
    )
    initials = models.CharField(max_length=8, default='SO')
    region = models.CharField(max_length=100, default='AICTE Western Region')

    def __str__(self):
        return f"{self.get_full_name() or self.username} ({self.role})"


class RegulatorySettings(models.Model):
    rule_profile_code = models.CharField(max_length=64, default='AICTE-STD-2026')
    ocr_consensus_threshold = models.CharField(max_length=64, default='3/3 Engines')
    maturity_alert_days = models.CharField(max_length=64, default='30d / 60d / 90d')
    min_deposit_ug_engg = models.DecimalField(max_digits=14, decimal_places=2, default=3500000)
    min_tenure_years = models.PositiveIntegerField(default=10)
    rbac_enforced = models.BooleanField(default=True)
    ollama_url = models.CharField(max_length=255, default='http://localhost:11434')
    ollama_model = models.CharField(max_length=120, default='llama3.1:8b-instruct')
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = 'Regulatory Settings'


class FDRRecord(models.Model):
    VERIFICATION_CHOICES = [
        ('MACHINE_EXTRACTED', 'Machine Extracted'),
        ('INSTITUTION_CONFIRMED', 'Institution Confirmed'),
        ('OFFICER_REVIEWED', 'Officer Reviewed'),
        ('BANK_CONFIRMED', 'Bank Confirmed'),
        ('DISCREPANCY_FLAGGED', 'Discrepancy Flagged'),
        ('REQUIRES_VERIFICATION', 'Requires Verification'),
    ]

    ADMIN_STATUS_CHOICES = [
        ('DRAFT', 'Draft'),
        ('PENDING_SCRUTINY', 'Pending Scrutiny'),
        ('ACTIVE', 'Active'),
        ('CLARIFICATION_REQUESTED', 'Clarification Requested'),
        ('RENEWAL_DUE', 'Renewal Due'),
        ('RELEASE_REQUESTED', 'Release Requested'),
        ('APPROVED', 'Approved'),
        ('REJECTED', 'Rejected'),
        ('REPLACED', 'Replaced'),
    ]

    PRIORITY_CHOICES = [
        ('NORMAL', 'Normal'),
        ('HIGH', 'High Priority'),
        ('OVERDUE', 'Overdue'),
    ]

    fdr_code = models.CharField(max_length=32, unique=True)
    fdr_number = models.CharField(max_length=80, unique=True)
    institution = models.ForeignKey(Institution, on_delete=models.CASCADE, related_name='fdrs')
    bank_name = models.CharField(max_length=150)
    branch = models.CharField(max_length=150, blank=True, default='')
    deposit_amount = models.DecimalField(max_digits=14, decimal_places=2)
    issue_date = models.DateField()
    maturity_date = models.DateField()
    interest_rate = models.DecimalField(max_digits=5, decimal_places=2, default=7.15)
    account_holder = models.CharField(max_length=255, blank=True, default='')
    bank_reference = models.CharField(max_length=120, blank=True, default='')

    verification_status = models.CharField(
        max_length=32, choices=VERIFICATION_CHOICES, default='REQUIRES_VERIFICATION'
    )
    admin_status = models.CharField(
        max_length=32, choices=ADMIN_STATUS_CHOICES, default='PENDING_SCRUTINY'
    )
    priority = models.CharField(max_length=16, choices=PRIORITY_CHOICES, default='NORMAL')
    case_number = models.CharField(max_length=40, blank=True, default='')

    fdr_certificate = models.FileField(upload_to='fdr_certificates/', null=True, blank=True)
    bank_letter = models.FileField(upload_to='bank_letters/', null=True, blank=True)
    additional_doc = models.FileField(upload_to='additional_docs/', null=True, blank=True)

    certificate_filename = models.CharField(max_length=255, blank=True, default='')
    bank_letter_filename = models.CharField(max_length=255, blank=True, default='')
    additional_doc_filename = models.CharField(max_length=255, blank=True, default='')

    rule_findings = models.JSONField(default=list, blank=True)
    ai_advisory = models.TextField(blank=True, default='')
    officer_notes = models.TextField(blank=True, default='')
    reupload_requested = models.BooleanField(default=False)
    reupload_reason = models.TextField(blank=True, default='')

    is_demo = models.BooleanField(default=True)
    created_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at', 'fdr_code']

    def __str__(self):
        return f"{self.fdr_code} ({self.fdr_number})"


class OCRExtractedField(models.Model):
    STATUS_CHOICES = [
        ('MACHINE_EXTRACTED', 'Machine Extracted'),
        ('INSTITUTION_CONFIRMED', 'Institution Confirmed'),
        ('OFFICER_REVIEWED', 'Officer Reviewed'),
        ('BANK_CONFIRMED', 'Bank Confirmed'),
        ('DISAGREEMENT', 'Disagreement'),
    ]

    fdr = models.ForeignKey(FDRRecord, on_delete=models.CASCADE, related_name='ocr_fields')
    field_key = models.CharField(max_length=64)
    field_label = models.CharField(max_length=100)
    roi_tag = models.CharField(max_length=32, blank=True, default='')
    extracted_value = models.CharField(max_length=255)
    paddle_value = models.CharField(max_length=255, blank=True, default='')
    tesseract_value = models.CharField(max_length=255, blank=True, default='')
    easyocr_value = models.CharField(max_length=255, blank=True, default='')
    confidence = models.FloatField(default=98.0)
    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default='MACHINE_EXTRACTED')
    has_conflict = models.BooleanField(default=False)
    is_critical = models.BooleanField(default=False)
    order_index = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order_index', 'id']
        unique_together = [('fdr', 'field_key')]


class Discrepancy(models.Model):
    TYPE_CHOICES = [
        ('AMOUNT_MISMATCH', 'Amount mismatch'),
        ('FDR_NUMBER_MISMATCH', 'FDR number mismatch'),
        ('DATE_INCONSISTENCY', 'Date inconsistency'),
        ('INSTITUTION_NAME_MISMATCH', 'Institution name mismatch'),
        ('MISSING_DOCUMENT', 'Missing supporting document'),
        ('OCR_DISAGREEMENT', 'OCR disagreement'),
    ]

    SEVERITY_CHOICES = [
        ('CRITICAL', 'Critical'),
        ('HIGH', 'High'),
        ('MEDIUM', 'Medium'),
        ('LOW', 'Low'),
    ]

    STATUS_CHOICES = [
        ('OPEN', 'Open'),
        ('PENDING_INSTITUTION', 'Pending Institution'),
        ('CLARIFICATION_SENT', 'Clarification Sent'),
        ('ESCALATED', 'Escalated'),
        ('RESOLVED', 'Resolved'),
    ]

    fdr = models.ForeignKey(FDRRecord, on_delete=models.CASCADE, related_name='discrepancies')
    discrepancy_type = models.CharField(max_length=40, choices=TYPE_CHOICES)
    field_name = models.CharField(max_length=100)
    extracted_value = models.CharField(max_length=255)
    conflicting_value = models.CharField(max_length=255)
    severity = models.CharField(max_length=16, choices=SEVERITY_CHOICES, default='MEDIUM')
    detected_date = models.DateField(default=timezone.localdate)
    assigned_officer = models.CharField(max_length=120, default='Scrutiny Officer')
    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default='OPEN')
    resolution_notes = models.TextField(blank=True, default='')
    history = models.JSONField(default=list, blank=True)
    is_demo = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']


class RenewalReplacement(models.Model):
    STATUS_CHOICES = [
        ('PENDING_REVIEW', 'Pending Review'),
        ('CLARIFICATION_REQUESTED', 'Clarification Requested'),
        ('APPROVED', 'Approved'),
        ('REJECTED', 'Rejected'),
    ]

    previous_fdr = models.ForeignKey(
        FDRRecord, on_delete=models.CASCADE, related_name='replaced_by_records'
    )
    new_fdr = models.ForeignKey(
        FDRRecord, on_delete=models.CASCADE, related_name='replaces_records'
    )
    supporting_docs_summary = models.CharField(
        max_length=255, default='Renewal Advice + Bank Confirmation Letter'
    )
    verification_label = models.CharField(max_length=64, default='Officer Reviewed')
    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default='PENDING_REVIEW')
    submitted_date = models.DateField(default=timezone.localdate)
    decided_date = models.DateField(null=True, blank=True)
    officer_notes = models.TextField(blank=True, default='')
    is_demo = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-submitted_date', '-id']


class ReleaseRequest(models.Model):
    STATUS_CHOICES = [
        ('IN_PROGRESS', 'In Progress'),
        ('CLARIFICATION_REQUESTED', 'Clarification Requested'),
        ('ESCALATED', 'Escalated'),
        ('APPROVED', 'Approved'),
        ('REJECTED', 'Rejected'),
    ]

    request_number = models.CharField(max_length=40, unique=True)
    fdr = models.ForeignKey(FDRRecord, on_delete=models.CASCADE, related_name='release_requests')
    current_stage = models.PositiveIntegerField(default=3)
    stage_label = models.CharField(max_length=100, default='Stage 3: Required Clearances')
    clearances = models.JSONField(default=list, blank=True)
    officer_remarks = models.TextField(blank=True, default='')
    history = models.JSONField(default=list, blank=True)
    status = models.CharField(max_length=32, choices=STATUS_CHOICES, default='IN_PROGRESS')
    submitted_date = models.DateField(default=timezone.localdate)
    is_demo = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-submitted_date', '-id']


class RegulatoryClause(models.Model):
    doc_title = models.CharField(max_length=255)
    doc_filename = models.CharField(max_length=255)
    version = models.CharField(max_length=64)
    clause_ref = models.CharField(max_length=100)
    page_ref = models.CharField(max_length=64)
    content = models.TextField()
    keywords = models.CharField(max_length=255, blank=True, default='')

    class Meta:
        ordering = ['doc_title', 'clause_ref']


class AuditLog(models.Model):
    timestamp = models.DateTimeField(default=timezone.now)
    user_name = models.CharField(max_length=120)
    user_role = models.CharField(max_length=80)
    institution_name = models.CharField(max_length=255)
    action = models.CharField(max_length=255)
    record_id = models.CharField(max_length=64)
    previous_state = models.CharField(max_length=120)
    new_state = models.CharField(max_length=120)
    session_ref = models.CharField(max_length=64)
    ip_address = models.CharField(max_length=64, default='127.0.0.1')

    class Meta:
        ordering = ['-timestamp', '-id']


class Notification(models.Model):
    CATEGORY_CHOICES = [
        ('MATURITY', 'Maturity'),
        ('DISCREPANCY', 'Discrepancy'),
        ('SCRUTINY', 'Scrutiny'),
        ('RELEASE', 'Release'),
        ('SYSTEM', 'System'),
    ]

    title = models.CharField(max_length=200)
    message = models.TextField()
    category = models.CharField(max_length=24, choices=CATEGORY_CHOICES, default='SYSTEM')
    target_role = models.CharField(max_length=24, default='ALL')
    institution = models.ForeignKey(
        Institution, null=True, blank=True, on_delete=models.CASCADE
    )
    link_path = models.CharField(max_length=120, default='/dashboard')
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
