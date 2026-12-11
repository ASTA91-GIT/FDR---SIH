from django.utils import timezone
from rest_framework import serializers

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
from .services import format_inr


class InstitutionSerializer(serializers.ModelSerializer):
    fdr_count = serializers.IntegerField(source='fdrs.count', read_only=True)

    class Meta:
        model = Institution
        fields = [
            'id',
            'name',
            'short_name',
            'aicte_id',
            'address',
            'region',
            'authorized_rep',
            'is_active',
            'fdr_count',
        ]


class UserSerializer(serializers.ModelSerializer):
    institution_name = serializers.CharField(source='institution.name', read_only=True, default='')
    institution_short = serializers.CharField(source='institution.short_name', read_only=True, default='')
    institution_aicte_id = serializers.CharField(source='institution.aicte_id', read_only=True, default='')
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'email',
            'first_name',
            'last_name',
            'full_name',
            'role',
            'title',
            'initials',
            'region',
            'institution',
            'institution_name',
            'institution_short',
            'institution_aicte_id',
            'is_active',
        ]

    def get_full_name(self, obj):
        return obj.get_full_name() or obj.username


class OCRExtractedFieldSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = OCRExtractedField
        fields = [
            'id',
            'field_key',
            'field_label',
            'roi_tag',
            'extracted_value',
            'paddle_value',
            'tesseract_value',
            'easyocr_value',
            'confidence',
            'status',
            'status_display',
            'has_conflict',
            'is_critical',
            'order_index',
        ]


class FDRRecordSerializer(serializers.ModelSerializer):
    institution_name = serializers.CharField(source='institution.name', read_only=True)
    institution_short = serializers.CharField(source='institution.short_name', read_only=True)
    institution_aicte_id = serializers.CharField(source='institution.aicte_id', read_only=True)
    verification_status_display = serializers.CharField(source='get_verification_status_display', read_only=True)
    admin_status_display = serializers.CharField(source='get_admin_status_display', read_only=True)
    priority_display = serializers.CharField(source='get_priority_display', read_only=True)
    amount_formatted = serializers.SerializerMethodField()
    issue_date_display = serializers.SerializerMethodField()
    maturity_date_display = serializers.SerializerMethodField()
    remaining_days = serializers.SerializerMethodField()
    discrepancy_count = serializers.IntegerField(source='discrepancies.count', read_only=True)
    ocr_fields = OCRExtractedFieldSerializer(many=True, read_only=True)

    class Meta:
        model = FDRRecord
        fields = [
            'id',
            'fdr_code',
            'fdr_number',
            'institution',
            'institution_name',
            'institution_short',
            'institution_aicte_id',
            'bank_name',
            'branch',
            'deposit_amount',
            'amount_formatted',
            'issue_date',
            'issue_date_display',
            'maturity_date',
            'maturity_date_display',
            'remaining_days',
            'interest_rate',
            'account_holder',
            'bank_reference',
            'verification_status',
            'verification_status_display',
            'admin_status',
            'admin_status_display',
            'priority',
            'priority_display',
            'case_number',
            'fdr_certificate',
            'bank_letter',
            'additional_doc',
            'certificate_filename',
            'bank_letter_filename',
            'additional_doc_filename',
            'rule_findings',
            'ai_advisory',
            'officer_notes',
            'reupload_requested',
            'reupload_reason',
            'discrepancy_count',
            'ocr_fields',
            'is_demo',
            'created_at',
            'updated_at',
        ]

    def get_amount_formatted(self, obj):
        return format_inr(obj.deposit_amount)

    def get_issue_date_display(self, obj):
        return obj.issue_date.strftime('%d/%m/%Y') if obj.issue_date else ''

    def get_maturity_date_display(self, obj):
        return obj.maturity_date.strftime('%d/%m/%Y') if obj.maturity_date else ''

    def get_remaining_days(self, obj):
        if not obj.maturity_date:
            return None
        return (obj.maturity_date - timezone.localdate()).days


