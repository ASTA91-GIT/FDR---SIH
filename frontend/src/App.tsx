import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Administration } from './pages/Administration';
import { AuditLogs } from './pages/AuditLogs';
import { DiscrepancyManagement } from './pages/DiscrepancyManagement';
import { FDRRepository } from './pages/FDRRepository';
import { InstitutionDashboard } from './pages/InstitutionDashboard';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { MaturityMonitoring } from './pages/MaturityMonitoring';
import { NewFDRSubmission } from './pages/NewFDRSubmission';
import { OCRVerificationWorkspace } from './pages/OCRVerificationWorkspace';
import { OfficerScrutinyWorkspace } from './pages/OfficerScrutinyWorkspace';
import { RegulatoryAIAssistant } from './pages/RegulatoryAIAssistant';
import { ReleaseRefundRequests } from './pages/ReleaseRefundRequests';
import { RenewalReplacement } from './pages/RenewalReplacement';
import { ReportsAnalytics } from './pages/ReportsAnalytics';

function ProtectedRoute({ children }: { children: React.ReactElement }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface dark:bg-dark-surface text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Loading FDR360 session...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <InstitutionDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/fdr-repository"
              element={
                <ProtectedRoute>
                  <FDRRepository />
                </ProtectedRoute>
              }
            />
            <Route
              path="/submit-fdr"
              element={
                <ProtectedRoute>
                  <NewFDRSubmission />
                </ProtectedRoute>
              }
            />
            <Route
              path="/ocr-verification"
              element={
                <ProtectedRoute>
                  <OCRVerificationWorkspace />
                </ProtectedRoute>
              }
            />
            <Route
              path="/discrepancies"
              element={
                <ProtectedRoute>
                  <DiscrepancyManagement />
                </ProtectedRoute>
              }
            />
            <Route
              path="/scrutiny"
              element={
                <ProtectedRoute>
                  <OfficerScrutinyWorkspace />
                </ProtectedRoute>
              }
            />
            <Route
              path="/maturity"
              element={
                <ProtectedRoute>
                  <MaturityMonitoring />
                </ProtectedRoute>
              }
            />
            <Route
              path="/renewals"
              element={
                <ProtectedRoute>
                  <RenewalReplacement />
                </ProtectedRoute>
              }
            />
            <Route
              path="/releases"
              element={
                <ProtectedRoute>
                  <ReleaseRefundRequests />
                </ProtectedRoute>
              }
            />
            <Route
              path="/assistant"
              element={
                <ProtectedRoute>
                  <RegulatoryAIAssistant />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute>
                  <ReportsAnalytics />
                </ProtectedRoute>
              }
            />
            <Route
              path="/audit-logs"
              element={
                <ProtectedRoute>
                  <AuditLogs />
                </ProtectedRoute>
              }
            />
            <Route
              path="/administration"
              element={
                <ProtectedRoute>
                  <Administration />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
