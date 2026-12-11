from datetime import date, timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.utils import timezone

from fdr_api.models import (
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


class Command(BaseCommand):
    help = 'Seed realistic synthetic demonstration data for FDR360'

    def handle(self, *args, **options):
        RegulatorySettings.objects.get_or_create(
            id=1,
            defaults={
                'rule_profile_code': 'AICTE-STD-2026',
                'ocr_consensus_threshold': '3/3 Engines',
                'maturity_alert_days': '30d / 60d / 90d',
                'min_deposit_ug_engg': Decimal('3500000'),
                'min_tenure_years': 10,
                'rbac_enforced': True,
                'ollama_url': 'http://localhost:11434',
                'ollama_model': 'llama3.1:8b-instruct',
            },
        )

        niet, _ = Institution.objects.get_or_create(
            aicte_id='1-4829104821',
            defaults={
                'name': 'National Institute of Engineering & Technology',
                'short_name': 'NIET Pune',
                'address': 'Plot 42, Knowledge Corridor, Shivajinagar, Pune, Maharashtra 411005',
                'region': 'AICTE Western Region',
                'authorized_rep': 'Institutional Nodal Officer (NIET Pune)',
            },
        )
        vidya, _ = Institution.objects.get_or_create(
            aicte_id='1-3910482710',
            defaults={
                'name': 'Vidya Sagar Polytechnic',
                'short_name': 'Vidya Sagar Poly',
                'address': 'Sector 18, Pimpri-Chinchwad, Pune, Maharashtra 411019',
                'region': 'AICTE Western Region',
                'authorized_rep': 'Institutional Nodal Officer (Vidya Sagar Poly)',
            },
        )
        deccan, _ = Institution.objects.get_or_create(
            aicte_id='1-2094817263',
            defaults={
                'name': 'Deccan Institute of Management',
                'short_name': 'Deccan Inst. of Mgmt',
                'address': '114 Karve Road, Erandwane, Pune, Maharashtra 411004',
                'region': 'AICTE Western Region',
                'authorized_rep': 'Institutional Nodal Officer (Deccan Inst.)',
            },
        )

        # Users representing the 3 RBAC roles (role-based display identities, no personal names)
        inst_user, created = User.objects.get_or_create(
            username='institution@niet-pune.edu.in',
            defaults={
                'email': 'institution@niet-pune.edu.in',
                'first_name': 'Institutional Nodal',
                'last_name': 'Officer',
                'role': User.ROLE_INSTITUTION,
                'title': 'Institutional Nodal Officer',
                'institution': niet,
                'initials': 'NO',
                'region': 'AICTE Western Region',
            },
        )
        if created:
            inst_user.set_password('FDR360Demo@2026')
            inst_user.save()

        officer_user, created = User.objects.get_or_create(
            username='officer@aicte-india.org',
            defaults={
                'email': 'officer@aicte-india.org',
                'first_name': 'Regional Scrutiny',
                'last_name': 'Officer',
                'role': User.ROLE_OFFICER,
                'title': 'Scrutiny Officer',
                'initials': 'SO',
                'region': 'AICTE Western Region',
            },
        )
        if created:
            officer_user.set_password('FDR360Officer@2026')
            officer_user.save()

        admin_user, created = User.objects.get_or_create(
            username='admin@aicte-india.org',
            defaults={
                'email': 'admin@aicte-india.org',
                'first_name': 'Platform',
                'last_name': 'Administrator',
                'role': User.ROLE_ADMIN,
                'title': 'Platform Administrator',
                'initials': 'PA',
                'region': 'AICTE Headquarters',
                'is_staff': True,
                'is_superuser': True,
            },
        )
        if created:
            admin_user.set_password('FDR360Admin@2026')
            admin_user.save()

        today = timezone.localdate()

        if FDRRecord.objects.exists():
            self.stdout.write(self.style.SUCCESS('FDR360 database already seeded.'))
            return

        # Seed primary Stitch FDR records
        fdr_0942 = FDRRecord.objects.create(
            fdr_code='FDR-0942',
            fdr_number='SBI/FDR/2026/084921',
            institution=niet,
            bank_name='State Bank of India',
            branch='Shivajinagar Main, Pune',
            deposit_amount=Decimal('3500000'),
            issue_date=date(2026, 8, 12),
            maturity_date=date(2028, 8, 12),
            interest_rate=Decimal('7.15'),
            account_holder='National Institute of Engineering & Technology & Regional Officer, AICTE',
            bank_reference='SBIN0000454-TX981',
            verification_status='REQUIRES_VERIFICATION',
            admin_status='PENDING_SCRUTINY',
            priority='HIGH',
            case_number='SCR-2026-104',
            certificate_filename='SBI_FDR_084921.pdf',
            bank_letter_filename='SBI_Bank_Confirmation_084921.pdf',
            rule_findings=[
                {'ok': True, 'text': 'Deposit meets ₹35,00,000 threshold (UG Engg)'},
                {'ok': True, 'text': 'Joint pledge clause detected in account title'},
                {'ok': False, 'text': 'Maturity date OCR conflict (12/08/2028 vs 12/06/2028)'},
            ],
            ai_advisory=(
                'Per AICTE Approval Process Handbook (Clause 1.6.2, p. 42), security deposit FDRs must have '
                'a minimum tenure of 10 years or active renewal coverage. Both candidate dates satisfy tenure '
                'if confirmed against the physical certificate.'
            ),
            is_demo=True,
            created_by=inst_user,
        )

        # Exact 10 OCR fields from Stitch screen 06
        ocr_0942 = [
            ('fdr_number', 'FDR Number', 'ROI-01', 'SBI/FDR/2026/084921', 'SBI/FDR/2026/084921', 'SBI/FDR/2026/084921', 'SBI/FDR/2026/084921', 99.2, 'OFFICER_REVIEWED', False, True),
            ('bank_name', 'Bank Name', 'ROI-02', 'State Bank of India', 'State Bank of India', 'State Bank of India', 'State Bank of India', 98.8, 'INSTITUTION_CONFIRMED', False, False),
            ('branch', 'Branch', 'ROI-03', 'Shivajinagar Main, Pune', 'Shivajinagar Main, Pune', 'Shivajinagar Main, Pune', 'Shivajinagar Main, Pune', 97.4, 'MACHINE_EXTRACTED', False, False),
            ('institution_name', 'Institution Name', 'ROI-04', 'National Inst. of Engg & Tech', 'National Inst. of Engg & Tech', 'National Inst. of Engg & Tech', 'National Inst. of Engg & Tech', 98.1, 'INSTITUTION_CONFIRMED', False, False),
            ('account_holder', 'Account Holder', 'ROI-05', 'NIET & Regional Officer, AICTE', 'NIET & Regional Officer, AICTE', 'NIET & Regional Officer, AICTE', 'NIET & Regional Officer, AICTE', 96.5, 'MACHINE_EXTRACTED', False, False),
            ('deposit_amount', 'Amount', 'ROI-06', '₹35,00,000', '₹35,00,000', '₹35,00,000', '₹35,00,000', 99.6, 'OFFICER_REVIEWED', False, True),
            ('issue_date', 'Issue Date', 'ROI-07', '12/08/2026', '12/08/2026', '12/08/2026', '12/08/2026', 98.0, 'MACHINE_EXTRACTED', False, False),
            ('maturity_date', 'Maturity Date', 'ROI-08', '12/08/2028', '12/08/2028', '12/06/2028', '12/08/2028', 78.4, 'DISAGREEMENT', True, True),
            ('interest_rate', 'Interest Rate', 'ROI-09', '7.15% p.a.', '7.15% p.a.', '7.15% p.a.', '7.15% p.a.', 97.9, 'MACHINE_EXTRACTED', False, False),
            ('bank_reference', 'Bank Reference', 'ROI-10', 'SBIN0000454-TX981', 'SBIN0000454-TX981', 'SBIN0000454-TX981', 'SBIN0000454-TX981', 96.2, 'BANK_CONFIRMED', False, False),
        ]
        for idx, (k, lbl, roi, ex, pad, tes, eas, conf, st, conf_flag, crit) in enumerate(ocr_0942):
            OCRExtractedField.objects.create(
                fdr=fdr_0942, field_key=k, field_label=lbl, roi_tag=roi,
                extracted_value=ex, paddle_value=pad, tesseract_value=tes, easyocr_value=eas,
                confidence=conf, status=st, has_conflict=conf_flag, is_critical=crit, order_index=idx,
            )

        fdr_0938 = FDRRecord.objects.create(
            fdr_code='FDR-0938',
            fdr_number='BOB/FDR/2025/441209',
            institution=vidya,
            bank_name='Bank of Baroda',
            branch='Pimpri Industrial Estate',
            deposit_amount=Decimal('5000000'),
            issue_date=date(2025, 3, 4),
            maturity_date=date(2027, 3, 4),
            interest_rate=Decimal('7.25'),
            account_holder='Vidya Sagar Polytechnic & Regional Officer, AICTE',
            bank_reference='BARB0PIMPRI-4412',
            verification_status='OFFICER_REVIEWED',
            admin_status='ACTIVE',
            priority='NORMAL',
            case_number='SCR-2025-088',
            certificate_filename='BOB_FDR_441209.pdf',
            bank_letter_filename='BOB_Letter_441209.pdf',
            rule_findings=[
                {'ok': True, 'text': 'Deposit meets ₹35,00,000 threshold'},
                {'ok': True, 'text': '3/3 OCR engine consensus verified'},
            ],
            is_demo=True,
        )

        fdr_0931 = FDRRecord.objects.create(
            fdr_code='FDR-0931',
            fdr_number='PNB/FDR/2025/119842',
            institution=deccan,
            bank_name='Punjab National Bank',
            branch='Deccan Gymkhana, Pune',
            deposit_amount=Decimal('2500000'),
            issue_date=date(2025, 11, 19),
            maturity_date=date(2027, 1, 19),
            interest_rate=Decimal('6.90'),
            account_holder='Deccan Institute of Management & Regional Officer, AICTE',
            bank_reference='PUNB001198-TX21',
            verification_status='DISCREPANCY_FLAGGED',
            admin_status='CLARIFICATION_REQUESTED',
            priority='OVERDUE',
            case_number='SCR-2025-071',
            certificate_filename='PNB_FDR_119842.pdf',
            rule_findings=[
                {'ok': False, 'text': 'Amount variance detected: OCR ₹25,00,000 vs Declared ₹20,00,000'},
                {'ok': True, 'text': 'Joint pledge clause verified'},
            ],
            is_demo=True,
        )

        fdr_0915 = FDRRecord.objects.create(
            fdr_code='FDR-0915',
            fdr_number='CNB/FDR/2024/772310',
            institution=niet,
            bank_name='Canara Bank',
            branch='FC Road, Pune',
            deposit_amount=Decimal('1500000'),
            issue_date=date(2024, 12, 22),
            maturity_date=date(2026, 12, 22),
            interest_rate=Decimal('7.10'),
            account_holder='NIET Pune & Regional Officer, AICTE',
            bank_reference='CNRB000772-TX10',
            verification_status='BANK_CONFIRMED',
            admin_status='RENEWAL_DUE',
            priority='HIGH',
            case_number='SCR-2024-052',
            certificate_filename='CNB_FDR_772310.pdf',
            bank_letter_filename='CNB_Bank_Confirm_772310.pdf',
            is_demo=True,
        )

        # Additional records so Dashboard, Repository, Maturity, Renewals & Releases have rich live data
        fdr_0945 = FDRRecord.objects.create(
            fdr_code='FDR-0945',
            fdr_number='CNB/FDR/2026/910442',
            institution=niet,
            bank_name='Canara Bank',
            branch='FC Road, Pune',
            deposit_amount=Decimal('1500000'),
            issue_date=date(2026, 12, 10),
            maturity_date=date(2029, 12, 22),
            interest_rate=Decimal('7.35'),
            account_holder='NIET Pune & Regional Officer, AICTE',
            bank_reference='CNRB000910-NEW',
            verification_status='OFFICER_REVIEWED',
            admin_status='PENDING_SCRUTINY',
            case_number='SCR-2026-109',
            certificate_filename='CNB_FDR_910442.pdf',
            bank_letter_filename='CNB_Renewal_Advice_910442.pdf',
            is_demo=True,
        )

        fdr_0902 = FDRRecord.objects.create(
            fdr_code='FDR-0902',
            fdr_number='IOB/FDR/2023/109224',
            institution=vidya,
            bank_name='Indian Overseas Bank',
            branch='Chinchwad East',
            deposit_amount=Decimal('1000000'),
            issue_date=date(2023, 12, 1),
            maturity_date=date(2026, 12, 1),
            interest_rate=Decimal('6.80'),
            account_holder='Vidya Sagar Polytechnic & AICTE',
            bank_reference='IOBA000109-TX02',
            verification_status='BANK_CONFIRMED',
            admin_status='RENEWAL_DUE',
            priority='OVERDUE',
            case_number='SCR-2023-018',
            certificate_filename='IOB_FDR_109224.pdf',
            is_demo=True,
        )

        fdr_0924 = FDRRecord.objects.create(
            fdr_code='FDR-0924',
            fdr_number='HDFC/FDR/2025/33019',
            institution=vidya,
            bank_name='HDFC Bank',
            branch='Akurdi, Pune',
            deposit_amount=Decimal('2000000'),
            issue_date=date(2025, 5, 14),
            maturity_date=date(2027, 2, 10),
            interest_rate=Decimal('7.05'),
            account_holder='Vidya Sagar Polytechnic & Regional Officer, AICTE',
            bank_reference='HDFC000330-TX19',
            verification_status='DISCREPANCY_FLAGGED',
            admin_status='CLARIFICATION_REQUESTED',
            priority='HIGH',
            case_number='SCR-2025-064',
            certificate_filename='HDFC_FDR_33019.pdf',
            is_demo=True,
        )

        fdr_0811 = FDRRecord.objects.create(
            fdr_code='FDR-0811',
            fdr_number='SBI/FDR/2016/002914',
            institution=deccan,
            bank_name='State Bank of India',
            branch='Karve Road, Pune',
            deposit_amount=Decimal('1500000'),
            issue_date=date(2016, 11, 20),
            maturity_date=date(2026, 12, 30),
            interest_rate=Decimal('7.50'),
            account_holder='Deccan Institute of Management & Regional Officer, AICTE',
            bank_reference='SBIN000291-REL',
            verification_status='BANK_CONFIRMED',
            admin_status='RELEASE_REQUESTED',
            case_number='SCR-2016-004',
            certificate_filename='SBI_FDR_002914.pdf',
            bank_letter_filename='SBI_Release_Clearance_002914.pdf',
            is_demo=True,
        )

        fdr_0880 = FDRRecord.objects.create(
            fdr_code='FDR-0880',
            fdr_number='BOB/FDR/2021/110421',
            institution=vidya,
            bank_name='Bank of Baroda',
            branch='Pimpri Industrial Estate',
            deposit_amount=Decimal('5000000'),
            issue_date=date(2021, 3, 2),
            maturity_date=date(2025, 3, 2),
            interest_rate=Decimal('6.75'),
            account_holder='Vidya Sagar Polytechnic & Regional Officer, AICTE',
            bank_reference='BARB0PIMPRI-1104',
            verification_status='BANK_CONFIRMED',
            admin_status='REPLACED',
            case_number='SCR-2021-031',
            certificate_filename='BOB_FDR_110421.pdf',
            is_demo=True,
        )

        # More NIET & regional portfolio FDRs for rich charts & pagination
        extra_fdrs = [
            ('FDR-0940', 'SBI/FDR/2026/081104', niet, 'State Bank of India', Decimal('4500000'), date(2026, 4, 15), date(2029, 4, 15), 'OFFICER_REVIEWED', 'ACTIVE'),
            ('FDR-0935', 'BOB/FDR/2025/412900', niet, 'Bank of Baroda', Decimal('4000000'), date(2025, 7, 1), date(2028, 7, 1), 'OFFICER_REVIEWED', 'ACTIVE'),
            ('FDR-0929', 'CNB/FDR/2024/664120', niet, 'Canara Bank', Decimal('3500000'), date(2024, 9, 10), date(2027, 2, 18), 'BANK_CONFIRMED', 'ACTIVE'),
            ('FDR-0920', 'PNB/FDR/2024/550192', niet, 'Punjab National Bank', Decimal('3000000'), date(2024, 2, 20), date(2027, 1, 28), 'OFFICER_REVIEWED', 'ACTIVE'),
            ('FDR-0912', 'SBI/FDR/2023/994810', niet, 'State Bank of India', Decimal('5500000'), date(2023, 6, 12), date(2028, 6, 12), 'OFFICER_REVIEWED', 'ACTIVE'),
            ('FDR-0908', 'BOB/FDR/2023/883210', niet, 'Bank of Baroda', Decimal('3500000'), date(2023, 3, 25), date(2027, 12, 25), 'OFFICER_REVIEWED', 'ACTIVE'),
            ('FDR-0905', 'CNB/FDR/2026/918273', niet, 'Canara Bank', Decimal('2500000'), date(2026, 10, 5), date(2029, 10, 5), 'MACHINE_EXTRACTED', 'PENDING_SCRUTINY'),
            ('FDR-0901', 'HDFC/FDR/2025/220194', niet, 'HDFC Bank', Decimal('3000000'), date(2025, 11, 2), date(2027, 11, 2), 'OFFICER_REVIEWED', 'ACTIVE'),
        ]
        for code, num, inst, bank, amt, idate, mdate, ver, adm in extra_fdrs:
            rec = FDRRecord.objects.create(
                fdr_code=code, fdr_number=num, institution=inst, bank_name=bank,
                branch='Pune Regional Branch', deposit_amount=amt, issue_date=idate, maturity_date=mdate,
                interest_rate=Decimal('7.10'),
                account_holder=f"{inst.short_name} & Regional Officer, AICTE",
                bank_reference=f"TX-{code}",
                verification_status=ver, admin_status=adm,
                case_number=f"SCR-{idate.year}-{code[-3:]}",
                certificate_filename=f"{code}.pdf", bank_letter_filename=f"{code}_letter.pdf",
                is_demo=True,
            )
            # Populate baseline OCR fields for each record
            for idx, (k, lbl, roi, val) in enumerate([
                ('fdr_number', 'FDR Number', 'ROI-01', num),
                ('bank_name', 'Bank Name', 'ROI-02', bank),
                ('branch', 'Branch', 'ROI-03', 'Pune Regional Branch'),
                ('institution_name', 'Institution Name', 'ROI-04', inst.short_name),
                ('account_holder', 'Account Holder', 'ROI-05', f"{inst.short_name} & Regional Officer, AICTE"),
                ('deposit_amount', 'Amount', 'ROI-06', f"₹{int(amt):,}"),
                ('issue_date', 'Issue Date', 'ROI-07', idate.strftime('%d/%m/%Y')),
                ('maturity_date', 'Maturity Date', 'ROI-08', mdate.strftime('%d/%m/%Y')),
                ('interest_rate', 'Interest Rate', 'ROI-09', '7.10% p.a.'),
                ('bank_reference', 'Bank Reference', 'ROI-10', f"TX-{code}"),
            ]):
                OCRExtractedField.objects.create(
                    fdr=rec, field_key=k, field_label=lbl, roi_tag=roi,
                    extracted_value=val, paddle_value=val, tesseract_value=val, easyocr_value=val,
                    confidence=98.5, status=ver if ver in ('OFFICER_REVIEWED', 'BANK_CONFIRMED') else 'MACHINE_EXTRACTED',
                    has_conflict=False, is_critical=(k in ('fdr_number', 'deposit_amount', 'maturity_date')), order_index=idx,
                )

        # Populate OCR fields for remaining hero records that didn't get them yet
        for rec in [fdr_0938, fdr_0931, fdr_0915, fdr_0945, fdr_0902, fdr_0924, fdr_0811, fdr_0880]:
            for idx, (k, lbl, roi, val) in enumerate([
                ('fdr_number', 'FDR Number', 'ROI-01', rec.fdr_number),
                ('bank_name', 'Bank Name', 'ROI-02', rec.bank_name),
                ('branch', 'Branch', 'ROI-03', rec.branch),
                ('institution_name', 'Institution Name', 'ROI-04', rec.institution.short_name),
                ('account_holder', 'Account Holder', 'ROI-05', rec.account_holder),
                ('deposit_amount', 'Amount', 'ROI-06', f"₹{int(rec.deposit_amount):,}"),
                ('issue_date', 'Issue Date', 'ROI-07', rec.issue_date.strftime('%d/%m/%Y')),
                ('maturity_date', 'Maturity Date', 'ROI-08', rec.maturity_date.strftime('%d/%m/%Y')),
                ('interest_rate', 'Interest Rate', 'ROI-09', f"{rec.interest_rate}% p.a."),
                ('bank_reference', 'Bank Reference', 'ROI-10', rec.bank_reference),
            ]):
                OCRExtractedField.objects.create(
                    fdr=rec, field_key=k, field_label=lbl, roi_tag=roi,
                    extracted_value=val, paddle_value=val, tesseract_value=val, easyocr_value=val,
                    confidence=98.7, status='OFFICER_REVIEWED' if rec.verification_status in ('OFFICER_REVIEWED', 'BANK_CONFIRMED') else 'MACHINE_EXTRACTED',
                    has_conflict=False, is_critical=(k in ('fdr_number', 'deposit_amount', 'maturity_date')), order_index=idx,
                )

        # Discrepancies
        Discrepancy.objects.create(
            fdr=fdr_0931,
            discrepancy_type='AMOUNT_MISMATCH',
            field_name='Deposit Amount',
            extracted_value='₹25,00,000',
            conflicting_value='₹20,00,000',
            severity='CRITICAL',
            detected_date=date(2026, 12, 8),
            assigned_officer='Scrutiny Officer',
            status='PENDING_INSTITUTION',
            resolution_notes='Requested institution to upload attested bank confirmation letter clarifying ₹5L variance.',
            history=[
                '08/12/2026 14:22 — Flagged by Rule Engine (Amount Variance)',
                '09/12/2026 10:05 — Assigned to Regional Scrutiny Officer',
            ],
            is_demo=True,
        )
        Discrepancy.objects.create(
            fdr=fdr_0942,
            discrepancy_type='OCR_DISAGREEMENT',
            field_name='Maturity Date',
            extracted_value='12/08/2028',
            conflicting_value='12/06/2028',
            severity='MEDIUM',
            detected_date=date(2026, 12, 10),
            assigned_officer='Scrutiny Officer',
            status='OPEN',
            resolution_notes='PaddleOCR and EasyOCR extracted 12/08/2028; Tesseract read 12/06/2028. Pending visual check.',
            history=['10/12/2026 11:15 — Flagged by 3-Engine OCR Consensus Check'],
            is_demo=True,
        )
        Discrepancy.objects.create(
            fdr=fdr_0924,
            discrepancy_type='MISSING_DOCUMENT',
            field_name='Bank Letter',
            extracted_value='Missing',
            conflicting_value='Required',
            severity='CRITICAL',
            detected_date=date(2026, 12, 5),
            assigned_officer='Compliance Desk',
            status='CLARIFICATION_SENT',
            resolution_notes='Awaiting bank confirmation letter on HDFC branch letterhead.',
            history=['05/12/2026 09:40 — Clarification notice dispatched to Vidya Sagar Polytechnic'],
            is_demo=True,
        )

        # Renewals & Replacements
        RenewalReplacement.objects.create(
            previous_fdr=fdr_0915,
            new_fdr=fdr_0945,
            supporting_docs_summary='Renewal Advice + Bank Confirmation Letter',
            verification_label='Officer Reviewed',
            status='PENDING_REVIEW',
            submitted_date=date(2026, 12, 10),
            officer_notes='Submitted ahead of 22/12/2026 maturity.',
            is_demo=True,
        )
        RenewalReplacement.objects.create(
            previous_fdr=fdr_0880,
            new_fdr=fdr_0938,
            supporting_docs_summary='Renewal Advice + Bank Confirmation Letter',
            verification_label='Officer Reviewed',
            status='APPROVED',
            submitted_date=date(2025, 3, 2),
            decided_date=date(2025, 3, 4),
            officer_notes='Continuity verified and approved.',
            is_demo=True,
        )

        # Release Request
        ReleaseRequest.objects.create(
            request_number='REQ-REL-2026-019',
            fdr=fdr_0811,
            current_stage=3,
            stage_label='Stage 3: Required Clearances',
            clearances=[
                {'id': 'tenure', 'label': '10-Year Tenure Completion Certificate', 'status': 'Verified'},
                {'id': 'nodues', 'label': 'No-Dues & Zero-Discrepancy Clearance', 'status': 'Cleared'},
                {'id': 'ro_sign', 'label': 'Regional Officer Counter-Signature', 'status': 'Awaiting Sign-Off'},
            ],
            officer_remarks='Awaiting final Regional Officer counter-signature prior to release.',
            history=[
                '07/12/2026: Formal release request submitted by Deccan Institute of Management.',
                '08/12/2026: Document review completed by Compliance Desk.',
            ],
            status='IN_PROGRESS',
            submitted_date=date(2026, 12, 7),
            is_demo=True,
        )

        # Regulatory Clauses for RAG
        RegulatoryClause.objects.bulk_create([
            RegulatoryClause(
                doc_title='AICTE Approval Process Handbook',
                doc_filename='AICTE_APH_2025_v2.pdf',
                version='2025.2',
                clause_ref='Clause 1.6.2',
                page_ref='p. 42',
                keywords='security deposit fdr amount tenure 10 years joint pledge regional officer',
                content=(
                    'Institutions applying for approval shall create a Fixed Deposit Receipt (FDR) jointly in the '
                    'name of the Institution and the Regional Officer, AICTE for a minimum lock-in tenure of 10 years '
                    '(or active continuous renewal). Standard UG Engineering deposits require ₹35,00,000.'
                ),
            ),
            RegulatoryClause(
                doc_title='AICTE Approval Process Handbook',
                doc_filename='AICTE_APH_2025_v2.pdf',
                version='2025.2',
                clause_ref='Clause 1.6.4',
                page_ref='p. 44',
                keywords='release refund lock-in 10 years documents clearance no-dues letter',
                content=(
                    'For an institutional FDR release request after completion of the prescribed 10-year lock-in period, '
                    'the institution must submit: (1) Formal institutional request letter signed by the Authorized '
                    'Representative, (2) Original FDR tenure completion / maturity verification record, and '
                    '(3) No-dues and zero-discrepancy clearance from the Regional Office.'
                ),
            ),
            RegulatoryClause(
                doc_title='Security Deposit Release Circular',
                doc_filename='AICTE_Release_Circular_2024.pdf',
                version='2024.1',
                clause_ref='Sec. 4.2',
                page_ref='p. 9',
                keywords='release authorization human officer ai restriction manual sign-off',
                content=(
                    'All financial release or refund authorizations must be executed manually by an authorized AICTE '
                    'officer after verifying zero active discrepancies. Automated or AI systems may provide advisory '
                    'summaries only and shall not authorize fund release.'
                ),
            ),
            RegulatoryClause(
                doc_title='FDR Renewal & Maturity Guidelines',
                doc_filename='AICTE_Maturity_Directive_2025.pdf',
                version='2025.1',
                clause_ref='Sec. 2.1',
                page_ref='p. 14',
                keywords='maturity renewal 30 60 90 days expired replacement continuity',
                content=(
                    'Institutions must initiate FDR renewal at least 30 days prior to the maturity date and upload the '
                    'replacement receipt alongside the bank renewal advice to preserve unbroken security coverage. '
                    'Expired instruments beyond 15 days are escalated to the Regional Officer.'
                ),
            ),
        ])

        # Audit Logs
        AuditLog.objects.create(
            timestamp=timezone.now() - timedelta(hours=2),
            user_name='Regional Scrutiny Officer',
            user_role='Scrutiny Officer',
            institution_name='NIET Pune',
            action='Flagged OCR Discrepancy',
            record_id='FDR-0942',
            previous_state='Machine Extracted',
            new_state='Requires Verification',
            session_ref='SES-88412-WR',
            ip_address='10.24.18.42',
        )
        AuditLog.objects.create(
            timestamp=timezone.now() - timedelta(hours=6),
            user_name='Compliance Desk',
            user_role='Compliance Analyst',
            institution_name='Deccan Inst.',
            action='Cleared Doc Review',
            record_id='REQ-REL-019',
            previous_state='Stage 2',
            new_state='Stage 3',
            session_ref='SES-88309-WR',
            ip_address='10.24.18.19',
        )

        # Notifications
        Notification.objects.create(
            title='Maturity Alert: CNB/FDR/2024/772310',
            message='NIET Pune FDR (₹15,00,000) matures on 22/12/2026 (11 days remaining). Replacement pending review.',
            category='MATURITY',
            target_role='ALL',
            institution=niet,
            link_path='/maturity',
        )
        Notification.objects.create(
            title='OCR Disagreement on SBI/FDR/2026/084921',
            message='Tesseract disagreed on Maturity Date (12/06/2028 vs 12/08/2028). Human scrutiny required.',
            category='DISCREPANCY',
            target_role='ALL',
            institution=niet,
            link_path=f'/ocr-verification?fdr={fdr_0942.id}',
        )
        Notification.objects.create(
            title='Release Request Awaiting Counter-Signature',
            message='REQ-REL-2026-019 for Deccan Institute of Management is at Stage 3.',
            category='RELEASE',
            target_role='OFFICER',
            institution=deccan,
            link_path='/releases',
        )

        self.stdout.write(self.style.SUCCESS('Successfully seeded FDR360 demonstration data.'))
