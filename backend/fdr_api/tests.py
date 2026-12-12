from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from .models import AuditLog, Discrepancy, FDRRecord, ReleaseRequest, RenewalReplacement, User


class FDR360ApiTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('seed_fdr360')

    def setUp(self):
        self.client = APIClient()
        self.inst_user = User.objects.get(username='institution@niet-pune.edu.in')
        self.officer_user = User.objects.get(username='officer@aicte-india.org')
        self.admin_user = User.objects.get(username='admin@aicte-india.org')

    def test_login_and_me(self):
        bad = self.client.post('/api/auth/login/', {'identifier': 'officer@aicte-india.org', 'password': 'wrong'})
        self.assertEqual(bad.status_code, 401)

        ok = self.client.post(
            '/api/auth/login/',
            {'identifier': 'officer@aicte-india.org', 'password': 'FDR360Officer@2026'},
        )
        self.assertEqual(ok.status_code, 200)
        token = ok.data['token']
        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token}')
        me = self.client.get('/api/auth/me/')
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.data['user']['role'], 'OFFICER')

    def test_role_permissions_and_scoping(self):
        self.client.force_authenticate(user=self.inst_user)
        fdrs = self.client.get('/api/fdrs/').data['results']
        self.assertTrue(len(fdrs) > 0)
        for row in fdrs:
            self.assertEqual(row['institution'], self.inst_user.institution_id)

        target_fdr = FDRRecord.objects.filter(institution=self.inst_user.institution).first()
        forbidden = self.client.post(
            f'/api/scrutiny/{target_fdr.id}/decide/',
            {'decision': 'approve', 'officer_notes': 'Attempt'},
            format='json',
        )
        self.assertEqual(forbidden.status_code, 403)

        admin_forbidden = self.client.put('/api/admin/overview/', {'rule_profile_code': 'NEW'}, format='json')
        self.assertEqual(admin_forbidden.status_code, 403)

    def test_fdr_submission_ocr_and_scrutiny_flow(self):
        self.client.force_authenticate(user=self.inst_user)
        sample_txt = SimpleUploadedFile(
            'test_fdr.txt',
            b'STATE BANK OF INDIA\nFDR NO: SBI/FDR/2026/998877\nAmount: Rs. 35,00,000\n12/08/2026 12/08/2029\n7.25%',
            content_type='text/plain',
        )
        resp = self.client.post(
            '/api/fdrs/',
            {
                'fdr_number': 'SBI/FDR/2026/998877',
                'bank_name': 'State Bank of India',
                'branch': 'Shivajinagar',
                'deposit_amount': '3500000',
                'issue_date': '2026-08-12',
                'maturity_date': '2029-08-12',
                'interest_rate': '7.25',
                'fdr_certificate': sample_txt,
            },
            format='multipart',
        )
        self.assertEqual(resp.status_code, 201)
        fdr_id = resp.data['id']
        self.assertEqual(len(resp.data['ocr_fields']), 10)

        # Officer reviews & approves
        self.client.force_authenticate(user=self.officer_user)
        approve = self.client.post(
            f'/api/scrutiny/{fdr_id}/decide/',
            {'decision': 'approve', 'officer_notes': 'Verified physical scan.'},
            format='json',
        )
        self.assertEqual(approve.status_code, 200)
        self.assertEqual(approve.data['admin_status'], 'ACTIVE')
        self.assertTrue(AuditLog.objects.filter(record_id=resp.data['fdr_code']).exists())

    def test_discrepancy_renewal_release_rag_and_exports(self):
        self.client.force_authenticate(user=self.officer_user)
        disc = Discrepancy.objects.first()
        res_disc = self.client.post(
            f'/api/discrepancies/{disc.id}/action/',
            {'action': 'resolve', 'resolution_notes': 'Verified bank attestation.'},
            format='json',
        )
        self.assertEqual(res_disc.status_code, 200)
        self.assertEqual(res_disc.data['status'], 'RESOLVED')

        ren = RenewalReplacement.objects.filter(status='PENDING_REVIEW').first()
        res_ren = self.client.post(f'/api/renewals/{ren.id}/action/', {'action': 'approve'}, format='json')
        self.assertEqual(res_ren.status_code, 200)
        self.assertEqual(res_ren.data['status'], 'APPROVED')

        rel = ReleaseRequest.objects.first()
        res_rel = self.client.post(
            f'/api/releases/{rel.id}/action/',
            {'action': 'approve', 'officer_remarks': 'All clearances confirmed.'},
            format='json',
        )
        self.assertEqual(res_rel.status_code, 200)
        self.assertEqual(res_rel.data['status'], 'APPROVED')

        rag = self.client.post('/api/ai/query/', {'question': 'Which documents are needed for a release request?'}, format='json')
        self.assertEqual(rag.status_code, 200)
        self.assertGreaterEqual(rag.data['retrieved_count'], 1)
        self.assertIn('advisory', rag.data['advisory_notice'].lower())

        csv_resp = self.client.get('/api/reports/export/?fmt=csv')
        self.assertEqual(csv_resp.status_code, 200)
        self.assertIn('text/csv', csv_resp['Content-Type'])

        pdf_resp = self.client.get('/api/reports/export/?fmt=pdf')
        self.assertEqual(pdf_resp.status_code, 200)
        self.assertEqual(pdf_resp['Content-Type'], 'application/pdf')

    def test_admin_settings_update(self):
        self.client.force_authenticate(user=self.admin_user)
        resp = self.client.put(
            '/api/admin/overview/',
            {'rule_profile_code': 'AICTE-STD-2027'},
            format='json',
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data['rule_profile_code'], 'AICTE-STD-2027')

    def test_ensure_ollama_running_autostarts_when_stopped(self):
        from .apps import ensure_ollama_running

        with (
            patch('fdr_api.apps.requests.get', side_effect=OSError('connection refused')),
            patch('fdr_api.apps.find_ollama_executable', return_value='C:/Ollama/ollama.exe'),
            patch('fdr_api.apps.subprocess.Popen') as mock_popen,
        ):
            self.assertTrue(ensure_ollama_running())
            mock_popen.assert_called_once()
            self.assertEqual(mock_popen.call_args[0][0], ['C:/Ollama/ollama.exe', 'serve'])

    def test_ensure_ollama_running_noop_when_already_listening(self):
        from .apps import ensure_ollama_running

        with (
            patch('fdr_api.apps.requests.get') as mock_get,
            patch('fdr_api.apps.subprocess.Popen') as mock_popen,
        ):
            mock_get.return_value.status_code = 200
            self.assertTrue(ensure_ollama_running())
            mock_popen.assert_not_called()

    def test_conversational_ai_chat_history_and_greeting(self):
        self.client.force_authenticate(user=self.officer_user)
        with (
            patch('fdr_api.services.requests.get') as mock_get,
            patch('fdr_api.services.requests.post') as mock_post,
        ):
            mock_get.return_value.status_code = 200
            mock_get.return_value.json.return_value = {'models': [{'name': 'llama3.2:3b'}]}
            mock_post.return_value.status_code = 200
            mock_post.return_value.json.return_value = {
                'message': {'content': 'Hello! I can help with FDR submissions, lock-in tenures, and releases.'}
            }

            resp = self.client.post(
                '/api/ai/query/',
                {
                    'question': 'hiii',
                    'history': [
                        {'role': 'user', 'text': 'Previous question'},
                        {'role': 'assistant', 'text': 'Previous reply'},
                    ],
                },
                format='json',
            )
            self.assertEqual(resp.status_code, 200)
            self.assertEqual(resp.data['mode'], 'Ollama Live RAG')
            self.assertEqual(resp.data['citations'], [])
            sent_messages = mock_post.call_args.kwargs['json']['messages']
            self.assertEqual(sent_messages[1], {'role': 'user', 'content': 'Previous question'})
            self.assertEqual(sent_messages[-1], {'role': 'user', 'content': 'hiii'})

    def test_ocr_rerun_and_reupload_workflow(self):
        self.client.force_authenticate(user=self.officer_user)
        target = FDRRecord.objects.first()
        rerun = self.client.post(f'/api/fdrs/{target.id}/ocr-action/', {'action': 'rerun_ocr'}, format='json')
        self.assertEqual(rerun.status_code, 200)
        self.assertIn('ocr_diagnostics', rerun.data)
        self.assertEqual(len(rerun.data['ocr_fields']), 10)

        replacement = SimpleUploadedFile(
            'test_fdr_reupload.txt',
            f'STATE BANK OF INDIA\nFDR NO: {target.fdr_number}\nAmount: Rs. {target.deposit_amount}\n{target.issue_date.strftime("%d/%m/%Y")} {target.maturity_date.strftime("%d/%m/%Y")}\n{target.interest_rate}%'.encode('utf-8'),
            content_type='text/plain',
        )
        reup = self.client.post(
            f'/api/fdrs/{target.id}/ocr-action/',
            {'action': 'reupload_files', 'fdr_certificate': replacement},
            format='multipart',
        )
        self.assertEqual(reup.status_code, 200)
        self.assertFalse(reup.data['reupload_requested'])
        self.assertGreater(reup.data['ocr_diagnostics']['pdf_text_chars'], 0)
