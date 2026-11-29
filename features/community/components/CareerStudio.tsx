'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import {
  BookmarkPlus,
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Compass,
  ExternalLink,
  FileUp,
  Loader2,
  Mic,
  MicOff,
  Play,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import type {
  CodingDrillDifficulty,
  CodingDrillEvaluation,
  CodingDrillProblem,
  CommunityCareerReport,
  InterviewRoundType,
  MockInterviewEvaluation,
  MockInterviewQuestion,
} from '../types';
import { useSaveToVault } from '@/features/vault/hooks/useSaveToVault';
import SaveToVaultButton from '@/features/vault/components/SaveToVaultButton';

function SaveCodingDrillBtn({
  problem,
  evaluation,
  language,
  code,
}: {
  problem: CodingDrillProblem;
  evaluation: CodingDrillEvaluation;
  language: string;
  code: string;
}) {
  const { status, saveItem } = useSaveToVault();
  const dedupeSlug = problem.title.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 60);
  return (
    <SaveToVaultButton
      status={status}
      pillarKey="community"
      variant="subtle"
      label="Save Solution to Vault"
      onClick={() =>
        void saveItem({
          pillarKey: 'community',
          itemType: 'code',
          title: `Coding Drill (${evaluation.score}/100): ${problem.title}`,
          summary: `${language} · Time ${evaluation.timeComplexity} · Space ${evaluation.spaceComplexity}`,
          contentMd: [
            `# ${problem.title} (${problem.difficulty})`,
            '',
            problem.promptMd,
            '',
            `## Solution (${language})`,
            `\`\`\`${language}\n${code}\n\`\`\``,
            '',
            `## Evaluation (${evaluation.score}/100 · ${evaluation.passed ? 'Passed' : 'Needs Revision'})`,
            `- **Time:** ${evaluation.timeComplexity}`,
            `- **Space:** ${evaluation.spaceComplexity}`,
            '',
            evaluation.feedbackMd,
          ].join('\n'),
          tags: ['career-studio', 'coding-drill', language, problem.difficulty],
          sourceUrl: '/dashboard/community/studio',
          dedupeKey: `community:coding:${dedupeSlug}`,
          payload: { problem, evaluation, language },
        })
      }
    />
  );
}

interface CareerStudioProps {
  initialReports: CommunityCareerReport[];
  projectsCount: number;
  badgesCount: number;
}

type StudioSection = 'auditor' | 'interview' | 'coding' | 'roadmap';

const PRIORITY_PILL: Record<'high' | 'medium' | 'low', string> = {
  high: 'zd-comm-pill--emerald',
  medium: 'zd-comm-pill--blue',
  low: 'zd-comm-pill--emerald',
};

