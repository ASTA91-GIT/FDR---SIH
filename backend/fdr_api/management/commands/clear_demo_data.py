from django.core.management.base import BaseCommand

from fdr_api.models import (
    AuditLog,
    Discrepancy,
    FDRRecord,
    Notification,
    OCRExtractedField,
    ReleaseRequest,
    RenewalReplacement,
)


class Command(BaseCommand):
    help = 'Remove all pre-inserted transactional/demo FDR records while preserving auth, institutions, and RAG rules.'

    def handle(self, *args, **options):
        deleted_releases, _ = ReleaseRequest.objects.all().delete()
        deleted_renewals, _ = RenewalReplacement.objects.all().delete()
        deleted_discrepancies, _ = Discrepancy.objects.all().delete()
        deleted_ocr, _ = OCRExtractedField.objects.all().delete()
        deleted_fdrs, _ = FDRRecord.objects.all().delete()
        deleted_logs, _ = AuditLog.objects.all().delete()
        deleted_notes, _ = Notification.objects.all().delete()

        self.stdout.write(
            self.style.SUCCESS(
                f"Cleared pre-inserted records: {deleted_fdrs} FDRs, {deleted_ocr} OCR fields, "
                f"{deleted_discrepancies} discrepancies, {deleted_renewals} renewals, "
                f"{deleted_releases} releases, {deleted_logs} audit logs, {deleted_notes} notifications."
            )
        )
