import React, { useCallback, useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import RecordEntryPage from './components/RecordEntryPage';
import AnalyticsPage from './components/AnalyticsPage';
import GSheetSetupModal from './components/GSheetSetupModal';
import {
  addMilkRecord,
  deleteMilkRecord,
  fetchMilkRecords,
  getSheetWebAppUrl,
  updateMilkRecordShift,
} from './services/gsheetService';

const THEME_STORAGE_KEY = 'dairyflow_theme_v1';

export default function App() {
  const [activePage, setActivePage] = useState('entry');
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'dark' || saved === 'mix' || saved === 'bright' ? saved : 'bright';
  });
  const [records, setRecords] = useState([]);
  const [isConnected, setIsConnected] = useState(() => Boolean(getSheetWebAppUrl()));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [setupOpen, setSetupOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'bright' ? '#0284c7' : '#0f172a');
    }
  }, [theme]);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchMilkRecords();
      setRecords(res.records);
      setIsConnected(res.source === 'gsheet');
    } catch (err) {
      setError(err.message || 'Failed to load milk records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  async function handleAddRecord(payload) {
    const res = await addMilkRecord(payload);
    setRecords((prev) => [...prev, res.record]);
  }

  async function handleUpdateShift(id, shift) {
    await updateMilkRecordShift(id, shift);
    setRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, shift } : r))
    );
  }

  async function handleDeleteRecord(id) {
    await deleteMilkRecord(id);
    setRecords((prev) => prev.filter((r) => r.id !== id));
  }

  return (
    <div className="app-shell">
      <Navbar
        activePage={activePage}
        onChangePage={setActivePage}
        theme={theme}
        onChangeTheme={setTheme}
        isConnected={isConnected}
        isRefreshing={loading}
        onRefresh={loadRecords}
        onOpenSetup={() => setSetupOpen(true)}
      />

      <main className="main-content">
        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1.25rem' }}>
            <span>{error}</span>
          </div>
        )}

        {activePage === 'entry' ? (
          <RecordEntryPage
            records={records}
            isConnected={isConnected}
            onAddRecord={handleAddRecord}
            onGoToAnalytics={() => setActivePage('analytics')}
            onOpenSetup={() => setSetupOpen(true)}
          />
        ) : (
          <AnalyticsPage
            records={records}
            onUpdateShift={handleUpdateShift}
            onDeleteRecord={handleDeleteRecord}
            onGoToEntry={() => setActivePage('entry')}
          />
        )}
      </main>

      <GSheetSetupModal
        isOpen={setupOpen}
        onClose={() => setSetupOpen(false)}
        onConnected={loadRecords}
        onRefreshData={loadRecords}
      />
    </div>
  );
}

