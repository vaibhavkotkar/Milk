import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import RecordEntryPage from './components/RecordEntryPage';
import {
  addMilkRecord,
  buildRecord,
  deleteMilkRecord,
  fetchMilkRecords,
  getCachedSheetRecords,
  getLocalRecords,
  getSheetWebAppUrl,
  saveCachedSheetRecords,
  updateMilkRecord,
} from './services/gsheetService';

const AnalyticsPage = lazy(() => import('./components/AnalyticsPage'));
const GSheetSetupModal = lazy(() => import('./components/GSheetSetupModal'));

const THEME_STORAGE_KEY = 'dairyflow_theme_v1';

export default function App() {
  const [activePage, setActivePage] = useState('entry');
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'dark' || saved === 'mix' || saved === 'bright' ? saved : 'bright';
  });
  const [isConnected, setIsConnected] = useState(() => Boolean(getSheetWebAppUrl()));
  const [records, setRecords] = useState(() => {
    return getSheetWebAppUrl() ? getCachedSheetRecords() : getLocalRecords();
  });
  const [loading, setLoading] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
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

  // Preload AnalyticsPage chunk while browser is idle so tab switching is instant
  useEffect(() => {
    const preload = () => {
      import('./components/AnalyticsPage');
    };
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const id = window.requestIdleCallback(preload, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(preload, 400);
    return () => clearTimeout(timer);
  }, []);

  const loadRecords = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await fetchMilkRecords();
      setRecords(res.records);
      setIsConnected(res.source === 'gsheet');
    } catch (err) {
      setError(err.message || 'Failed to load milk records.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Hydrated instantly from cache; refresh in background
    loadRecords({ silent: records.length > 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadRecords]);

  const handleAddRecord = useCallback(
    (payload) => {
      setError('');
      const optimisticRecord = buildRecord(payload);

      setRecords((prev) => {
        const next = [...prev, optimisticRecord];
        if (isConnected) saveCachedSheetRecords(next);
        return next;
      });

      setPendingSyncCount((c) => c + 1);
      addMilkRecord(optimisticRecord)
        .then((res) => {
          setRecords((prev) => {
            const next = prev.map((r) =>
              r.id === optimisticRecord.id ? res.record : r
            );
            if (res.source === 'gsheet') saveCachedSheetRecords(next);
            return next;
          });
        })
        .catch((err) => {
          // Roll back optimistic item if remote save failed
          setRecords((prev) => {
            const next = prev.filter((r) => r.id !== optimisticRecord.id);
            if (isConnected) saveCachedSheetRecords(next);
            return next;
          });
          setError(err.message || 'Failed to save milk record.');
        })
        .finally(() => {
          setPendingSyncCount((c) => Math.max(0, c - 1));
        });
    },
    [isConnected]
  );

  const handleUpdateRecord = useCallback(
    async (id, payload) => {
      setError('');
      let snapshot = null;
      const optimistic = buildRecord({ id, ...payload });

      setRecords((prev) => {
        snapshot = prev;
        const next = prev.map((r) => (r.id === id ? { ...r, ...optimistic } : r));
        if (isConnected) saveCachedSheetRecords(next);
        return next;
      });

      setPendingSyncCount((c) => c + 1);
      try {
        const res = await updateMilkRecord(id, payload);
        setRecords((prev) => {
          const next = prev.map((r) => (r.id === id ? res.record : r));
          if (res.source === 'gsheet') saveCachedSheetRecords(next);
          return next;
        });
      } catch (err) {
        if (snapshot) {
          setRecords(snapshot);
          if (isConnected) saveCachedSheetRecords(snapshot);
        }
        throw err;
      } finally {
        setPendingSyncCount((c) => Math.max(0, c - 1));
      }
    },
    [isConnected]
  );

  const handleDeleteRecord = useCallback(
    (id) => {
      setError('');
      let snapshot = null;

      setRecords((prev) => {
        snapshot = prev;
        const next = prev.filter((r) => r.id !== id);
        if (isConnected) saveCachedSheetRecords(next);
        return next;
      });

      setPendingSyncCount((c) => c + 1);
      deleteMilkRecord(id)
        .catch((err) => {
          if (snapshot) {
            setRecords(snapshot);
            if (isConnected) saveCachedSheetRecords(snapshot);
          }
          setError(err.message || 'Failed to delete milk record.');
        })
        .finally(() => {
          setPendingSyncCount((c) => Math.max(0, c - 1));
        });
    },
    [isConnected]
  );

  return (
    <div className="app-shell">
      <Navbar
        activePage={activePage}
        onChangePage={setActivePage}
        theme={theme}
        onChangeTheme={setTheme}
        isConnected={isConnected}
        isRefreshing={loading || pendingSyncCount > 0}
        onRefresh={() => loadRecords({ silent: false })}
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
            isSyncing={pendingSyncCount > 0}
            onAddRecord={handleAddRecord}
            onGoToAnalytics={() => setActivePage('analytics')}
            onOpenSetup={() => setSetupOpen(true)}
          />
        ) : (
          <Suspense
            fallback={
              <div className="card empty-state">Loading Monthly Visuals &amp; Table...</div>
            }
          >
            <AnalyticsPage
              records={records}
              onUpdateRecord={handleUpdateRecord}
              onDeleteRecord={handleDeleteRecord}
              onGoToEntry={() => setActivePage('entry')}
            />
          </Suspense>
        )}
      </main>

      {setupOpen && (
        <Suspense fallback={null}>
          <GSheetSetupModal
            isOpen={setupOpen}
            onClose={() => setSetupOpen(false)}
            onConnected={() => loadRecords({ silent: false })}
            onRefreshData={() => loadRecords({ silent: false })}
          />
        </Suspense>
      )}
    </div>
  );
}