export function CareerStudio({
  initialReports,
  projectsCount,
  badgesCount,
}: CareerStudioProps) {
  const [section, setSection] = useState<StudioSection>('auditor');
  const [reports, setReports] = useState<CommunityCareerReport[]>(initialReports);
  const [activeReportId, setActiveReportId] = useState<string | null>(
    initialReports[0]?.id ?? null
  );

  const activeReport =
    reports.find((r) => r.id === activeReportId) ?? reports[0] ?? null;

  // â”€â”€ 1. Resume & Portfolio Auditor state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [targetRole, setTargetRole] = useState(
    initialReports[0]?.target_role || 'Full-Stack AI Engineer'
  );
  const [careerGoal, setCareerGoal] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [uploadedDoc, setUploadedDoc] = useState<{
    id: string;
    fileName: string;
  } | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Vault export state
  const [exportingVault, setExportingVault] = useState(false);
  const [vaultToast, setVaultToast] = useState<string | null>(null);

  // â”€â”€ 2. AI Mock Interviewer state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [roundType, setRoundType] = useState<InterviewRoundType>('technical');
  const [questions, setQuestions] = useState<MockInterviewQuestion[]>([]);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [generatingQs, setGeneratingQs] = useState(false);
  const [answerText, setAnswerText] = useState('');
  const [evaluatingAnswer, setEvaluatingAnswer] = useState(false);
  const [interviewEval, setInterviewEval] = useState<MockInterviewEvaluation | null>(
    null
  );
  const [interviewError, setInterviewError] = useState<string | null>(null);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // â”€â”€ 3. Coding Practice Lab state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [drillTopic, setDrillTopic] = useState('Arrays & Sliding Window');
  const [drillDifficulty, setDrillDifficulty] =
    useState<CodingDrillDifficulty>('medium');
  const [generatingDrill, setGeneratingDrill] = useState(false);
  const [drillProblem, setDrillProblem] = useState<CodingDrillProblem | null>(null);
  const [drillCode, setDrillCode] = useState('');
  const [evaluatingCode, setEvaluatingCode] = useState(false);
  const [drillEval, setDrillEval] = useState<CodingDrillEvaluation | null>(null);
  const [drillError, setDrillError] = useState<string | null>(null);

  // â”€â”€ Handlers: PDF Upload â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPdf(true);
    setAuditError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/intelligence/documents/upload', {
        method: 'POST',
        body: formData,
      });
      const json = (await res.json().catch(() => ({}))) as {
        document?: { id: string; file_name: string };
        error?: string;
      };
      if (!res.ok || !json.document) {
        setAuditError(json.error || 'Failed to index PDF resume.');
        return;
      }
      setUploadedDoc({
        id: json.document.id,
        fileName: json.document.file_name,
      });
    } catch {
      setAuditError('Network error uploading PDF resume.');
    } finally {
      setUploadingPdf(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // â”€â”€ Handlers: Analyze Portfolio & Resume â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleRunAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAnalyzing(true);
    setAuditError(null);
    setVaultToast(null);
    try {
      const res = await fetch('/api/community/career/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetRole: targetRole.trim(),
          careerGoal: careerGoal.trim() || undefined,
          resumeText: resumeText.trim() || undefined,
          documentId: uploadedDoc?.id ?? null,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        report?: CommunityCareerReport;
        error?: string;
        details?: string[];
      };
      if (!res.ok || !json.report) {
        setAuditError(json.details?.[0] || json.error || 'Career audit failed.');
        return;
      }
      setReports((prev) => [json.report!, ...prev]);
      setActiveReportId(json.report.id);
    } catch {
      setAuditError('Network error running career audit.');
    } finally {
      setAnalyzing(false);
    }
  };

  // â”€â”€ Handlers: Export to Knowledge Vault â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleExportToVault = async (params: {
    kind: 'roadmap' | 'interview_scorecard';
    title: string;
    summary: string;
    contentMd: string;
    tags: string[];
    reportId?: string | null;
  }) => {
    setExportingVault(true);
    setVaultToast(null);
    try {
      const res = await fetch('/api/community/career/export-vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; item?: { id?: string } };
      if (!res.ok) {
        setVaultToast(json.error || 'Failed to save to Vault.');
        return;
      }
      setVaultToast('Saved to Knowledge Vault!');
      if (typeof window !== 'undefined' && json.item?.id) {
        window.dispatchEvent(
          new CustomEvent('zevra:vault-saved', {
            detail: {
              pillarKey: 'community',
              title: params.title,
              itemId: json.item.id,
            },
          })
        );
      }
    } catch {
      setVaultToast('Network error saving to Vault.');
    } finally {
      setExportingVault(false);
    }
  };

  // â”€â”€ Handlers: Mock Interview â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleGenerateQuestions = async () => {
    setGeneratingQs(true);
    setInterviewError(null);
    setInterviewEval(null);
    try {
      const res = await fetch('/api/community/career/interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'mock_interview',
          action: 'generate',
          targetRole: targetRole.trim() || 'Software Engineer',
          roundType,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        questions?: MockInterviewQuestion[];
        error?: string;
      };
      if (!res.ok || !json.questions) {
        setInterviewError(json.error || 'Failed to generate questions.');
        return;
      }
      setQuestions(json.questions);
      setQuestionIdx(0);
      setAnswerText('');
    } catch {
      setInterviewError('Network error generating mock interview.');
    } finally {
      setGeneratingQs(false);
    }
  };

  const handleEvaluateAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentQ = questions[questionIdx];
    if (!currentQ) return;
    setEvaluatingAnswer(true);
    setInterviewError(null);
    setVaultToast(null);
    try {
      const res = await fetch('/api/community/career/interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'mock_interview',
          action: 'evaluate',
          targetRole: targetRole.trim() || 'Software Engineer',
          roundType,
          question: currentQ.question,
          answer: answerText.trim(),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        evaluation?: MockInterviewEvaluation;
        error?: string;
        details?: string[];
      };
      if (!res.ok || !json.evaluation) {
        setInterviewError(
          json.details?.[0] || json.error || 'Failed to evaluate response.'
        );
        return;
      }
      setInterviewEval(json.evaluation);
    } catch {
      setInterviewError('Network error evaluating response.');
    } finally {
      setEvaluatingAnswer(false);
    }
  };

  // â”€â”€ Handlers: Voice Mic Transcription â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const toggleRecording = async () => {
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        if (blob.size === 0) return;

        setTranscribing(true);
        try {
          const formData = new FormData();
          formData.append('audio', blob, 'interview-answer.webm');
          const res = await fetch('/api/intelligence/voice/transcribe', {
            method: 'POST',
            body: formData,
          });
          const json = (await res.json().catch(() => ({}))) as {
            text?: string;
            error?: string;
          };
          if (res.ok && json.text) {
            setAnswerText((prev) => (prev ? `${prev} ${json.text}` : json.text!));
          } else if (json.error) {
            setInterviewError(json.error);
          }
        } catch {
          setInterviewError('Voice transcription failed.');
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setInterviewError(null);
    } catch {
      setInterviewError('Microphone permission denied or unavailable.');
    }
  };

  // â”€â”€ Handlers: Coding Practice Lab â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const handleGenerateDrill = async () => {
    setGeneratingDrill(true);
    setDrillError(null);
    setDrillEval(null);
    try {
      const res = await fetch('/api/community/career/interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'coding_drill',
          action: 'generate',
          targetRole: targetRole.trim() || 'Software Engineer',
          topic: drillTopic.trim() || 'Arrays & Hashing',
          difficulty: drillDifficulty,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        problem?: CodingDrillProblem;
        error?: string;
      };
      if (!res.ok || !json.problem) {
        setDrillError(json.error || 'Failed to generate coding drill.');
        return;
      }
      setDrillProblem(json.problem);
      setDrillCode(json.problem.starterCode || '');
    } catch {
      setDrillError('Network error generating coding drill.');
    } finally {
      setGeneratingDrill(false);
    }
  };

  const handleEvaluateDrill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!drillProblem) return;
    setEvaluatingCode(true);
    setDrillError(null);
    try {
      const res = await fetch('/api/community/career/interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'coding_drill',
          action: 'evaluate',
          problemTitle: drillProblem.title,
          problemPrompt: drillProblem.promptMd,
          language: 'typescript',
          code: drillCode,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        evaluation?: CodingDrillEvaluation;
        error?: string;
        details?: string[];
      };
      if (!res.ok || !json.evaluation) {
        setDrillError(
          json.details?.[0] || json.error || 'Failed to evaluate code.'
        );
        return;
      }
      setDrillEval(json.evaluation);
    } catch {
      setDrillError('Network error evaluating code.');
    } finally {
      setEvaluatingCode(false);
    }
  };

  const currentQuestion = questions[questionIdx] ?? null;

  return (
    <div className="zd-comm-column" style={{ gap: 16 }}>
      {/* Sub-Studio Segmented Switcher */}
      <div className="zd-comm-toolbar">
        <div className="zd-comm-segmented" role="tablist" aria-label="Career Studio modules">
          {(
            [
              { key: 'auditor', label: 'Resume Audit' },
              { key: 'interview', label: 'Mock Interview' },
              { key: 'coding', label: 'Coding Practice' },
              { key: 'roadmap', label: `4-Week Plan (${reports.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={section === item.key}
              className={`zd-comm-segmented-btn ${section === item.key ? 'is-active' : ''}`}
              onClick={() => setSection(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="zd-comm-pill-row">
          <span className="zd-comm-pill">
            <Briefcase size={11} />
            <span>{projectsCount} Shipped Projects</span>
          </span>
          <span className="zd-comm-pill zd-comm-pill--emerald">
            <Sparkles size={11} />
            <span>{badgesCount} Verified Badges</span>
          </span>
          <Link href="/dashboard/vault" className="zd-comm-btn zd-comm-btn--sm">
            <span>Knowledge Vault</span>
            <ExternalLink size={12} />
          </Link>
        </div>
      </div>

      {vaultToast && (
        <div className="zd-comm-pill zd-comm-pill--emerald" style={{ alignSelf: 'flex-start', padding: '6px 12px' }}>
          <CheckCircle2 size={13} />
          <span>{vaultToast}</span>
        </div>
      )}

      {/* â”€â”€ 1. RESUME & PORTFOLIO AUDITOR â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {section === 'auditor' && (
        <div className="zd-comm-split-grid">
          <form className="zd-comm-card" onSubmit={handleRunAudit}>
            <div className="zd-comm-section-head">
              <h2 className="zd-comm-section-title">
                <Target size={16} color="#34d399" />
                <span>Resume &amp; Portfolio Review</span>
              </h2>
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="career-role">
                Target Role *
              </label>
              <input
                id="career-role"
                required
                minLength={2}
                maxLength={120}
                placeholder="e.g. Full-Stack AI Engineer"
                className="zd-comm-input"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
              />
            </div>

            <div className="zd-comm-field">
              <label className="zd-comm-label" htmlFor="career-goal">
                Career Goal / Timeline (optional)
              </label>
              <input
                id="career-goal"
                maxLength={400}
                placeholder="e.g. Summer 2026 SWE internship or founding engineer role"
                className="zd-comm-input"
                value={careerGoal}
                onChange={(e) => setCareerGoal(e.target.value)}
              />
            </div>

            <div className="zd-comm-field">
              <div className="zd-comm-section-head">
                <label className="zd-comm-label" htmlFor="career-resume">
                  Resume PDF Upload or Paste Text
                </label>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handlePdfUpload}
                    style={{ display: 'none' }}
                  />
                  <button
                    type="button"
                    className="zd-comm-btn zd-comm-btn--sm"
                    disabled={uploadingPdf}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {uploadingPdf ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <FileUp size={12} />
                    )}
                    <span>{uploadingPdf ? 'Indexing PDF...' : 'Upload Resume PDF'}</span>
                  </button>
                </div>
              </div>

              {uploadedDoc && (
                <div className="zd-comm-pill zd-comm-pill--emerald" style={{ alignSelf: 'flex-start' }}>
                  <CheckCircle2 size={11} />
                  <span>Indexed: {uploadedDoc.fileName}</span>
                </div>
              )}

              <textarea
                id="career-resume"
                rows={5}
                placeholder="Paste resume highlights or leave blank to audit your live ZEVRA projects & verified badges..."
                className="zd-comm-textarea"
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
              />
            </div>

            {auditError && (
              <p style={{ color: '#fca5a5', fontSize: '0.78rem', margin: 0 }}>{auditError}</p>
            )}

            <div className="zd-comm-card-foot">
              <span className="zd-comm-author-sub">
                Includes your shipped projects &amp; badges
              </span>
              <button
                type="submit"
                disabled={analyzing}
                className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
              >
                {analyzing ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Sparkles size={13} />
                )}
                <span>{analyzing ? 'Auditing...' : 'Run Career Audit'}</span>
              </button>
            </div>
          </form>

          {/* Active Report Output */}
          <div className="zd-comm-column">
            {!activeReport ? (
              <div className="zd-comm-empty">
                Run your first Career Audit to generate a Portfolio Score, Skill-Gap Matrix, recommended roles, and a 4-week milestone roadmap.
              </div>
            ) : (
              <>
                <article className="zd-comm-card">
                  <div className="zd-comm-card-top">
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <p className="zd-comm-eyebrow">Latest Audit · {activeReport.target_role}</p>
                      <h3 className="zd-comm-card-title">Portfolio Readiness Score</h3>
                      <p className="zd-comm-card-body" style={{ marginTop: 6 }}>
                        {activeReport.resume_summary}
                      </p>
                    </div>
                    <div
                      className="zd-comm-score-ring"
                      style={{ ['--score' as string]: activeReport.portfolio_score }}
                      aria-label={`Portfolio score ${activeReport.portfolio_score} out of 100`}
                    >
                      <div className="zd-comm-score-ring-inner">
                        {activeReport.portfolio_score}
                      </div>
                    </div>
                  </div>

                  <div className="zd-comm-card-foot">
                    <button
                      type="button"
                      className="zd-comm-btn zd-comm-btn--sm"
                      onClick={() => setSection('roadmap')}
                    >
                      <Compass size={12} />
                      <span>Open 4-Week Roadmap</span>
                    </button>
                    <button
                      type="button"
                      className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                      disabled={exportingVault}
                      onClick={() =>
                        handleExportToVault({
                          kind: 'roadmap',
                          title: `Career Roadmap: ${activeReport.target_role}`,
                          summary: activeReport.resume_summary.slice(0, 580),
                          contentMd: activeReport.roadmap_md,
                          tags: ['career-studio', 'roadmap', activeReport.target_role],
                          reportId: activeReport.id,
                        })
                      }
                    >
                      {exportingVault ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <BookmarkPlus size={12} />
                      )}
                      <span>Save Roadmap to Vault</span>
                    </button>
                  </div>
                </article>

                {/* Skill-Gap Matrix */}
                <article className="zd-comm-card">
                  <h3 className="zd-comm-section-title">
                    <TrendingUp size={15} color="#34d399" />
                    <span>Skill-Gap Matrix</span>
                  </h3>
                  {activeReport.skill_gaps.map((gap, i) => (
                    <div key={`${gap.skill}-${i}`} className="zd-comm-review-block">
                      <div className="zd-comm-card-top">
                        <strong style={{ fontSize: '0.82rem', color: '#f8fafc' }}>
                          {gap.skill}
                        </strong>
                        <span className={`zd-comm-pill ${PRIORITY_PILL[gap.priority] || ''}`}>
                          {gap.priority} priority
                        </span>
                      </div>
                      <p className="zd-comm-review-text">{gap.gapReason}</p>
                      <p className="zd-comm-review-text" style={{ color: 'var(--comm-accent-text, #a7f3d0)' }}>
                        Action: {gap.actionStep}
                      </p>
                    </div>
                  ))}
                </article>

                {/* Portfolio Improvements + Recommended Roles */}
                <div className="zd-comm-career-grid">
                  <article className="zd-comm-card">
                    <h3 className="zd-comm-section-title">Live Portfolio Upgrades</h3>
                    {activeReport.portfolio_improvements.length === 0 ? (
                      <p className="zd-comm-card-body">Ship projects to unlock tailored upgrades.</p>
                    ) : (
                      activeReport.portfolio_improvements.map((imp, i) => (
                        <p key={i} className="zd-comm-card-body">
                          • {imp}
                        </p>
                      ))
                    )}
                  </article>

                  <article className="zd-comm-card">
                    <h3 className="zd-comm-section-title">Recommended Roles</h3>
                    {activeReport.recommended_roles.map((r, i) => (
                      <div key={i} className="zd-comm-review-block">
                        <div className="zd-comm-card-top">
                          <strong style={{ fontSize: '0.8rem', color: '#f8fafc' }}>
                            {r.role}
                          </strong>
                          <span className="zd-comm-pill zd-comm-pill--emerald">
                            {r.matchScore}% match
                          </span>
                        </div>
                        <p className="zd-comm-review-text">{r.reason}</p>
                      </div>
                    ))}
                  </article>
                </div>

                {/* Recommended Projects */}
                {activeReport.recommended_projects.length > 0 && (
                  <article className="zd-comm-card">
                    <h3 className="zd-comm-section-title">Recommended Portfolio Projects</h3>
                    <div className="zd-comm-career-grid">
                      {activeReport.recommended_projects.map((proj, i) => (
                        <div key={i} className="zd-comm-review-block">
                          <strong style={{ fontSize: '0.82rem', color: '#f8fafc' }}>
                            {proj.title}
                          </strong>
                          <p className="zd-comm-review-text">{proj.impact}</p>
                          <div className="zd-comm-tags">
                            {(proj.stack ?? []).map((tech) => (
                              <span key={tech} className="zd-comm-tag">
                                {tech}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </article>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* â”€â”€ 2. AI MOCK INTERVIEWER â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {section === 'interview' && (
        <div className="zd-comm-split-grid">
          <div className="zd-comm-card">
            <div className="zd-comm-section-head" style={{ flexWrap: 'wrap' }}>
              <h2 className="zd-comm-section-title">
                <Mic size={16} color="#34d399" />
                <span>AI Mock Interviewer</span>
              </h2>
              <button
                type="button"
                className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                disabled={generatingQs}
                onClick={handleGenerateQuestions}
              >
                {generatingQs ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Sparkles size={12} />
                )}
                <span>{generatingQs ? 'Generating...' : 'Generate Round Questions'}</span>
              </button>
            </div>

            <div className="zd-comm-review-grid">
              <div className="zd-comm-field">
                <label className="zd-comm-label" htmlFor="int-role">
                  Target Role
                </label>
                <input
                  id="int-role"
                  className="zd-comm-input"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                />
              </div>
              <div className="zd-comm-field">
                <label className="zd-comm-label" htmlFor="int-round">
                  Interview Round
                </label>
                <select
                  id="int-round"
                  className="zd-comm-select"
                  value={roundType}
                  onChange={(e) => setRoundType(e.target.value as InterviewRoundType)}
                >
                  <option value="technical">Technical Deep-Dive</option>
                  <option value="system_design">System Design</option>
                  <option value="behavioral">Behavioral (STAR)</option>
                </select>
              </div>
            </div>

            {!currentQuestion ? (
              <div className="zd-comm-empty">
                Choose a target role &amp; round, then click &ldquo;Generate Round Questions&rdquo; to start a timed mock interview with voice or text responses.
              </div>
            ) : (
              <form className="zd-comm-column" onSubmit={handleEvaluateAnswer}>
                <div className="zd-comm-review-block">
                  <div className="zd-comm-card-top">
                    <span className="zd-comm-pill zd-comm-pill--emerald">
                      Question {questionIdx + 1} of {questions.length}
                    </span>
                    <span className="zd-comm-pill">{currentQuestion.focusArea}</span>
                  </div>
                  <p className="zd-comm-card-title" style={{ marginTop: 6 }}>
                    {currentQuestion.question}
                  </p>
                  {currentQuestion.hints.length > 0 && (
                    <div className="zd-comm-tags" style={{ marginTop: 4 }}>
                      {currentQuestion.hints.map((h) => (
                        <span key={h} className="zd-comm-tag">
                          Hint: {h}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="zd-comm-field">
                  <div className="zd-comm-section-head">
                    <label className="zd-comm-label" htmlFor="int-answer">
                      Your Response (type or dictate via mic)
                    </label>
                    <button
                      type="button"
                      className={`zd-comm-btn zd-comm-btn--sm zd-comm-mic-btn ${
                        recording ? 'is-recording' : ''
                      }`}
                      disabled={transcribing}
                      onClick={toggleRecording}
                    >
                      {transcribing ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : recording ? (
                        <MicOff size={12} />
                      ) : (
                        <Mic size={12} />
                      )}
                      <span>
                        {transcribing
                          ? 'Transcribing...'
                          : recording
                          ? 'Stop Recording'
                          : 'Voice Answer'}
                      </span>
                    </button>
                  </div>
                  <textarea
                    id="int-answer"
                    rows={5}
                    required
                    minLength={5}
                    placeholder="Explain your architecture, tradeoffs, or STAR story..."
                    className="zd-comm-textarea"
                    value={answerText}
                    onChange={(e) => setAnswerText(e.target.value)}
                  />
                </div>

                {interviewError && (
                  <p style={{ color: '#fca5a5', fontSize: '0.78rem', margin: 0 }}>
                    {interviewError}
                  </p>
                )}

                <div className="zd-comm-card-foot">
                  <div className="zd-comm-actions">
                    <button
                      type="button"
                      className="zd-comm-btn zd-comm-btn--sm"
                      disabled={questionIdx === 0}
                      onClick={() => {
                        setQuestionIdx((i) => Math.max(0, i - 1));
                        setInterviewEval(null);
                      }}
                    >
                      <ChevronLeft size={13} />
                      <span>Prev</span>
                    </button>
                    <button
                      type="button"
                      className="zd-comm-btn zd-comm-btn--sm"
                      disabled={questionIdx >= questions.length - 1}
                      onClick={() => {
                        setQuestionIdx((i) => Math.min(questions.length - 1, i + 1));
                        setInterviewEval(null);
                      }}
                    >
                      <span>Next</span>
                      <ChevronRight size={13} />
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={evaluatingAnswer}
                    className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                  >
                    {evaluatingAnswer ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Sparkles size={12} />
                    )}
                    <span>{evaluatingAnswer ? 'Scoring...' : 'Grade Response'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="zd-comm-card">
            <h3 className="zd-comm-section-title">Instant Rubric Scorecard</h3>
            {!interviewEval ? (
              <div className="zd-comm-empty">
                Submit a response to receive a 0–100 rubric score, strengths, gaps, and an ideal sample answer.
              </div>
            ) : (
              <div className="zd-comm-column">
                <div className="zd-comm-card-top">
                  <div>
                    <p className="zd-comm-eyebrow">{roundType.replace('_', ' ')} Round</p>
                    <h4 className="zd-comm-card-title">Rubric Evaluation</h4>
                  </div>
                  <div
                    className="zd-comm-score-ring"
                    style={{ ['--score' as string]: interviewEval.score }}
                  >
                    <div className="zd-comm-score-ring-inner">
                      {interviewEval.score}
                    </div>
                  </div>
                </div>

                <div className="zd-comm-review-block">
                  <span className="zd-comm-review-label">Strengths</span>
                  {interviewEval.strengths.map((s, i) => (
                    <p key={i} className="zd-comm-review-text">
                      • {s}
                    </p>
                  ))}
                </div>

                <div className="zd-comm-review-block">
                  <span className="zd-comm-review-label">Gaps to Tighten</span>
                  {interviewEval.gaps.map((g, i) => (
                    <p key={i} className="zd-comm-review-text">
                      • {g}
                    </p>
                  ))}
                </div>

                <div className="zd-comm-review-block">
                  <span className="zd-comm-review-label">Ideal Sample Answer</span>
                  <p className="zd-comm-review-text">{interviewEval.idealSampleAnswer}</p>
                </div>

                <button
                  type="button"
                  className="zd-comm-btn zd-comm-btn--sm"
                  disabled={exportingVault || !currentQuestion}
                  onClick={() =>
                    currentQuestion &&
                    handleExportToVault({
                      kind: 'interview_scorecard',
                      title: `Mock Interview (${interviewEval.score}/100): ${currentQuestion.focusArea}`,
                      summary: currentQuestion.question.slice(0, 580),
                      contentMd: `**Question:** ${currentQuestion.question}\n\n**Score:** ${interviewEval.score}/100\n\n**Strengths:**\n${interviewEval.strengths.map((s) => `- ${s}`).join('\n')}\n\n**Gaps:**\n${interviewEval.gaps.map((g) => `- ${g}`).join('\n')}\n\n**Ideal Answer:**\n${interviewEval.idealSampleAnswer}`,
                      tags: ['career-studio', 'mock-interview', roundType],
                    })
                  }
                >
                  <BookmarkPlus size={12} />
                  <span>Save Scorecard to Vault</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* â”€â”€ 3. CODING PRACTICE LAB â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {section === 'coding' && (
        <div className="zd-comm-split-grid">
          <div className="zd-comm-card">
            <div className="zd-comm-section-head" style={{ flexWrap: 'wrap' }}>
              <h2 className="zd-comm-section-title">
                <Code2 size={16} color="#34d399" />
                <span>Coding Practice Lab</span>
              </h2>
              <button
                type="button"
                className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                disabled={generatingDrill}
                onClick={handleGenerateDrill}
              >
                {generatingDrill ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Play size={12} />
                )}
                <span>{generatingDrill ? 'Generating...' : 'New Coding Drill'}</span>
              </button>
            </div>

            <div className="zd-comm-review-grid">
              <div className="zd-comm-field">
                <label className="zd-comm-label" htmlFor="drill-topic">
                  Topic
                </label>
                <input
                  id="drill-topic"
                  className="zd-comm-input"
                  value={drillTopic}
                  onChange={(e) => setDrillTopic(e.target.value)}
                />
              </div>
              <div className="zd-comm-field">
                <label className="zd-comm-label" htmlFor="drill-diff">
                  Difficulty
                </label>
                <select
                  id="drill-diff"
                  className="zd-comm-select"
                  value={drillDifficulty}
                  onChange={(e) =>
                    setDrillDifficulty(e.target.value as CodingDrillDifficulty)
                  }
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
            </div>

            {!drillProblem ? (
              <div className="zd-comm-empty">
                Pick a topic and difficulty, then click &ldquo;New Coding Drill&rdquo; to practice DSA or practical systems challenges with AI complexity &amp; edge-case grading.
              </div>
            ) : (
              <div className="zd-comm-column">
                <div className="zd-comm-card-top">
                  <h3 className="zd-comm-card-title">{drillProblem.title}</h3>
                  <span className="zd-comm-pill zd-comm-pill--emerald">
                    {drillProblem.difficulty}
                  </span>
                </div>
                <p className="zd-comm-card-body">{drillProblem.promptMd}</p>

                {drillProblem.constraints.length > 0 && (
                  <div className="zd-comm-review-block">
                    <span className="zd-comm-review-label">Constraints</span>
                    {drillProblem.constraints.map((c, i) => (
                      <p key={i} className="zd-comm-review-text">
                        • {c}
                      </p>
                    ))}
                  </div>
                )}

                {drillProblem.examples.length > 0 && (
                  <div className="zd-comm-review-block">
                    <span className="zd-comm-review-label">Examples</span>
                    {drillProblem.examples.map((ex, i) => (
                      <p key={i} className="zd-comm-review-text">
                        Input: {ex.input} â†’ Output: {ex.output}
                        {ex.explanation ? ` (${ex.explanation})` : ''}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <form className="zd-comm-card" onSubmit={handleEvaluateDrill}>
            <h3 className="zd-comm-section-title">TypeScript Solution Editor</h3>
            <textarea
              aria-label="Coding drill solution editor"
              className="zd-comm-code-editor"
              rows={10}
              required
              placeholder="// Click 'New Coding Drill' to load a starter signature..."
              value={drillCode}
              onChange={(e) => setDrillCode(e.target.value)}
            />

            {drillError && (
              <p style={{ color: '#fca5a5', fontSize: '0.78rem', margin: 0 }}>{drillError}</p>
            )}

            <div className="zd-comm-card-foot">
              <span className="zd-comm-author-sub">
                Checks correctness, edge cases &amp; Big-O
              </span>
              <button
                type="submit"
                disabled={evaluatingCode || !drillProblem}
                className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
              >
                {evaluatingCode ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Sparkles size={12} />
                )}
                <span>{evaluatingCode ? 'Evaluating...' : 'Evaluate Code'}</span>
              </button>
            </div>

            {drillEval && (
              <div className="zd-comm-review-block" style={{ marginTop: 6 }}>
                <div className="zd-comm-card-top">
                  <span
                    className={`zd-comm-pill ${
                      drillEval.passed ? 'zd-comm-pill--emerald' : 'zd-comm-pill--emerald'
                    }`}
                  >
                    {drillEval.passed ? 'Passed' : 'Needs Revision'} · {drillEval.score}/100
                  </span>
                  <div className="zd-comm-pill-row">
                    <span className="zd-comm-pill">Time: {drillEval.timeComplexity}</span>
                    <span className="zd-comm-pill">Space: {drillEval.spaceComplexity}</span>
                  </div>
                </div>
                <p className="zd-comm-review-text">{drillEval.feedbackMd}</p>
                {drillEval.edgeCasesMissed.length > 0 && (
                  <p className="zd-comm-review-text" style={{ color: 'var(--comm-accent-text, #a7f3d0)' }}>
                    Edge cases: {drillEval.edgeCasesMissed.join('; ')}
                  </p>
                )}
                {drillProblem && (
                  <div style={{ marginTop: 10 }}>
                    <SaveCodingDrillBtn
                      problem={drillProblem}
                      evaluation={drillEval}
                      language="typescript"
                      code={drillCode}
                    />
                  </div>
                )}
              </div>
            )}
          </form>
        </div>
      )}

      {/* â”€â”€ 4. 4-WEEK CAREER ROADMAP â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {section === 'roadmap' && (
        <div className="zd-comm-column">
          {reports.length === 0 ? (
            <div className="zd-comm-empty">
              No saved career roadmaps yet. Run an audit in &ldquo;Resume &amp; Portfolio Auditor&rdquo; to generate your 4-week milestone roadmap.
            </div>
          ) : (
            <>
              <div className="zd-comm-filters">
                {reports.map((rep) => (
                  <button
                    key={rep.id}
                    type="button"
                    className={`zd-comm-chip ${
                      activeReport?.id === rep.id ? 'is-active' : ''
                    }`}
                    onClick={() => setActiveReportId(rep.id)}
                  >
                    <span>{rep.target_role}</span>
                    <span>({rep.portfolio_score}/100)</span>
                  </button>
                ))}
              </div>

              {activeReport && (
                <article className="zd-comm-card">
                  <div className="zd-comm-card-top">
                    <div>
                      <p className="zd-comm-eyebrow">
                        4-Week Milestone Roadmap ·{' '}
                        {new Date(activeReport.created_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </p>
                      <h2 className="zd-comm-card-title">{activeReport.target_role}</h2>
                    </div>

                    <button
                      type="button"
                      className="zd-comm-btn zd-comm-btn--primary zd-comm-btn--sm"
                      disabled={exportingVault}
                      onClick={() =>
                        handleExportToVault({
                          kind: 'roadmap',
                          title: `4-Week Roadmap: ${activeReport.target_role}`,
                          summary: activeReport.resume_summary.slice(0, 580),
                          contentMd: activeReport.roadmap_md,
                          tags: ['career-studio', 'roadmap', activeReport.target_role],
                          reportId: activeReport.id,
                        })
                      }
                    >
                      {exportingVault ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <BookmarkPlus size={12} />
                      )}
                      <span>Save Roadmap to Vault</span>
                    </button>
                  </div>

                  <div className="zd-comm-roadmap-box">{activeReport.roadmap_md}</div>
                </article>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

