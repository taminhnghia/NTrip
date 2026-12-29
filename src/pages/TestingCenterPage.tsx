import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Database, PlayCircle, Search, ShieldAlert, Webhook } from 'lucide-react';
import { useI18n } from '@/hooks/useI18n';
import { MASTER_DATA_SEED_PROFILES, TEST_SCENARIOS_V8 } from '@/core/v8/masterDataV8';
import { checkHalfOpenAvailability } from '@/core/v8/bookingStateMachineV8';
import { advanceOutboxRetry, verifyWebhookEnvelope, type OutboxEventV8 } from '@/core/v8/ntripOneCore';
import { readPersistedV8Locale, V8_I18N, type UnifiedLocaleCode } from '@/core/v8/i18nV8';

export function TestingCenterPage() {
  const { lp, locale } = useI18n();
  const fallbackV8Locale: UnifiedLocaleCode =
    locale === 'vi' ? 'vi-VN' : locale === 'zh' ? 'zh-CN' : locale === 'ja' ? 'ja-JP' : 'en';
  const str = V8_I18N[readPersistedV8Locale(fallbackV8Locale)];

  const [scenarioQuery, setScenarioQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [conflictOutput, setConflictOutput] = useState<string | null>(null);
  const [webhookOutput, setWebhookOutput] = useState<string | null>(null);

  const filteredScenarios = useMemo(() => {
    const q = scenarioQuery.trim().toLowerCase();
    return TEST_SCENARIOS_V8.filter((s) => {
      if (catFilter !== 'all' && s.category !== catFilter) return false;
      if (!q) return true;
      return `${s.id} ${s.title} ${s.industryCode} ${s.category}`.toLowerCase().includes(q);
    });
  }, [scenarioQuery, catFilter]);

  const runConflictDemo = () => {
    const res = checkHalfOpenAvailability(
      1,
      [{ id: 'b1', startIso: '2026-12-30T10:00:00Z', endIso: '2026-12-30T12:00:00Z', quantity: 1 }],
      { id: 'b2', startIso: '2026-12-30T11:30:00Z', endIso: '2026-12-30T13:00:00Z', quantity: 1 }
    );
    const adjacent = checkHalfOpenAvailability(
      1,
      [{ id: 'b1', startIso: '2026-12-30T10:00:00Z', endIso: '2026-12-30T12:00:00Z', quantity: 1 }],
      { id: 'b3', startIso: '2026-12-30T12:00:00Z', endIso: '2026-12-30T14:00:00Z', quantity: 1 }
    );
    setConflictOutput(
      `Overlap [10-12) vs [11:30-13): conflict=${res.conflict} peak=${res.peakUsed} | Adjacent [10-12) vs [12-14): conflict=${adjacent.conflict} peak=${adjacent.peakUsed}`
    );
  };

  const runWebhookDemo = () => {
    const seen = new Set<string>();
    const nowSec = Math.floor(Date.now() / 1000);
    const first = verifyWebhookEnvelope({
      signature: 'sig_demo_ok',
      expectedSignature: 'sig_demo_ok',
      timestampEpochSec: nowSec,
      nonceKey: 'nonce-1',
      seenNonces: seen,
      nowEpochSec: nowSec,
    });
    const replay = verifyWebhookEnvelope({
      signature: 'sig_demo_ok',
      expectedSignature: 'sig_demo_ok',
      timestampEpochSec: nowSec,
      nonceKey: 'nonce-1',
      seenNonces: seen,
      nowEpochSec: nowSec,
    });
    let ev: OutboxEventV8 = {
      eventId: 'evt-1',
      eventType: 'booking.confirmed',
      tenantId: 'syn-t1',
      correlationId: 'corr-1',
      idempotencyKey: 'idem-1',
      payload: {},
      status: 'PENDING',
      attemptCount: 5,
      maxAttempts: 6,
    };
    ev = advanceOutboxRetry(ev, 'TRANSIENT_FAILURE');
    setWebhookOutput(`First=${first.code} | Replay=${replay.code} | OutboxAfter6=${ev.status}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={lp('/admin')} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0066FF] mb-2">
            <ArrowLeft className="h-3.5 w-3.5" /> Admin
          </Link>
          <h1 className="text-2xl font-bold text-[#10233F]">{str.testingTitle}</h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1">{str.testingSubtitle}</p>
        </div>
        <span className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-800">
          {str.scenariosExecutedNotice}
        </span>
      </div>

      {/* Seed Profiles */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {MASTER_DATA_SEED_PROFILES.map((p) => (
          <div key={p.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#10233F] flex items-center gap-1.5">
                <Database className="h-4 w-4 text-[#0066FF]" />
                {p.id}
              </span>
              <span className="text-[11px] font-mono text-[#64748B]">{p.checksum}</span>
            </div>
            <p className="text-xs text-[#64748B]">{p.purpose}</p>
            <div className="text-xs text-[#334155] tabular-nums space-y-0.5 pt-1">
              <div>Businesses: {p.counts.businesses.toLocaleString()}</div>
              <div>Products / Services: {(p.counts.products + p.counts.services).toLocaleString()}</div>
              <div>Orders: {p.counts.orders.toLocaleString()}</div>
              <div>Est. JSON: ~{p.estimatedJsonMb} MB</div>
            </div>
          </div>
        ))}
      </section>

      {/* Interactive Simulators */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#10233F] flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#0066FF]" /> Half-Open Conflict Simulator
            </h2>
            <button
              type="button"
              onClick={runConflictDemo}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] px-3 h-8 text-xs font-semibold text-white"
            >
              <PlayCircle className="h-3.5 w-3.5" /> Run
            </button>
          </div>
          <p className="text-xs text-[#64748B] font-mono min-h-[36px]">
            {conflictOutput ?? 'Click Run to test [10:00,12:00) vs overlapping & adjacent slices.'}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#10233F] flex items-center gap-2">
              <Webhook className="h-4 w-4 text-[#0066FF]" /> Webhook v1.2.0 & Outbox DLQ
            </h2>
            <button
              type="button"
              onClick={runWebhookDemo}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#10233F] px-3 h-8 text-xs font-semibold text-white"
            >
              <PlayCircle className="h-3.5 w-3.5" /> Run
            </button>
          </div>
          <p className="text-xs text-[#64748B] font-mono min-h-[36px]">
            {webhookOutput ?? 'Click Run to verify signature match, nonce replay guard & DEAD_LETTER.'}
          </p>
        </div>
      </section>

      {/* 520 Scenario Registry */}
      <section className="bg-white rounded-3xl border border-[#E2E8F0] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[#10233F]">
            {str.scenariosAuthoredLabel}: {filteredScenarios.length} / {TEST_SCENARIOS_V8.length}
          </h2>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={scenarioQuery}
                onChange={(e) => setScenarioQuery(e.target.value)}
                placeholder="SCN-001 / PayOS / ROAR"
                className="h-9 pl-9 pr-3 rounded-xl border border-[#CBD5E1] text-xs"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              aria-label="Filter scenario category"
              className="h-9 rounded-xl border border-[#CBD5E1] px-2.5 text-xs font-semibold bg-white"
            >
              <option value="all">ALL</option>
              <option value="storefront_map">storefront_map</option>
              <option value="booking_concurrency">booking_concurrency</option>
              <option value="business_ops">business_ops</option>
              <option value="payment_integrity">payment_integrity</option>
              <option value="auth_rbac">auth_rbac</option>
              <option value="cancellation_refund">cancellation_refund</option>
              <option value="localization">localization</option>
              <option value="data_isolation">data_isolation</option>
              <option value="ecosystem_webhook">ecosystem_webhook</option>
              <option value="commercial_gate">commercial_gate</option>
            </select>
          </div>
        </div>

        <div className="max-h-[420px] overflow-y-auto divide-y divide-[#F1F5F9]">
          {filteredScenarios.slice(0, 120).map((s) => (
            <div key={s.id} className="py-3 flex flex-wrap items-start justify-between gap-2 text-xs">
              <div className="space-y-0.5 max-w-3xl">
                <div className="font-bold text-[#10233F]">
                  <span className="text-[#0066FF] font-mono mr-2">{s.id}</span>
                  {s.title}
                </div>
                <div className="text-[#64748B]">Expected: {s.expectedResult}</div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="rounded bg-[#F1F5F9] px-2 py-0.5 font-mono text-[11px] text-[#334155]">{s.industryCode}</span>
                <span className="rounded bg-amber-50 px-2 py-0.5 font-semibold text-[11px] text-amber-800">{s.executionStatus}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
