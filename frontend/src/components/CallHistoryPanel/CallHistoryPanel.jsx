import React, { useState } from 'react';
import './CallHistoryPanel.css';

const CALL_STATUS_OPTIONS = [
  'initiated',
  'ringing',
  'in-progress',
  'completed',
  'busy',
  'no-answer',
  'failed',
  'canceled',
];

const MESSAGE_STATUS_OPTIONS = ['not_sent', 'sent', 'failed'];

function CallHistoryPanel({
  title,
  subtitle,
  records = [],
  loading = false,
  error = '',
  showEmergencyMessage = false,
  onRefresh,
  onUpdateRecord,
  onClearAll,
}) {
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [editingRecord, setEditingRecord] = useState(null);
  const [editForm, setEditForm] = useState({
    call_status: 'initiated',
    message_status: 'not_sent',
    call_duration_sec: '',
    emergency_message: '',
    transcript: '',
  });
  const [editError, setEditError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    const parsed = new Date(dateStr);
    return Number.isNaN(parsed.getTime()) ? dateStr : parsed.toLocaleString();
  };

  const formatMessageStatusLabel = (value) => {
    const normalized = (value || 'not_sent').toLowerCase();
    return normalized.replace(/_/g, ' ');
  };

  const openEditModal = (record) => {
    setEditingRecord(record);
    setEditForm({
      call_status: record.call_status || 'initiated',
      message_status: record.message_status || 'not_sent',
      call_duration_sec:
        record.call_duration_sec !== null && record.call_duration_sec !== undefined
          ? String(record.call_duration_sec)
          : '',
      emergency_message: record.emergency_message || '',
      transcript: record.transcript || '',
    });
    setEditError('');
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingRecord || !onUpdateRecord) return;

    const rawDur = String(editForm.call_duration_sec).trim();
    if (rawDur !== '' && (!/^\d+$/.test(rawDur) || Number(rawDur) < 0)) {
      setEditError('Duration must be a non-negative integer.');
      return;
    }

    setIsSaving(true);
    setEditError('');
    try {
      const payload = {
        call_status: editForm.call_status.trim() || 'initiated',
        message_status: editForm.message_status.trim() || 'not_sent',
        ...(rawDur !== '' ? { call_duration_sec: Number(rawDur) } : {}),
        ...(showEmergencyMessage
          ? { emergency_message: editForm.emergency_message }
          : {}),
        transcript: editForm.transcript,
      };
      await onUpdateRecord(editingRecord.id, payload);
      setEditingRecord(null);
    } catch (err) {
      setEditError(err.message || 'Failed to update call history record.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmClearAll = async () => {
    if (!onClearAll) return;
    setIsClearing(true);
    try {
      await onClearAll();
      setConfirmClearOpen(false);
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <div className="call-history-panel">
      <div className="ch-header">
        <div>
          <h3 className="ch-title">{title}</h3>
          <p className="ch-subtitle">{subtitle}</p>
        </div>
        <div className="ch-header-actions">
          {onRefresh && (
            <button
              type="button"
              className="ch-refresh-btn"
              onClick={onRefresh}
              disabled={loading || isClearing}
            >
              {loading ? 'Refreshing...' : '🔄 Refresh'}
            </button>
          )}
          {onClearAll && (
            <button
              type="button"
              className="ch-clear-btn"
              onClick={() => setConfirmClearOpen(true)}
              disabled={loading || isClearing || records.length === 0}
            >
              {isClearing ? 'Clearing...' : '🗑️ Clear All'}
            </button>
          )}
        </div>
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
                <th>Call Status</th>
                <th>Message Status</th>
                <th>Duration</th>
                <th>Created At</th>
                <th className="ch-actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {records.map((row, index) => {
                const statusText = (row.call_status || 'initiated').toLowerCase();
                const msgStatusRaw = (row.message_status || 'not_sent').toLowerCase();
                return (
                  <tr key={row.id ?? row.call_sid ?? index}>
                    <td><strong>{row.farmer_name || 'N/A'}</strong></td>
                    <td>
                      <span className={`ch-status-badge ${statusText}`}>
                        {statusText}
                      </span>
                    </td>
                    <td>
                      <span className={`ch-msg-badge ${msgStatusRaw}`}>
                        {formatMessageStatusLabel(msgStatusRaw)}
                      </span>
                    </td>
                    <td>
                      {row.call_duration_sec != null ? `${row.call_duration_sec}s` : '—'}
                    </td>
                    <td>{formatDate(row.created_at)}</td>
                    <td className="ch-actions-col">
                      <div className="ch-row-actions">
                        <button
                          type="button"
                          className="ch-view-btn"
                          onClick={() => setSelectedRecord(row)}
                        >
                          {showEmergencyMessage ? '📄 View' : '📄 Transcript'}
                        </button>
                        {onUpdateRecord && (
                          <button
                            type="button"
                            className="ch-edit-btn"
                            onClick={() => openEditModal(row)}
                          >
                            ✏️ Edit
                          </button>
                        )}
                      </div>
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
                <span className={`ch-msg-badge ${(selectedRecord.message_status || 'not_sent').toLowerCase()}`}>
                  SMS: {formatMessageStatusLabel(selectedRecord.message_status)}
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

      {editingRecord && (
        <div className="ch-modal-overlay" onClick={() => !isSaving && setEditingRecord(null)}>
          <div className="ch-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="ch-modal-header">
              <div>
                <h4>Edit Call History — {editingRecord.farmer_name || 'Farmer'}</h4>
              </div>
              <button
                type="button"
                className="ch-modal-close"
                onClick={() => !isSaving && setEditingRecord(null)}
                aria-label="Close edit modal"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="ch-edit-form">
              <div className="ch-edit-grid">
                <div className="ch-edit-field">
                  <label htmlFor="ch-edit-call-status">Call Status</label>
                  <select
                    id="ch-edit-call-status"
                    value={editForm.call_status}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, call_status: e.target.value }))
                    }
                    disabled={isSaving}
                  >
                    {!CALL_STATUS_OPTIONS.includes(editForm.call_status) && (
                      <option value={editForm.call_status}>{editForm.call_status}</option>
                    )}
                    {CALL_STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>

                <div className="ch-edit-field">
                  <label htmlFor="ch-edit-message-status">Message Status</label>
                  <select
                    id="ch-edit-message-status"
                    value={editForm.message_status}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, message_status: e.target.value }))
                    }
                    disabled={isSaving}
                  >
                    {!MESSAGE_STATUS_OPTIONS.includes(editForm.message_status) && (
                      <option value={editForm.message_status}>{editForm.message_status}</option>
                    )}
                    {MESSAGE_STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>{formatMessageStatusLabel(opt)}</option>
                    ))}
                  </select>
                </div>

                <div className="ch-edit-field">
                  <label htmlFor="ch-edit-duration">Duration (seconds)</label>
                  <input
                    id="ch-edit-duration"
                    type="number"
                    min="0"
                    value={editForm.call_duration_sec}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, call_duration_sec: e.target.value }))
                    }
                    disabled={isSaving}
                    placeholder="e.g. 25"
                  />
                </div>
              </div>

              {showEmergencyMessage && (
                <div className="ch-edit-field">
                  <label htmlFor="ch-edit-emergency">Emergency Message</label>
                  <textarea
                    id="ch-edit-emergency"
                    rows={3}
                    value={editForm.emergency_message}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, emergency_message: e.target.value }))
                    }
                    disabled={isSaving}
                  />
                </div>
              )}

              <div className="ch-edit-field">
                <label htmlFor="ch-edit-transcript">Transcript</label>
                <textarea
                  id="ch-edit-transcript"
                  rows={4}
                  value={editForm.transcript}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, transcript: e.target.value }))
                  }
                  disabled={isSaving}
                />
              </div>

              {editError && <p className="ch-edit-error">{editError}</p>}

              <div className="ch-modal-actions">
                <button
                  type="button"
                  className="ch-modal-done-btn"
                  onClick={() => setEditingRecord(null)}
                  disabled={isSaving}
                >
                  Cancel
                </button>
                <button type="submit" className="ch-save-btn" disabled={isSaving}>
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmClearOpen && (
        <div className="ch-modal-overlay" onClick={() => !isClearing && setConfirmClearOpen(false)}>
          <div className="ch-modal-card ch-confirm-card" onClick={(e) => e.stopPropagation()}>
            <div className="ch-modal-header">
              <div>
                <h4>Clear All Call History?</h4>
              </div>
              <button
                type="button"
                className="ch-modal-close"
                onClick={() => !isClearing && setConfirmClearOpen(false)}
                aria-label="Close confirmation"
              >
                ✕
              </button>
            </div>
            <p className="ch-confirm-text">
              This will permanently delete all {records.length} record{records.length === 1 ? '' : 's'} from this history table.
            </p>
            <div className="ch-modal-actions">
              <button
                type="button"
                className="ch-modal-done-btn"
                onClick={() => setConfirmClearOpen(false)}
                disabled={isClearing}
              >
                Cancel
              </button>
              <button
                type="button"
                className="ch-confirm-delete-btn"
                onClick={handleConfirmClearAll}
                disabled={isClearing}
              >
                {isClearing ? 'Deleting...' : 'Delete All'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CallHistoryPanel;