class DiscrepancySerializer(serializers.ModelSerializer):
    fdr_number = serializers.CharField(source='fdr.fdr_number', read_only=True)
    fdr_code = serializers.CharField(source='fdr.fdr_code', read_only=True)
    institution_short = serializers.CharField(source='fdr.institution.short_name', read_only=True)
    type_display = serializers.CharField(source='get_discrepancy_type_display', read_only=True)
    severity_display = serializers.CharField(source='get_severity_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    detected_date_display = serializers.SerializerMethodField()

    class Meta:
        model = Discrepancy
        fields = [
            'id',
            'fdr',
            'fdr_code',
            'fdr_number',
            'institution_short',
            'discrepancy_type',
            'type_display',
            'field_name',
            'extracted_value',
            'conflicting_value',
            'severity',
            'severity_display',
            'detected_date',
            'detected_date_display',
            'assigned_officer',
            'status',
            'status_display',
            'resolution_notes',
            'history',
            'is_demo',
        ]

    def get_detected_date_display(self, obj):
        return obj.detected_date.strftime('%d/%m/%Y') if obj.detected_date else ''


class RenewalReplacementSerializer(serializers.ModelSerializer):
    previous_fdr_number = serializers.CharField(source='previous_fdr.fdr_number', read_only=True)
    previous_bank = serializers.CharField(source='previous_fdr.bank_name', read_only=True)
    previous_amount = serializers.SerializerMethodField()
    previous_maturity = serializers.SerializerMethodField()
    new_fdr_number = serializers.CharField(source='new_fdr.fdr_number', read_only=True)
    new_bank = serializers.CharField(source='new_fdr.bank_name', read_only=True)
    new_amount = serializers.SerializerMethodField()
    new_maturity = serializers.SerializerMethodField()
    institution_short = serializers.CharField(source='previous_fdr.institution.short_name', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    submitted_date_display = serializers.SerializerMethodField()
    decided_date_display = serializers.SerializerMethodField()

    class Meta:
        model = RenewalReplacement
        fields = [
            'id',
            'previous_fdr',
            'previous_fdr_number',
            'previous_bank',
            'previous_amount',
            'previous_maturity',
            'new_fdr',
            'new_fdr_number',
            'new_bank',
            'new_amount',
            'new_maturity',
            'institution_short',
            'supporting_docs_summary',
            'verification_label',
            'status',
            'status_display',
            'submitted_date',
            'submitted_date_display',
            'decided_date',
            'decided_date_display',
            'officer_notes',
            'is_demo',
        ]

    def get_previous_amount(self, obj):
        return format_inr(obj.previous_fdr.deposit_amount)

    def get_previous_maturity(self, obj):
        return obj.previous_fdr.maturity_date.strftime('%d/%m/%Y')

    def get_new_amount(self, obj):
        return format_inr(obj.new_fdr.deposit_amount)

    def get_new_maturity(self, obj):
        return obj.new_fdr.maturity_date.strftime('%d/%m/%Y')

    def get_submitted_date_display(self, obj):
        return obj.submitted_date.strftime('%d/%m/%Y') if obj.submitted_date else ''

    def get_decided_date_display(self, obj):
        return obj.decided_date.strftime('%d/%m/%Y') if obj.decided_date else ''


class ReleaseRequestSerializer(serializers.ModelSerializer):
    fdr_number = serializers.CharField(source='fdr.fdr_number', read_only=True)
    fdr_code = serializers.CharField(source='fdr.fdr_code', read_only=True)
    institution_name = serializers.CharField(source='fdr.institution.name', read_only=True)
    amount_formatted = serializers.SerializerMethodField()
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    submitted_date_display = serializers.SerializerMethodField()

    class Meta:
        model = ReleaseRequest
        fields = [
            'id',
            'request_number',
            'fdr',
            'fdr_code',
            'fdr_number',
            'institution_name',
            'amount_formatted',
            'current_stage',
            'stage_label',
            'clearances',
            'officer_remarks',
            'history',
            'status',
            'status_display',
            'submitted_date',
            'submitted_date_display',
            'is_demo',
        ]

    def get_amount_formatted(self, obj):
        return format_inr(obj.fdr.deposit_amount)

    def get_submitted_date_display(self, obj):
        return obj.submitted_date.strftime('%d/%m/%Y') if obj.submitted_date else ''


class RegulatoryClauseSerializer(serializers.ModelSerializer):
    class Meta:
        model = RegulatoryClause
        fields = ['id', 'doc_title', 'doc_filename', 'version', 'clause_ref', 'page_ref', 'content', 'keywords']


class AuditLogSerializer(serializers.ModelSerializer):
    timestamp_display = serializers.SerializerMethodField()

    class Meta:
        model = AuditLog
        fields = [
            'id',
            'timestamp',
            'timestamp_display',
            'user_name',
            'user_role',
            'institution_name',
            'action',
            'record_id',
            'previous_state',
            'new_state',
            'session_ref',
            'ip_address',
        ]

    def get_timestamp_display(self, obj):
        local_dt = timezone.localtime(obj.timestamp)
        return local_dt.strftime('%d/%m/%Y %H:%M:%S')


class NotificationSerializer(serializers.ModelSerializer):
    created_display = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = [
            'id',
            'title',
            'message',
            'category',
            'target_role',
            'institution',
            'link_path',
            'is_read',
            'created_at',
            'created_display',
        ]

    def get_created_display(self, obj):
        return timezone.localtime(obj.created_at).strftime('%d/%m/%Y %H:%M')


class RegulatorySettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = RegulatorySettings
        fields = [
            'id',
            'rule_profile_code',
            'ocr_consensus_threshold',
            'maturity_alert_days',
            'min_deposit_ug_engg',
            'min_tenure_years',
            'rbac_enforced',
            'ollama_url',
            'ollama_model',
            'updated_at',
        ]
