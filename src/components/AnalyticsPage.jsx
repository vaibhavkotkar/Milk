import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  BarChart3,
  Calendar,
  CalendarRange,
  Download,
  Pencil,
  Trash2,
  ArrowUpDown,
  Droplets,
  Percent,
  FileSpreadsheet,
  PlusCircle,
  Sun,
  Moon,
  X,
  AlertCircle,
} from 'lucide-react';

function toISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatMonthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

function formatTableDate(dateStr) {
  if (!dateStr) return { date: '-', weekday: '-' };
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return {
    date: dt.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    weekday: dt.toLocaleDateString('en-IN', { weekday: 'short' }),
  };
}

function CustomBarTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  return (
    <div
      style={{
        background: '#0f172a',
        color: '#f8fafc',
        padding: '0.75rem 0.95rem',
        borderRadius: '10px',
        boxShadow: '0 10px 25px rgba(15, 23, 42, 0.25)',
        fontSize: '0.84rem',
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: '0.35rem', fontSize: '0.9rem' }}>
        {item.label}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1.2rem' }}>
        <span style={{ color: '#94a3b8' }}>Total Milk:</span>
        <strong className="tabular-nums">{item.totalLitres.toFixed(2)} L</strong>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1.2rem', marginTop: '0.2rem' }}>
        <span style={{ color: '#fcd34d' }}>Morning:</span>
        <strong className="tabular-nums">{item.morningLitres.toFixed(2)} L</strong>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1.2rem', marginTop: '0.2rem' }}>
        <span style={{ color: '#a5b4fc' }}>Evening:</span>
        <strong className="tabular-nums">{item.eveningLitres.toFixed(2)} L</strong>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1.2rem', marginTop: '0.2rem' }}>
        <span style={{ color: '#94a3b8' }}>Avg Fat:</span>
        <strong className="tabular-nums">
          {item.avgFat !== null ? `${item.avgFat.toFixed(2)}%` : '—'}
        </strong>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1.2rem', marginTop: '0.2rem' }}>
        <span style={{ color: '#94a3b8' }}>Deliveries:</span>
        <strong className="tabular-nums">{item.count}</strong>
      </div>
    </div>
  );
}

