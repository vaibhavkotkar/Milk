import React from 'react';
import {
  Milk,
  PlusCircle,
  BarChart3,
  Sheet,
  RefreshCw,
  ExternalLink,
  Sun,
  Moon,
  Contrast,
} from 'lucide-react';
import { DEFAULT_SPREADSHEET_URL } from '../services/gsheetService';

export default function Navbar({
  activePage,
  onChangePage,
  theme,
  onChangeTheme,
  isConnected,
  isRefreshing,
  onRefresh,
  onOpenSetup,
}) {
  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="brand">
          <div className="brand-icon">
            <Milk size={22} strokeWidth={2.2} />
          </div>
          <div>
            <h1 className="brand-title">DairyFlow</h1>
            <p className="brand-subtitle">Daily Milk Delivery &amp; Fat Tracker</p>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Dashboard pages">
          <button
            type="button"
            className={`nav-tab ${activePage === 'entry' ? 'active' : ''}`}
            onClick={() => onChangePage('entry')}
          >
            <PlusCircle size={17} />
            <span>New Record</span>
          </button>
          <button
            type="button"
            className={`nav-tab ${activePage === 'analytics' ? 'active' : ''}`}
            onClick={() => onChangePage('analytics')}
          >
            <BarChart3 size={17} />
            <span>Monthly Visuals &amp; Table</span>
          </button>
        </nav>

        <div className="nav-actions">
          <div className="theme-switcher" role="group" aria-label="Theme mode">
            <button
              type="button"
              className={`theme-btn ${theme === 'bright' ? 'active' : ''}`}
              onClick={() => onChangeTheme('bright')}
              title="Bright theme"
            >
              <Sun size={14} />
              <span>Bright</span>
            </button>
            <button
              type="button"
              className={`theme-btn ${theme === 'mix' ? 'active' : ''}`}
              onClick={() => onChangeTheme('mix')}
              title="Mix theme (Dark header & bright cards)"
            >
              <Contrast size={14} />
              <span>Mix</span>
            </button>
            <button
              type="button"
              className={`theme-btn ${theme === 'dark' ? 'active' : ''}`}
              onClick={() => onChangeTheme('dark')}
              title="Dark theme"
            >
              <Moon size={14} />
              <span>Dark</span>
            </button>
          </div>

          <a
            href={DEFAULT_SPREADSHEET_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm"
            style={{ textDecoration: 'none' }}
            title="Open your Google Sheet"
          >
            <ExternalLink size={15} />
            <span>Open Sheet</span>
          </a>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onRefresh}
            disabled={isRefreshing}
            title="Refresh records"
          >
            <RefreshCw size={15} className={isRefreshing ? 'spin' : ''} />
            <span>Sync</span>
          </button>

          <button
            type="button"
            className={`status-pill ${isConnected ? 'connected' : 'demo'}`}
            onClick={onOpenSetup}
            title="Configure Google Sheet connection"
          >
            <span className="status-dot" />
            <Sheet size={15} />
            <span>{isConnected ? 'G-Sheet Connected' : 'Connect G-Sheet'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

