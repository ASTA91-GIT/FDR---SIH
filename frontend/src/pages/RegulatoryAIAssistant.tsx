import React, { useEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { apiRequest } from '../api';
import { AppShell } from '../components/AppShell';
import { ConfirmModal } from '../components/ConfirmModal';
import { RegulatoryClause } from '../types';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  mode?: string;
  citations?: RegulatoryClause[];
}

const SUGGESTED_PROMPTS = [
  'Explain the applicable FDR requirements.',
  'Which documents are needed for a release request?',
  'Summarize the scrutiny findings for this FDR.',
  'Show institutions with upcoming maturities.',
];

export const RegulatoryAIAssistant: React.FC = () => {
  const [corpus, setCorpus] = useState<RegulatoryClause[]>([]);
  const [corpusQuery, setCorpusQuery] = useState('');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeClause, setActiveClause] = useState<RegulatoryClause | null>(null);
  const threadEndRef = useRef<HTMLDivElement>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'user',
      text: 'Which documents are needed for a release request?',
    },
    {
      role: 'assistant',
      mode: 'Indexed Clause Retrieval',
      text:
        'For an institutional FDR release request after completion of the prescribed 10-year lock-in period, the indexed AICTE Approval Process Handbook specifies:\n' +
        '• Formal institutional request letter signed by the Authorized Representative.\n' +
        '• Original FDR tenure completion / maturity verification record.\n' +
        '• No-dues and zero-discrepancy clearance from the Regional Office.',
      citations: [
        {
          id: 2,
          doc_title: 'AICTE Approval Process Handbook',
          doc_filename: 'AICTE_APH_2025_v2.pdf',
          version: '2025.2',
          clause_ref: 'Clause 1.6.4',
          page_ref: 'p. 44',
          content:
            'For an institutional FDR release request after completion of the prescribed 10-year lock-in period, institutions must submit a formal request letter, tenure completion record, and Regional Office no-dues clearance.',
          keywords: '',
        },
      ],
    },
  ]);

  const loadCorpus = async (q = corpusQuery) => {
    const res = await apiRequest<{ results: RegulatoryClause[] }>(
      `/ai/corpus/${q ? `?q=${encodeURIComponent(q)}` : ''}`
    );
    setCorpus(res.results);
  };

  useEffect(() => {
    const t = setTimeout(() => loadCorpus(corpusQuery), 180);
    return () => clearTimeout(t);
  }, [corpusQuery]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const askQuestion = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || loading) return;
    const history = messages
      .filter((m) => m.mode !== 'Error')
      .slice(-10)
      .map((m) => ({ role: m.role, text: m.text }));
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setPrompt('');
    setLoading(true);
    try {
      const res = await apiRequest<{
        answer: string;
        mode: string;
        citations: RegulatoryClause[];
      }>('/ai/query/', {
        method: 'POST',
        body: JSON.stringify({ question: q, history }),
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.answer,
          mode: res.mode,
          citations: res.citations,
        },
      ]);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          mode: 'Error',
          text: e instanceof Error ? e.message : 'Unable to query regulatory assistant.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell
      sectionLabel="Intelligence"
      pageLabel="FDR360 Regulatory Assistant"
      headerBadge="LOCAL OLLAMA / RAG"
      sidebarFooterTop="Ollama Local RAG"
      sidebarFooterBottom="Connected / Indexed"
      showSearch={false}
    >
      <main className="flex-1 p-gutter-xl max-w-[1440px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left: Chat & Advisory Workspace */}
        <section className="lg:col-span-8 bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md flex flex-col min-h-[680px]">
          <div className="p-gutter-lg border-b border-light-outline dark:border-dark-outline flex items-center justify-between">
            <div>
              <h1 className="font-headline text-headline-md">FDR360 Regulatory Assistant</h1>
              <p className="text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Grounded exclusively in indexed AICTE regulatory documents via local Ollama inference.
              </p>
            </div>
          </div>

          {/* Mandatory Advisory Notice */}
          <div className="mx-gutter-lg mt-gutter-md p-gutter-sm rounded bg-light-warning-container/40 dark:bg-dark-warning-container/30 border border-warm-yellow/40 flex items-center gap-gutter-sm text-body-sm">
            <Info className="w-4 h-4 text-warm-yellow shrink-0" aria-hidden="true" />
            <span>
              AI-generated guidance is advisory. Always verify applicable regulations and obtain authorized officer approval.
            </span>
          </div>

          {/* Suggested Prompts */}
          <div className="px-gutter-lg pt-gutter-md flex flex-wrap gap-gutter-xs">
            {SUGGESTED_PROMPTS.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => askQuestion(sp)}
                className="px-gutter-md py-1 rounded border border-light-secondary/40 text-light-secondary dark:text-dark-secondary text-body-sm hover:bg-light-secondary-container/40"
              >
                {sp}
              </button>
            ))}
          </div>

          {/* Conversation Thread */}
          <div className="flex-1 p-gutter-lg flex flex-col gap-gutter-lg overflow-y-auto max-h-[460px]">
            {messages.map((m, idx) =>
              m.role === 'user' ? (
                <div
                  key={idx}
                  className="self-end max-w-xl p-gutter-md rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-body-md"
                >
                  {m.text}
                </div>
              ) : (
                <div
                  key={idx}
                  className="max-w-2xl p-gutter-lg rounded border border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-gutter-sm text-body-md"
                >
                  <div className="flex items-center justify-between text-label-sm text-light-secondary dark:text-dark-secondary">
                    <span>FDR360 Regulatory Assistant ({m.mode || 'RAG'})</span>
                    {m.citations && <span className="font-mono">Retrieved {m.citations.length} clauses</span>}
                  </div>
                  <div className="whitespace-pre-line text-body-sm leading-relaxed">{m.text}</div>
                  {m.citations && m.citations.length > 0 && (
                    <div className="pt-gutter-sm border-t border-light-outline dark:border-dark-outline flex flex-wrap gap-gutter-sm text-body-sm">
                      {m.citations.map((c, ci) => (
                        <button
                          key={ci}
                          type="button"
                          onClick={() => setActiveClause(c)}
                          className="px-2 py-0.5 rounded bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-mono text-mono-sm hover:underline"
                        >
                          Source: {c.doc_filename} | {c.clause_ref} | {c.page_ref}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            )}
            {loading && (
              <div className="max-w-md p-gutter-md rounded border border-light-outline dark:border-dark-outline text-body-sm text-light-on-surface-variant">
                Thinking...
              </div>
            )}
            <div ref={threadEndRef} />
          </div>

          {/* Prompt Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion(prompt);
            }}
            className="p-gutter-md border-t border-light-outline dark:border-dark-outline flex items-center gap-gutter-sm"
          >
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask a regulatory question over indexed AICTE documents..."
              className="flex-1 px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-md"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-gutter-lg py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-label-lg disabled:opacity-50"
            >
              Ask Assistant
            </button>
          </form>
        </section>

        {/* Right: Indexed Regulatory Documents & Retrieved References */}
        <aside className="lg:col-span-4 bg-light-surface-container dark:bg-dark-surface-container border border-light-outline dark:border-dark-outline rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-md border-b border-light-outline dark:border-dark-outline pb-gutter-sm">
            Indexed Regulatory Corpus
          </h2>
          <input
            type="search"
            value={corpusQuery}
            onChange={(e) => setCorpusQuery(e.target.value)}
            placeholder="Search regulatory documents..."
            className="px-gutter-md py-1.5 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-low text-body-sm"
          />
          <div className="flex flex-col gap-gutter-sm text-body-sm">
            {corpus.map((cl, idx) => (
              <div
                key={cl.id}
                className={`p-gutter-sm rounded border ${
                  idx === 0
                    ? 'border-light-secondary/40 bg-light-secondary-container/20'
                    : 'border-light-outline dark:border-dark-outline'
                }`}
              >
                <p className="font-medium">{cl.doc_title}</p>
                <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Version: {cl.version} | {cl.clause_ref} | {cl.page_ref}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveClause(cl)}
                  className="text-label-sm text-light-secondary dark:text-dark-secondary hover:underline mt-1 inline-block"
                >
                  Open Retrieved Reference →
                </button>
              </div>
            ))}
          </div>
        </aside>
      </main>

      <ConfirmModal
        open={Boolean(activeClause)}
        title={activeClause ? `${activeClause.doc_title} (${activeClause.clause_ref})` : ''}
        confirmLabel="Close Reference"
        cancelLabel="Dismiss"
        description={
          activeClause && (
            <div className="flex flex-col gap-2">
              <p className="font-mono text-mono-sm text-light-secondary dark:text-dark-secondary">
                {activeClause.doc_filename} | v{activeClause.version} | {activeClause.page_ref}
              </p>
              <p className="text-body-md text-light-on-surface dark:text-dark-on-surface">
                {activeClause.content}
              </p>
            </div>
          )
        }
        onCancel={() => setActiveClause(null)}
        onConfirm={() => setActiveClause(null)}
      />
    </AppShell>
  );
};
