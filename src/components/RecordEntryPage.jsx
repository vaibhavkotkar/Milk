import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Droplets,
  Percent,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Clock,
  Sparkles,
  Sun,
  Moon,
} from 'lucide-react';

function getTodayString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayString() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatReadableDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return {
    short: dt.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    weekday: dt.toLocaleDateString('en-IN', { weekday: 'long' }),
  };
}

export default function RecordEntryPage({
  records,
  isConnected,
  onAddRecord,
  onGoToAnalytics,
  onOpenSetup,
}) {
  const today = useMemo(() => getTodayString(), []);
  const yesterday = useMemo(() => getYesterdayString(), []);

  const [date, setDate] = useState(today);
  const [shift, setShift] = useState(() => (new Date().getHours() < 14 ? 'Morning' : 'Evening'));
  const [litre, setLitre] = useState('');
  const [fat, setFat] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const recentRecords = useMemo(() => {
    return [...records]
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      })
      .slice(0, 6);
  }, [records]);

  const monthSummary = useMemo(() => {
    const currentMonth = today.slice(0, 7);
    const monthRows = records.filter((r) => r.date.startsWith(currentMonth));
    const totalLitres = monthRows.reduce((sum, r) => sum + Number(r.litre || 0), 0);
    const fatRows = monthRows.filter((r) => r.fat !== null && r.fat !== undefined && Number(r.fat) > 0);
    const fatLitres = fatRows.reduce((sum, r) => sum + Number(r.litre || 0), 0);
    const weightedFatSum = fatRows.reduce(
      (sum, r) => sum + Number(r.litre || 0) * Number(r.fat || 0),
      0
    );
    const avgFat = fatLitres > 0 ? weightedFatSum / fatLitres : null;

    const todayRows = records.filter((r) => r.date === today);
    const todayLitres = todayRows.reduce((sum, r) => sum + Number(r.litre || 0), 0);

    return {
      monthCount: monthRows.length,
      monthLitres: totalLitres,
      monthAvgFat: avgFat,
      todayLitres,
    };
  }, [records, today]);

  async function handleSubmit(e) {
    e.preventDefault();
    setFeedback(null);

    const parsedLitre = parseFloat(litre);
    const trimmedFat = String(fat || '').trim();
    const hasFat = trimmedFat !== '';
    const parsedFat = hasFat ? parseFloat(trimmedFat) : null;

    if (!date) {
      setFeedback({ type: 'error', text: 'Please select a delivery date from the calendar.' });
      return;
    }
    if (isNaN(parsedLitre) || parsedLitre <= 0) {
      setFeedback({ type: 'error', text: 'Please enter a valid milk quantity in litres (greater than 0).' });
      return;
    }
    if (hasFat && (isNaN(parsedFat) || parsedFat <= 0 || parsedFat > 20)) {
      setFeedback({ type: 'error', text: 'Please enter a valid Fat % decimal (between 0.1 and 20.0), or leave Fat blank.' });
      return;
    }

    const finalFat = hasFat ? Number(parsedFat.toFixed(2)) : null;

    setSubmitting(true);
    try {
      await onAddRecord({
        date,
        shift,
        litre: Number(parsedLitre.toFixed(2)),
        fat: finalFat,
      });
      setLitre('');
      setFat('');
      const fatLabel = finalFat !== null ? ` (${finalFat.toFixed(2)}% fat)` : '';
      setFeedback({
        type: 'success',
        text: isConnected
          ? `Saved ${parsedLitre.toFixed(2)} L${fatLabel} for ${date} (${shift}) to Google Sheet.`
          : `Saved ${parsedLitre.toFixed(2)} L${fatLabel} for ${date} (${shift}) locally.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'Could not save milk record. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Daily Milk Delivery Entry</h2>
          <p className="page-desc">
            Log daily litres delivered to the dairy along with fat percentage.
          </p>
        </div>

        <button type="button" className="btn btn-secondary desktop-only-cta" onClick={onGoToAnalytics}>
          <span>View Monthly Chart &amp; Table</span>
          <ArrowRight size={16} />
        </button>
      </div>

      {!isConnected && (
        <div className="alert alert-info" style={{ marginBottom: '1.25rem', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <Sparkles size={17} />
            <span>
              Currently saving in <strong>Local Browser Mode</strong>. Connect your Google Sheet anytime to store records directly in G-Sheet.
            </span>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={onOpenSetup}>
            Connect Google Sheet
          </button>
        </div>
      )}

      <div className="entry-layout">
        {/* Left: Entry Form */}
        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Add Daily Record</h3>
              <p className="card-subtitle">
                Fields: Date (Calendar), Delivery Shift, Litre (Decimal), Fat % (Optional)
              </p>
            </div>
          </div>

          <form className="form-stack" onSubmit={handleSubmit}>
            {/* Date Picker */}
            <div className="field-group">
              <div className="field-label-row">
                <label className="field-label" htmlFor="milk-date">
                  <Calendar size={16} color="var(--primary)" />
                  <span>Delivery Date</span>
                </label>
                <div className="quick-chips">
                  <button
                    type="button"
                    className={`chip-btn ${date === today ? 'active' : ''}`}
                    onClick={() => setDate(today)}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${date === yesterday ? 'active' : ''}`}
                    onClick={() => setDate(yesterday)}
                  >
                    Yesterday
                  </button>
                </div>
              </div>
              <input
                id="milk-date"
                type="date"
                className="input-control"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            {/* Morning & Evening Tab Section under Date */}
            <div className="field-group">
              <div className="field-label-row">
                <span className="field-label">
                  {shift === 'Morning' ? (
                    <Sun size={16} color="#d97706" />
                  ) : (
                    <Moon size={16} color="#4338ca" />
                  )}
                  <span>Delivery Shift</span>
                </span>
                <span className="field-hint">Morning / Evening</span>
              </div>
              <div className="shift-tabs" role="tablist" aria-label="Delivery Shift">
                <button
                  type="button"
                  role="tab"
                  aria-selected={shift === 'Morning'}
                  className={`shift-tab morning ${shift === 'Morning' ? 'active' : ''}`}
                  onClick={() => setShift('Morning')}
                >
                  <Sun size={16} />
                  <span>Morning</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={shift === 'Evening'}
                  className={`shift-tab evening ${shift === 'Evening' ? 'active' : ''}`}
                  onClick={() => setShift('Evening')}
                >
                  <Moon size={16} />
                  <span>Evening</span>
                </button>
              </div>
            </div>

            {/* Litre & Fat Decimals */}
            <div className="two-col-inputs">
              <div className="field-group">
                <div className="field-label-row">
                  <label className="field-label" htmlFor="milk-litre">
                    <Droplets size={16} color="var(--primary)" />
                    <span>Milk Quantity (Litre)</span>
                  </label>
                  <span className="field-hint">Decimal</span>
                </div>
                <div className="input-wrapper">
                  <input
                    id="milk-litre"
                    type="number"
                    step="0.01"
                    min="0.01"
                    inputMode="decimal"
                    placeholder="e.g. 16.50"
                    className="input-control input-with-unit tabular-nums"
                    value={litre}
                    onChange={(e) => setLitre(e.target.value)}
                    required
                  />
                  <span className="input-unit">L</span>
                </div>
              </div>

              <div className="field-group">
                <div className="field-label-row">
                  <label className="field-label" htmlFor="milk-fat">
                    <Percent size={16} color="var(--emerald)" />
                    <span>Fat</span>
                  </label>
                  <span className="field-hint">Optional &bull; Decimal</span>
                </div>
                <div className="input-wrapper">
                  <input
                    id="milk-fat"
                    type="number"
                    step="0.01"
                    min="0.1"
                    max="20"
                    inputMode="decimal"
                    placeholder="Optional (e.g. 4.6)"
                    className="input-control input-with-unit tabular-nums"
                    value={fat}
                    onChange={(e) => setFat(e.target.value)}
                  />
                  <span className="input-unit">%</span>
                </div>
              </div>
            </div>

            {feedback && (
              <div className={`alert ${feedback.type === 'success' ? 'alert-success' : 'alert-error'}`}>
                {feedback.type === 'success' ? (
                  <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
                ) : (
                  <AlertCircle size={18} style={{ flexShrink: 0 }} />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting
                ? 'Saving Record...'
                : isConnected
                ? 'Save to Google Sheet'
                : 'Save Daily Record'}
            </button>
          </form>
        </section>

        {/* Right: Quick Stats & Recent Entries */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="two-col-inputs">
            <div className="kpi-card">
              <span className="kpi-label">Today&apos;s Milk</span>
              <span className="kpi-value tabular-nums">
                {monthSummary.todayLitres.toFixed(2)} L
              </span>
              <span className="kpi-sub">{formatReadableDate(today).short}</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">This Month Total</span>
              <span className="kpi-value tabular-nums">
                {monthSummary.monthLitres.toFixed(2)} L
              </span>
              <span className="kpi-sub">
                {monthSummary.monthCount} entries
                {monthSummary.monthAvgFat !== null
                  ? ` \u2022 Avg Fat ${monthSummary.monthAvgFat.toFixed(2)}%`
                  : ''}
              </span>
            </div>
          </div>

          <section className="card">
            <div className="card-header">
              <div>
                <h3 className="card-title">
                  <Clock size={17} color="var(--primary)" />
                  <span>Recent Deliveries</span>
                </h3>
                <p className="card-subtitle">Latest records logged to your dairy log</p>
              </div>
            </div>

            {recentRecords.length === 0 ? (
              <div className="empty-state" style={{ padding: '1.5rem 1rem' }}>
                No milk records yet. Add your first delivery on the left!
              </div>
            ) : (
              <div className="recent-list">
                {recentRecords.map((item) => {
                  const formatted = formatReadableDate(item.date);
                  return (
                    <div key={item.id} className="recent-item">
                      <div>
                        <div className="recent-date">{formatted.short}</div>
                        <div className="recent-day">{formatted.weekday}</div>
                      </div>
                      <div className="recent-metrics">
                        {item.shift && (
                          <span
                            className={`badge ${
                              item.shift === 'Evening' ? 'badge-indigo' : 'badge-amber'
                            }`}
                          >
                            {item.shift}
                          </span>
                        )}
                        <span className="badge badge-blue tabular-nums">
                          {Number(item.litre).toFixed(2)} L
                        </span>
                        {item.fat !== null && item.fat !== undefined && (
                          <span className="badge badge-emerald tabular-nums">
                            {Number(item.fat).toFixed(2)}% Fat
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