export default function AnalyticsPage({
  records,
  onUpdateRecord,
  onDeleteRecord,
  onGoToEntry,
}) {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [activePreset, setActivePreset] = useState('all');
  const [shiftFilter, setShiftFilter] = useState('all');
  const [sortField, setSortField] = useState('date');
  const [sortDir, setSortDir] = useState('desc');
  const [deletingId, setDeletingId] = useState(null);
  const [editingRow, setEditingRow] = useState(null);
  const [editDate, setEditDate] = useState('');
  const [editShift, setEditShift] = useState('Morning');
  const [editLitre, setEditLitre] = useState('');
  const [editFat, setEditFat] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');

  function applyPreset(preset) {
    const now = new Date();
    setActivePreset(preset);

    if (preset === 'all') {
      setFromDate('');
      setToDate('');
      return;
    }

    if (preset === 'thisMonth') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      setFromDate(toISODate(start));
      setToDate(toISODate(end));
      return;
    }

    if (preset === 'lastMonth') {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      setFromDate(toISODate(start));
      setToDate(toISODate(end));
      return;
    }

    if (preset === 'last3Months') {
      const start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
      setFromDate(toISODate(start));
      setToDate(toISODate(now));
      return;
    }

    if (preset === 'thisYear') {
      const start = new Date(now.getFullYear(), 0, 1);
      const end = new Date(now.getFullYear(), 11, 31);
      setFromDate(toISODate(start));
      setToDate(toISODate(end));
    }
  }

  function handleDateChange(type, value) {
    const nextFrom = type === 'from' ? value : fromDate;
    const nextTo = type === 'to' ? value : toDate;
    setFromDate(nextFrom);
    setToDate(nextTo);
    setActivePreset(!nextFrom && !nextTo ? 'all' : 'custom');
  }

  function clearDateField(type) {
    handleDateChange(type, '');
  }

  function clearBothDates() {
    setFromDate('');
    setToDate('');
    setActivePreset('all');
  }

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (fromDate && r.date < fromDate) return false;
      if (toDate && r.date > toDate) return false;
      if (shiftFilter !== 'all' && r.shift !== shiftFilter) return false;
      return true;
    });
  }, [records, fromDate, toDate, shiftFilter]);

  const sortedRecords = useMemo(() => {
    const list = [...filteredRecords];
    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'date') {
        cmp = a.date.localeCompare(b.date);
      } else if (sortField === 'shift') {
        cmp = (a.shift || '').localeCompare(b.shift || '');
      } else if (sortField === 'litre') {
        cmp = Number(a.litre) - Number(b.litre);
      } else if (sortField === 'fat') {
        cmp = Number(a.fat ?? -1) - Number(b.fat ?? -1);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [filteredRecords, sortField, sortDir]);

  const totals = useMemo(() => {
    const count = filteredRecords.length;
    const totalLitres = filteredRecords.reduce((s, r) => s + Number(r.litre || 0), 0);
    const morningLitres = filteredRecords
      .filter((r) => r.shift === 'Morning')
      .reduce((s, r) => s + Number(r.litre || 0), 0);
    const eveningLitres = filteredRecords
      .filter((r) => r.shift === 'Evening')
      .reduce((s, r) => s + Number(r.litre || 0), 0);
    const fatRows = filteredRecords.filter(
      (r) => r.fat !== null && r.fat !== undefined && Number(r.fat) > 0
    );
    const fatLitres = fatRows.reduce((s, r) => s + Number(r.litre || 0), 0);
    const weightedFat = fatRows.reduce(
      (s, r) => s + Number(r.litre || 0) * Number(r.fat || 0),
      0
    );
    const avgFat = fatLitres > 0 ? weightedFat / fatLitres : null;
    const uniqueDays = new Set(filteredRecords.map((r) => r.date).filter(Boolean)).size;
    const avgLitrePerDay = uniqueDays > 0 ? totalLitres / uniqueDays : 0;

    return {
      count,
      totalLitres,
      morningLitres,
      eveningLitres,
      avgFat,
      uniqueDays,
      avgLitrePerDay,
    };
  }, [filteredRecords]);

  const monthlyChartData = useMemo(() => {
    const map = new Map();
    filteredRecords.forEach((r) => {
      if (!r.date || r.date.length < 7) return;
      const ym = r.date.slice(0, 7);
      if (!map.has(ym)) {
        map.set(ym, {
          ym,
          label: formatMonthLabel(ym),
          totalLitres: 0,
          morningLitres: 0,
          eveningLitres: 0,
          otherLitres: 0,
          weightedFatSum: 0,
          fatLitreSum: 0,
          count: 0,
        });
      }
      const bucket = map.get(ym);
      const l = Number(r.litre || 0);
      const hasFat = r.fat !== null && r.fat !== undefined && Number(r.fat) > 0;
      const f = hasFat ? Number(r.fat) : 0;
      bucket.totalLitres += l;
      if (r.shift === 'Morning') bucket.morningLitres += l;
      else if (r.shift === 'Evening') bucket.eveningLitres += l;
      else bucket.otherLitres += l;
      if (hasFat) {
        bucket.weightedFatSum += l * f;
        bucket.fatLitreSum += l;
      }
      bucket.count += 1;
    });

    return Array.from(map.values())
      .sort((a, b) => a.ym.localeCompare(b.ym))
      .map((item) => ({
        ym: item.ym,
        label: item.label,
        totalLitres: Number(item.totalLitres.toFixed(2)),
        morningLitres: Number(item.morningLitres.toFixed(2)),
        eveningLitres: Number(item.eveningLitres.toFixed(2)),
        otherLitres: Number(item.otherLitres.toFixed(2)),
        avgFat:
          item.fatLitreSum > 0
            ? Number((item.weightedFatSum / item.fatLitreSum).toFixed(2))
            : null,
        count: item.count,
      }));
  }, [filteredRecords]);

  const hasUnspecifiedShift = useMemo(
    () => monthlyChartData.some((m) => m.otherLitres > 0),
    [monthlyChartData]
  );

  function toggleSort(field) {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  }

  function renderShiftCell(row) {
    if (row.shift === 'Morning') {
      return (
        <span className="badge badge-amber" style={{ gap: '0.3rem' }}>
          <Sun size={12} />
          <span>Morning</span>
        </span>
      );
    }
    if (row.shift === 'Evening') {
      return (
        <span className="badge badge-indigo" style={{ gap: '0.3rem' }}>
          <Moon size={12} />
          <span>Evening</span>
        </span>
      );
    }
    return <span style={{ color: 'var(--text-light)' }}>—</span>;
  }

  function openEditModal(row) {
    setEditingRow(row);
    setEditDate(row.date || '');
    setEditShift(row.shift === 'Evening' ? 'Evening' : 'Morning');
    setEditLitre(row.litre !== undefined && row.litre !== null ? String(row.litre) : '');
    setEditFat(row.fat !== null && row.fat !== undefined ? String(row.fat) : '');
    setEditError('');
  }

  function closeEditModal() {
    if (editSaving) return;
    setEditingRow(null);
    setEditError('');
  }

  async function handleEditSubmit(e) {
    e.preventDefault();
    if (!editingRow) return;
    setEditError('');

    const parsedLitre = parseFloat(editLitre);
    const trimmedFat = String(editFat || '').trim();
    const hasFat = trimmedFat !== '';
    const parsedFat = hasFat ? parseFloat(trimmedFat) : null;

    if (!editDate) {
      setEditError('Please select a delivery date.');
      return;
    }
    if (isNaN(parsedLitre) || parsedLitre <= 0) {
      setEditError('Please enter a valid milk quantity in litres (greater than 0).');
      return;
    }
    if (hasFat && (isNaN(parsedFat) || parsedFat <= 0 || parsedFat > 20)) {
      setEditError('Please enter a valid Fat % decimal (0.1 - 20.0), or leave blank.');
      return;
    }

    setEditSaving(true);
    try {
      await onUpdateRecord(editingRow.id, {
        date: editDate,
        shift: editShift,
        litre: Number(parsedLitre.toFixed(2)),
        fat: hasFat ? Number(parsedFat.toFixed(2)) : null,
      });
      setEditingRow(null);
    } catch (err) {
      setEditError(err.message || 'Could not update record.');
    } finally {
      setEditSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this milk delivery record?')) return;
    setDeletingId(id);
    try {
      await onDeleteRecord(id);
    } finally {
      setDeletingId(null);
    }
  }

  function handleExportCsv() {
    const headers = ['Date', 'Delivery Shift', 'Litre', 'Fat (%)'];
    const rows = sortedRecords.map((r) => [
      r.date,
      r.shift || '-',
      Number(r.litre).toFixed(2),
      r.fat !== null && r.fat !== undefined ? Number(r.fat).toFixed(2) : '',
    ]);
    rows.push([
      'TOTAL',
      '',
      totals.totalLitres.toFixed(2),
      totals.avgFat !== null ? totals.avgFat.toFixed(2) : '',
    ]);

    const csvContent = [headers, ...rows].map((row) => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `milk-records-${fromDate || 'all'}-to-${toDate || 'latest'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">Monthly Visuals &amp; Milk Records</h2>
          <p className="page-desc">
            Filter by date range, view monthly delivery totals, and inspect full records with totals.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleExportCsv}
            disabled={sortedRecords.length === 0}
          >
            <Download size={16} />
            <span>Export CSV</span>
          </button>
          <button type="button" className="btn btn-primary desktop-only-cta" onClick={onGoToEntry}>
            <PlusCircle size={16} />
            <span>Add New Record</span>
          </button>
        </div>
      </div>

      {/* Date Filter Bar */}
      <section className="filter-bar" aria-label="Date Filter">
        <div className="filter-dates">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', paddingBottom: '0.5rem', color: 'var(--primary)', fontWeight: 700, fontSize: '0.88rem' }}>
            <CalendarRange size={18} />
            <span>Date Filter:</span>
          </div>
          <div className="filter-field">
            <div className="filter-label-row">
              <label htmlFor="filter-from">From Date</label>
              {fromDate && (
                <button
                  type="button"
                  className="date-clear-btn"
                  onClick={() => clearDateField('from')}
                  title="Clear From Date"
                >
                  <X size={12} />
                  <span>Clear</span>
                </button>
              )}
            </div>
            <input
              id="filter-from"
              type="date"
              className="input-control"
              value={fromDate}
              onChange={(e) => handleDateChange('from', e.target.value)}
            />
          </div>
          <div className="filter-field">
            <div className="filter-label-row">
              <label htmlFor="filter-to">To Date</label>
              {toDate && (
                <button
                  type="button"
                  className="date-clear-btn"
                  onClick={() => clearDateField('to')}
                  title="Clear To Date"
                >
                  <X size={12} />
                  <span>Clear</span>
                </button>
              )}
            </div>
            <input
              id="filter-to"
              type="date"
              className="input-control"
              value={toDate}
              onChange={(e) => handleDateChange('to', e.target.value)}
            />
          </div>
          {(fromDate || toDate) && (
            <button
              type="button"
              className="btn btn-secondary btn-sm clear-dates-btn"
              onClick={clearBothDates}
              title="Clear both From and To dates"
            >
              <X size={14} />
              <span>Clear Dates</span>
            </button>
          )}
        </div>

        <div className="filter-chips-col">
          <div className="quick-chips">
            {[
              { id: 'all', label: 'All Time' },
              { id: 'thisMonth', label: 'This Month' },
              { id: 'lastMonth', label: 'Last Month' },
              { id: 'last3Months', label: 'Last 3 Months' },
              { id: 'thisYear', label: 'This Year' },
            ].map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`chip-btn ${activePreset === preset.id ? 'active' : ''}`}
                onClick={() => applyPreset(preset.id)}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="quick-chips">
            {[
              { id: 'all', label: 'All Shifts' },
              { id: 'Morning', label: 'Morning' },
              { id: 'Evening', label: 'Evening' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                className={`chip-btn ${shiftFilter === s.id ? 'active' : ''}`}
                onClick={() => setShiftFilter(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">
            <span>Total Milk Delivered</span>
            <Droplets size={15} color="var(--primary)" />
          </span>
          <span className="kpi-value tabular-nums">
            {totals.totalLitres.toFixed(2)} L
          </span>
          <span className="kpi-sub tabular-nums">
            Morning {totals.morningLitres.toFixed(2)} L &bull; Evening {totals.eveningLitres.toFixed(2)} L
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">
            <span>Total Entries</span>
            <FileSpreadsheet size={15} color="var(--amber)" />
          </span>
          <span className="kpi-value tabular-nums">{totals.count}</span>
          <span className="kpi-sub">
            {monthlyChartData.length} {monthlyChartData.length === 1 ? 'month' : 'months'} covered
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">
            <span>Avg. ltr per day</span>
            <BarChart3 size={15} color="var(--primary)" />
          </span>
          <span className="kpi-value tabular-nums">
            {totals.avgLitrePerDay.toFixed(2)} L
          </span>
          <span className="kpi-sub tabular-nums">
            Across {totals.uniqueDays} {totals.uniqueDays === 1 ? 'day' : 'days'}
          </span>
        </div>
      </div>

      {/* Monthly Bar Chart */}
      <section className="card" style={{ marginBottom: '1.35rem' }}>
        <div className="card-header">
          <div>
            <h3 className="card-title">
              <BarChart3 size={18} color="var(--primary)" />
              <span>Monthly Milk Delivered (Litres)</span>
            </h3>
            <p className="card-subtitle">
              Monthly litres split by Morning &amp; Evening Delivery Shift across the filtered range
            </p>
          </div>
        </div>

        {monthlyChartData.length === 0 ? (
          <div className="empty-state">
            No records match the selected date range to plot on the monthly chart.
          </div>
        ) : (
          <div className="chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyChartData}
                margin={{ top: 12, right: 20, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid)" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--chart-tick)', fontSize: 12, fontWeight: 600 }}
                  axisLine={{ stroke: 'var(--border)' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  unit=" L"
                />
                <Tooltip content={<CustomBarTooltip />} cursor={{ fill: 'var(--chart-cursor)' }} />
                <Legend wrapperStyle={{ fontSize: '0.82rem', paddingTop: '6px' }} />
                {shiftFilter !== 'Evening' && (
                  <Bar
                    dataKey="morningLitres"
                    name="Morning"
                    stackId="milk"
                    fill="#f59e0b"
                    radius={shiftFilter === 'Morning' ? [8, 8, 0, 0] : [0, 0, 0, 0]}
                    maxBarSize={64}
                  />
                )}
                {shiftFilter !== 'Morning' && (
                  <Bar
                    dataKey="eveningLitres"
                    name="Evening"
                    stackId="milk"
                    fill="#6366f1"
                    radius={hasUnspecifiedShift ? [0, 0, 0, 0] : [8, 8, 0, 0]}
                    maxBarSize={64}
                  />
                )}
                {hasUnspecifiedShift && (
                  <Bar
                    dataKey="otherLitres"
                    name="Other"
                    stackId="milk"
                    fill="#38bdf8"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={64}
                  />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Table View with TOTAL Footer */}
      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Daily Milk Delivery Table</h3>
            <p className="card-subtitle">
              Showing {sortedRecords.length} {sortedRecords.length === 1 ? 'record' : 'records'}
              {fromDate || toDate
                ? ` (${fromDate || 'Start'} to ${toDate || 'Latest'})`
                : ' (All dates)'}
            </p>
          </div>
        </div>

        <div className="table-wrap desktop-table-view">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: '56px' }}>#</th>
                <th>
                  <button
                    type="button"
                    className="th-sort-btn"
                    onClick={() => toggleSort('date')}
                  >
                    <span>Date</span>
                    <ArrowUpDown size={13} />
                  </button>
                </th>
                <th>Day</th>
                <th>
                  <button
                    type="button"
                    className="th-sort-btn"
                    onClick={() => toggleSort('shift')}
                  >
                    <span>Delivery Shift</span>
                    <ArrowUpDown size={13} />
                  </button>
                </th>
                <th className="text-right">
                  <button
                    type="button"
                    className="th-sort-btn"
                    onClick={() => toggleSort('litre')}
                  >
                    <span>Litre (L)</span>
                    <ArrowUpDown size={13} />
                  </button>
                </th>
                <th className="text-right">
                  <button
                    type="button"
                    className="th-sort-btn"
                    onClick={() => toggleSort('fat')}
                  >
                    <span>Fat (%)</span>
                    <ArrowUpDown size={13} />
                  </button>
                </th>
                <th className="text-right" style={{ width: '96px' }}>Action</th>
              </tr>
            </thead>

            <tbody>
              {sortedRecords.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      No milk delivery records found for the selected filter.
                    </div>
                  </td>
                </tr>
              ) : (
                sortedRecords.map((row, idx) => {
                  const formatted = formatTableDate(row.date);
                  return (
                    <tr key={row.id}>
                      <td className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {idx + 1}
                      </td>
                      <td style={{ fontWeight: 600 }}>{formatted.date}</td>
                      <td style={{ color: 'var(--text-muted)' }}>{formatted.weekday}</td>
                      <td>{renderShiftCell(row)}</td>
                      <td className="text-right tabular-nums" style={{ fontWeight: 700 }}>
                        {Number(row.litre).toFixed(2)} L
                      </td>
                      <td className="text-right tabular-nums">
                        {row.fat !== null && row.fat !== undefined ? (
                          <span className="badge badge-emerald">
                            {Number(row.fat).toFixed(2)}%
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-light)' }}>—</span>
                        )}
                      </td>
                      <td className="text-right">
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn-edit-ghost"
                            title="Edit record"
                            onClick={() => openEditModal(row)}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn-danger-ghost"
                            title="Delete record"
                            disabled={deletingId === row.id}
                            onClick={() => handleDelete(row.id)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {/* TOTAL ROW BELOW TABLE */}
            <tfoot>
              <tr>
                <td colSpan={4}>
                  TOTAL ({totals.count} {totals.count === 1 ? 'record' : 'records'})
                </td>
                <td className="text-right tabular-nums">
                  {totals.totalLitres.toFixed(2)} L
                </td>
                <td className="text-right tabular-nums">
                  {totals.avgFat !== null ? `Avg ${totals.avgFat.toFixed(2)}%` : 'Avg —'}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Mobile Card View + TOTAL Summary */}
        <div className="mobile-records-view">
          <div className="mobile-sort-bar">
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              Sort:
            </span>
            <div className="quick-chips">
              {[
                { id: 'date', label: 'Date' },
                { id: 'shift', label: 'Delivery Shift' },
                { id: 'litre', label: 'Litre' },
                { id: 'fat', label: 'Fat %' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`chip-btn ${sortField === s.id ? 'active' : ''}`}
                  onClick={() => toggleSort(s.id)}
                >
                  {s.label} {sortField === s.id ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                </button>
              ))}
            </div>
          </div>

          {sortedRecords.length === 0 ? (
            <div className="empty-state">
              No milk delivery records found for the selected filter.
            </div>
          ) : (
            <div className="mobile-record-list">
              {sortedRecords.map((row) => {
                const formatted = formatTableDate(row.date);
                return (
                  <div key={row.id} className="mobile-record-card">
                    <div className="mobile-record-top">
                      <div>
                        <div className="recent-date">{formatted.date}</div>
                        <div className="recent-day">{formatted.weekday}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {renderShiftCell(row)}
                        <button
                          type="button"
                          className="btn-edit-ghost"
                          title="Edit record"
                          onClick={() => openEditModal(row)}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          className="btn-danger-ghost"
                          title="Delete record"
                          disabled={deletingId === row.id}
                          onClick={() => handleDelete(row.id)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>

                    <div className="mobile-record-metrics">
                      <span className="badge badge-blue tabular-nums" style={{ fontSize: '0.86rem', padding: '0.3rem 0.65rem' }}>
                        {Number(row.litre).toFixed(2)} L
                      </span>
                      {row.fat !== null && row.fat !== undefined && (
                        <span className="badge badge-emerald tabular-nums" style={{ fontSize: '0.86rem', padding: '0.3rem 0.65rem' }}>
                          {Number(row.fat).toFixed(2)}% Fat
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TOTAL Summary directly below Mobile List */}
          <div className="mobile-total-card">
            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, opacity: 0.85, textTransform: 'uppercase' }}>
                TOTAL ({totals.count} {totals.count === 1 ? 'record' : 'records'})
              </div>
              <div className="tabular-nums" style={{ fontSize: '1.2rem', fontWeight: 800, marginTop: '0.15rem' }}>
                {totals.totalLitres.toFixed(2)} L
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 600, opacity: 0.85 }}>
                Weighted Avg Fat
              </div>
              <div className="tabular-nums" style={{ fontSize: '1.1rem', fontWeight: 800, marginTop: '0.15rem' }}>
                {totals.avgFat !== null ? `${totals.avgFat.toFixed(2)}%` : '—'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Edit Record Modal */}
      {editingRow && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Edit Milk Record">
          <div className="modal-panel" style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3 className="modal-title">Edit Milk Delivery Record</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={closeEditModal}>
                <X size={16} />
              </button>
            </div>

            <form className="form-stack" onSubmit={handleEditSubmit}>
              <div className="field-group">
                <label className="field-label" htmlFor="edit-date">
                  <Calendar size={16} color="var(--primary)" />
                  <span>Delivery Date</span>
                </label>
                <input
                  id="edit-date"
                  type="date"
                  className="input-control"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  required
                />
              </div>

              <div className="field-group">
                <span className="field-label">
                  {editShift === 'Morning' ? (
                    <Sun size={16} color="#d97706" />
                  ) : (
                    <Moon size={16} color="#4338ca" />
                  )}
                  <span>Delivery Shift</span>
                </span>
                <div className="shift-tabs" role="tablist" aria-label="Edit Delivery Shift">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editShift === 'Morning'}
                    className={`shift-tab morning ${editShift === 'Morning' ? 'active' : ''}`}
                    onClick={() => setEditShift('Morning')}
                  >
                    <Sun size={16} />
                    <span>Morning</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editShift === 'Evening'}
                    className={`shift-tab evening ${editShift === 'Evening' ? 'active' : ''}`}
                    onClick={() => setEditShift('Evening')}
                  >
                    <Moon size={16} />
                    <span>Evening</span>
                  </button>
                </div>
              </div>

              <div className="two-col-inputs">
                <div className="field-group">
                  <label className="field-label" htmlFor="edit-litre">
                    <Droplets size={16} color="var(--primary)" />
                    <span>Litre</span>
                  </label>
                  <div className="input-wrapper">
                    <input
                      id="edit-litre"
                      type="number"
                      step="0.01"
                      min="0.01"
                      inputMode="decimal"
                      className="input-control input-with-unit tabular-nums"
                      value={editLitre}
                      onChange={(e) => setEditLitre(e.target.value)}
                      required
                    />
                    <span className="input-unit">L</span>
                  </div>
                </div>

                <div className="field-group">
                  <div className="field-label-row">
                    <label className="field-label" htmlFor="edit-fat">
                      <Percent size={16} color="var(--emerald)" />
                      <span>Fat</span>
                    </label>
                    <span className="field-hint">Optional</span>
                  </div>
                  <div className="input-wrapper">
                    <input
                      id="edit-fat"
                      type="number"
                      step="0.01"
                      min="0.1"
                      max="20"
                      inputMode="decimal"
                      placeholder="Optional"
                      className="input-control input-with-unit tabular-nums"
                      value={editFat}
                      onChange={(e) => setEditFat(e.target.value)}
                    />
                    <span className="input-unit">%</span>
                  </div>
                </div>
              </div>

              {editError && (
                <div className="alert alert-error">
                  <AlertCircle size={17} style={{ flexShrink: 0 }} />
                  <span>{editError}</span>
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
                <button type="button" className="btn btn-secondary" onClick={closeEditModal} disabled={editSaving}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={editSaving}>
                  {editSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

