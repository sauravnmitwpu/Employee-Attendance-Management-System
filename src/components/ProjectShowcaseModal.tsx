import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { HealthStatus, api } from '../api.ts';

interface ProjectShowcaseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type TabKey = 'architecture' | 'mongoose' | 'cloud' | 'viva';

export const ProjectShowcaseModal: React.FC<ProjectShowcaseModalProps> = ({ isOpen, onClose }) => {
  const [tab, setTab] = useState<TabKey>('architecture');
  const [health, setHealth] = useState<HealthStatus | null>(null);

  useEffect(() => {
    if (isOpen) {
      api
        .getHealth()
        .then(setHealth)
        .catch(() => setHealth(null));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const tabs: Array<{ id: TabKey; label: string }> = [
    { id: 'architecture', label: 'Stack & AI' },
    { id: 'mongoose', label: 'Mongoose Models' },
    { id: 'cloud', label: 'Docker & Cloud' },
    { id: 'viva', label: 'Viva Q&A' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1F24]/45">
      <div className="w-full max-w-3xl bg-[#FFFFFF] border border-[#E2DDD4] rounded-lg overflow-hidden max-h-[88vh] flex flex-col">
        <div className="px-6 py-4 border-b border-[#E2DDD4] flex items-center justify-between">
          <div>
            <h3 className="font-serif-display text-xl font-semibold text-[#1C1F24]">
              Chronicle System Architecture
            </h3>
            <p className="text-xs text-[#5E646E] mt-0.5">
              MERN Stack · Mongoose ODM · Gemini AI · Docker &amp; Cloud Blueprints
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-[#5E646E] hover:text-[#1C1F24] hover:bg-[#F7F6F3]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented tabs */}
        <div className="px-6 pt-4 pb-3 border-b border-[#E2DDD4] flex items-center gap-2 overflow-x-auto bg-[#F7F6F3]">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? 'bg-[#FFFFFF] text-[#1F3A52] border border-[#E2DDD4]'
                  : 'text-[#5E646E] hover:text-[#1C1F24] border border-transparent'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-sm text-[#32373F] leading-relaxed">
          {tab === 'architecture' && (
            <>
              {health && (
                <div className="bg-[#F7F6F3] border border-[#E2DDD4] rounded-md p-4 text-xs font-mono text-[#1C1F24] grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <span className="text-[#5E646E]">Database engine:</span> {health.database.engine}
                  </div>
                  <div>
                    <span className="text-[#5E646E]">Connection mode:</span> {health.database.mode}
                  </div>
                  <div>
                    <span className="text-[#5E646E]">Mongoose version:</span> v{health.database.mongooseVersion}
                  </div>
                  <div>
                    <span className="text-[#5E646E]">AI integration:</span>{' '}
                    {health.aiConfigured ? 'Server-side Gemini active' : 'Key not set'}
                  </div>
                </div>
              )}
              <div className="space-y-3">
                <h4 className="font-semibold text-[#1C1F24]">Three-Tier MERN + AI Architecture</h4>
                <p>
                  The presentation layer runs React 19 with Vite and Tailwind CSS v4 in an academic editorial warm-slate design. All requests flow through authenticated Express REST routes enforcing JWT verification, role checks, and bcrypt password hashing.
                </p>
                <p>
                  Server-side AI features use the official <code className="font-mono text-xs">@google/genai</code> Interactions API strictly on the backend, grounded in live Mongoose aggregations across attendance, overtime, punctuality, and leave collections.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E2DDD4]">
                <div>
                  <h5 className="text-xs font-semibold text-[#1C1F24]">Security Controls</h5>
                  <ul className="mt-1.5 space-y-1 text-xs text-[#4B515A] list-disc pl-4">
                    <li>Password hashes hidden via Mongoose <code className="font-mono">select: false</code></li>
                    <li>Atomic duplicate check-in prevention via unique compound index</li>
                    <li>CSV formula-injection neutralization on exports</li>
                    <li>IP-based login rate limiting</li>
                  </ul>
                </div>
                <div>
                  <h5 className="text-xs font-semibold text-[#1C1F24]">Embedded AI Capabilities</h5>
                  <ul className="mt-1.5 space-y-1 text-xs text-[#4B515A] list-disc pl-4">
                    <li>14-day attendance anomaly &amp; insights briefings</li>
                    <li>Leave justification and admin review drafting</li>
                    <li>Multi-turn workforce Q&amp;A copilot for admins</li>
                    <li>Executive monthly report summarization</li>
                  </ul>
                </div>
              </div>
            </>
          )}

          {tab === 'mongoose' && (
            <div className="space-y-4">
              <p className="text-xs text-[#5E646E]">
                Every live route queries genuine Mongoose models. When <code className="font-mono">MONGODB_URI</code> is set, it connects directly to MongoDB Atlas or Docker MongoDB; otherwise it boots an isolated in-memory MongoDB server automatically.
              </p>
              <div className="divide-y divide-[#E2DDD4] border border-[#E2DDD4] rounded-md">
                {[
                  {
                    name: 'User',
                    fields: 'name, email (unique lowercase), passwordHash (select: false), department, jobTitle, role, active, leaveQuotas',
                  },
                  {
                    name: 'Attendance',
                    fields: 'employee (ObjectId ref User), date (YYYY-MM-DD), checkIn, checkOut, workingHours, overtimeHours, isLate, regularization sub-doc · Unique index { employee: 1, date: 1 }',
                  },
                  {
                    name: 'Leave',
                    fields: 'employee (ref User), startDate, endDate, leaveType, daysCount, reason, status, reviewedBy (ref User), reviewerComment',
                  },
                  {
                    name: 'Announcement',
                    fields: 'title, message, priority, author (ref User), authorName, timestamps',
                  },
                  {
                    name: 'AiInsight',
                    fields: 'dateKey, headline, summary, findings[], recommendedActions[], metricsSnapshot, generatedBy',
                  },
                  {
                    name: 'AiChatSession',
                    fields: 'owner (ref User), title, messages[{ role, text, timestamp, snapshotLabel }]',
                  },
                ].map((m) => (
                  <div key={m.name} className="p-3.5">
                    <p className="font-mono text-xs font-semibold text-[#1F3A52]">{m.name}</p>
                    <p className="text-xs text-[#4B515A] mt-1">{m.fields}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'cloud' && (
            <div className="space-y-4 text-xs text-[#4B515A]">
              <div>
                <h4 className="text-sm font-semibold text-[#1C1F24]">Multi-Stage Docker Container</h4>
                <p className="mt-1">
                  Builds the React/Vite production bundle in stage 1, then packages a slim non-root Node.js runner serving both static assets and the Express/Mongoose API on port 3000 with an automated <code className="font-mono">/api/health</code> probe.
                </p>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-[#1C1F24]">Local Stack via Docker Compose</h4>
                <pre className="mt-1.5 p-3 bg-[#F7F6F3] border border-[#E2DDD4] rounded-md font-mono text-[11px] text-[#1C1F24] overflow-x-auto">
                  docker compose up --build
                </pre>
                <p className="mt-1.5">
                  Starts the application container alongside <code className="font-mono">mongo:7</code> backed by a persistent named volume.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E2DDD4]">
                <div>
                  <h5 className="font-semibold text-[#1C1F24]">Cloud Deployment Blueprints</h5>
                  <p className="mt-1">
                    Includes ready-to-use manifests for Google Cloud Run, Render, and MongoDB Atlas environment configuration.
                  </p>
                </div>
                <div>
                  <h5 className="font-semibold text-[#1C1F24]">GitHub Actions CI/CD</h5>
                  <p className="mt-1">
                    Automatically runs TypeScript verification, production build checks, and automated API/attendance tests on every push and pull request.
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === 'viva' && (
            <div className="space-y-4">
              {[
                {
                  q: 'How does the system prevent duplicate daily check-ins under concurrent requests?',
                  a: 'The Attendance schema defines a MongoDB compound unique index on { employee: 1, date: 1 }. Even if two check-in requests arrive simultaneously, MongoDB rejects the second insert with error code 11000, which Express maps to HTTP 409 Conflict.',
                },
                {
                  q: 'Why use an in-memory MongoDB server alongside MONGODB_URI?',
                  a: 'Zero-config evaluators can immediately run genuine Mongoose schemas, indexes, and aggregations without provisioning an external cluster first. In Docker or production, setting MONGODB_URI seamlessly connects the exact same models to mongo:7 or MongoDB Atlas.',
                },
                {
                  q: 'How are AI responses grounded without leaking credentials or fabricating numbers?',
                  a: 'The browser never imports the AI SDK or handles API keys. Authenticated Express endpoints compute verified Mongoose snapshots (excluding password hashes) and pass them to Gemini using structured JSON schemas for deterministic UI rendering.',
                },
                {
                  q: 'How is CSV export secured against spreadsheet formula injection?',
                  a: 'Every exported cell passes through sanitizeCsvField(), prefixing values starting with =, +, -, or @ with a safe character and RFC-4180 quoting commas and newlines.',
                },
              ].map((item, idx) => (
                <div key={idx} className="pb-3 border-b border-[#E2DDD4] last:border-0">
                  <p className="text-sm font-semibold text-[#1C1F24]">
                    0{idx + 1}. {item.q}
                  </p>
                  <p className="text-xs text-[#4B515A] mt-1 leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
