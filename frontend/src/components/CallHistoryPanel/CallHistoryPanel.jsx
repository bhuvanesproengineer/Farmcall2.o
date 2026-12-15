import React, { useState } from 'react';
import './CallHistoryPanel.css';

function CallHistoryPanel({
  title,
  subtitle,
  records = [],
  loading = false,
  error = '',
  showEmergencyMessage = false,
  onRefresh,
}) {
  const [selectedRecord, setSelectedRecord] = useState(null);

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    const parsed = new Date(dateStr);
    return Number.isNaN(parsed.getTime()) ? dateStr : parsed.toLocaleString();
  };

  return (
    <div className="call-history-panel">
      <div className="ch-header">
        <div>
          <h3 className="ch-title">{title}</h3>
          <p className="ch-subtitle">{subtitle}</p>
        </div>
        {onRefresh && (
          <button
            type="button"
            className="ch-refresh-btn"
            onClick={onRefresh}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : '🔄 Refresh'}
          </button>
        )}
      </div>

      {loading ? (
        <div className="ch-empty-state">
          <div className="ch-spinner"></div>
          <p>Loading call history...</p>
        </div>
      ) : error ? (
        <div className="ch-error-state" role="alert">
          <h4>Failed to Load Call History</h4>
          <p>{error}</p>
          {onRefresh && (
            <button type="button" className="ch-refresh-btn" onClick={onRefresh}>
              Retry
            </button>
          )}
        </div>
      ) : records.length === 0 ? (
        <div className="ch-empty-state">
          <div className="ch-empty-icon">📋</div>
          <h4>No Call History Found</h4>
          <p>No calls have been recorded yet.</p>
        </div>
      ) : (
        <div className="ch-table-wrapper">
          <table className="ch-table">
            <thead>
              <tr>
                <th>Farmer Name</th>
                <th>Status</th>
                <th>Duration</th>
                <th>Created At</th>
                <th className="ch-actions-col">Details</th>
              </tr>
            </thead>
            <tbody>
              {records.map((row, index) => {
                const statusText = (row.call_status || 'initiated').toLowerCase();
                return (
                  <tr key={row.id ?? row.call_sid ?? index}>
                    <td><strong>{row.farmer_name || 'N/A'}</strong></td>
                    <td>
                      <span className={`ch-status-badge ${statusText}`}>
                        {statusText}
                      </span>
                    </td>
                    <td>
                      {row.call_duration_sec != null ? `${row.call_duration_sec}s` : '—'}
                    </td>
                    <td>{formatDate(row.created_at)}</td>
                    <td className="ch-actions-col">
                      <button
                        type="button"
                        className="ch-view-btn"
                        onClick={() => setSelectedRecord(row)}
                      >
                        {showEmergencyMessage ? '📄 View Message & Transcript' : '📄 View Transcript'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {selectedRecord && (
        <div className="ch-modal-overlay" onClick={() => setSelectedRecord(null)}>
          <div className="ch-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="ch-modal-header">
              <div>
                <h4>{selectedRecord.farmer_name || 'Farmer'}</h4>
                <span className={`ch-status-badge ${(selectedRecord.call_status || 'initiated').toLowerCase()}`}>
                  {(selectedRecord.call_status || 'initiated').toLowerCase()}
                </span>
              </div>
              <button
                type="button"
                className="ch-modal-close"
                onClick={() => setSelectedRecord(null)}
                aria-label="Close details"
              >
                ✕
              </button>
            </div>

            <div className="ch-modal-meta">
              <span>
                Duration:{' '}
                <strong>
                  {selectedRecord.call_duration_sec != null
                    ? `${selectedRecord.call_duration_sec}s`
                    : '—'}
                </strong>
              </span>
              <span>
                Created: <strong>{formatDate(selectedRecord.created_at)}</strong>
              </span>
            </div>

            {showEmergencyMessage && (
              <div className="ch-detail-block">
                <h5>Emergency Message</h5>
                <p>{selectedRecord.emergency_message || 'No emergency message recorded.'}</p>
              </div>
            )}

            <div className="ch-detail-block">
              <h5>Transcript</h5>
              <p>{selectedRecord.transcript || 'No transcript recorded.'}</p>
            </div>

            <div className="ch-modal-actions">
              <button
                type="button"
                className="ch-modal-done-btn"
                onClick={() => setSelectedRecord(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CallHistoryPanel;
