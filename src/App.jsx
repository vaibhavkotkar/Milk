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
} from './services/gsheetService';

export default function App() {
  const [activePage, setActivePage] = useState('entry');
  const [records, setRecords] = useState([]);
  const [isConnected, setIsConnected] = useState(() => Boolean(getSheetWebAppUrl()));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [setupOpen, setSetupOpen] = useState(false);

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

  async function handleDeleteRecord(id) {
    await deleteMilkRecord(id);
    setRecords((prev) => prev.filter((r) => r.id !== id));
  }

  return (
    <div className="app-shell">
      <Navbar
        activePage={activePage}
        onChangePage={setActivePage}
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

