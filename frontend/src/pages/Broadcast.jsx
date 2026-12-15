import React, { useEffect, useState } from 'react';
import AlertTabs from '../components/AlertTabs/AlertTabs';
import CallHistoryPanel from '../components/CallHistoryPanel/CallHistoryPanel';
import { apiRequest } from '../utils/api';
import './Broadcast.css';

const BROADCAST_TABS = [
  { id: 'test', label: 'Test Call', icon: '🧪' },
  { id: 'call-all', label: 'Call All Farmers', icon: '📢' },
  { id: 'call-by-village', label: 'Call by Village', icon: '📍' },
  { id: 'call-history', label: 'Call History', icon: '📋' },
];

const LANGUAGES = ['Telugu', 'Tamil', 'English', 'Hindi', 'Kannada', 'Malayalam'];

function Broadcast() {
  const [activeTab, setActiveTab] = useState('call-all');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState(null);

  const [testForm, setTestForm] = useState({
    farmerName: '',
    phoneNumber: '',
    gender: '',
    language: '',
    villageName: '',
    emergencyMessage: '',
  });
  const [testErrors, setTestErrors] = useState({});

  const [allMessage, setAllMessage] = useState('');
  const [allError, setAllError] = useState('');

  const [villageForm, setVillageForm] = useState({
    villageName: '',
    emergencyMessage: '',
  });
  const [villageErrors, setVillageErrors] = useState({});

  const [historyRecords, setHistoryRecords] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');

  const fetchCallHistory = async () => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const data = await apiRequest('/broadcast-alerts/call-history');
      setHistoryRecords(Array.isArray(data) ? data : []);
    } catch (err) {
      setHistoryError(err.message || 'Failed to load broadcast call history.');
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleUpdateHistoryRecord = async (historyId, payload) => {
    const updated = await apiRequest(`/broadcast-alerts/call-history/${historyId}`, {
      method: 'PUT',
      body: payload,
    });
    setHistoryRecords((prev) =>
      prev.map((item) => (item.id === historyId ? updated : item))
    );
    setStatus({
      type: 'success',
      title: 'Broadcast History Updated',
      text: 'Broadcast call history record updated successfully.',
    });
  };

  const handleClearAllHistory = async () => {
    try {
      const res = await apiRequest('/broadcast-alerts/call-history', {
        method: 'DELETE',
      });
      setHistoryRecords([]);
      setStatus({
        type: 'success',
        title: 'Broadcast History Cleared',
        text: `Deleted ${res.deleted_count ?? 0} broadcast call history record(s).`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        title: 'Failed to Clear History',
        text: err.message || 'Unable to clear broadcast call history.',
      });
    }
  };

  useEffect(() => {
    if (activeTab === 'call-history') {
      fetchCallHistory();
    }
  }, [activeTab]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setStatus(null);
  };

  const handleTestChange = (e) => {
    const { name, value } = e.target;
    const nextValue = name === 'phoneNumber' ? value.replace(/\D/g, '').slice(0, 10) : value;
    setTestForm((prev) => ({ ...prev, [name]: nextValue }));
    if (testErrors[name]) {
      setTestErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validateTest = () => {
    const errs = {};
    if (!testForm.farmerName.trim()) errs.farmerName = 'Farmer name is required.';
    if (!/^[6-9]\d{9}$/.test(testForm.phoneNumber)) {
      errs.phoneNumber = 'Enter a valid 10-digit mobile number.';
    }
    if (!testForm.gender) errs.gender = 'Please select a gender.';
    if (!testForm.language) errs.language = 'Please select a language.';
    if (!testForm.villageName.trim()) errs.villageName = 'Village name is required.';
    if (!testForm.emergencyMessage.trim()) errs.emergencyMessage = 'Emergency message is required.';
    setTestErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleTestSubmit = async (e) => {
    e.preventDefault();
    if (!validateTest()) return;

    setIsSubmitting(true);
    setStatus(null);
    try {
      const data = await apiRequest('/broadcast-alerts/test', {
        method: 'POST',
        body: {
          farmer_name: testForm.farmerName.trim(),
          phone_number: testForm.phoneNumber.trim(),
          gender: testForm.gender,
          emergency_message: testForm.emergencyMessage.trim(),
          language: testForm.language,
          village_name: testForm.villageName.trim(),
        },
      });
      setStatus({
        type: 'success',
        title: 'Broadcast Test Call Triggered',
        text: data.transcript || 'Broadcast test call triggered successfully.',
      });
    } catch (err) {
      setStatus({
        type: 'error',
        title: 'Broadcast Test Failed',
        text: err.message || 'Unable to trigger broadcast test call.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAllSubmit = async (e) => {
    e.preventDefault();
    if (!allMessage.trim()) {
      setAllError('Please enter an emergency message to broadcast.');
      return;
    }
    setAllError('');
    setIsSubmitting(true);
    setStatus(null);
    try {
      const data = await apiRequest('/broadcast-alerts/call-all', {
        method: 'POST',
        body: { emergency_message: allMessage.trim() },
      });
      setStatus({
        type: 'success',
        title: 'Broadcast Completed',
        text: `Status: ${data.status} | Total: ${data.total_farmers ?? 0}, Triggered: ${data.calls_triggered ?? 0}, Failed: ${data.failed_calls ?? 0}.`,
      });
      setAllMessage('');
    } catch (err) {
      setStatus({
        type: 'error',
        title: 'Broadcast Failed',
        text: err.message || 'Unable to send broadcast alert.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVillageChange = (e) => {
    const { name, value } = e.target;
    setVillageForm((prev) => ({ ...prev, [name]: value }));
    if (villageErrors[name]) {
      setVillageErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleVillageSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!villageForm.villageName.trim()) errs.villageName = 'Village name is required.';
    if (!villageForm.emergencyMessage.trim()) errs.emergencyMessage = 'Emergency message is required.';
    setVillageErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setIsSubmitting(true);
    setStatus(null);
    try {
      const data = await apiRequest('/broadcast-alerts/call-by-village', {
        method: 'POST',
        body: {
          village_name: villageForm.villageName.trim(),
          emergency_message: villageForm.emergencyMessage.trim(),
        },
      });
      setStatus({
        type: 'success',
        title: `Village Broadcast (${data.village_name || villageForm.villageName.trim()})`,
        text: `Status: ${data.status} | Total: ${data.total_farmers ?? 0}, Triggered: ${data.calls_triggered ?? 0}, Failed: ${data.failed_calls ?? 0}.`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        title: 'Village Broadcast Failed',
        text: err.message || 'Unable to send village broadcast.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="broadcast-page">
      <div className="broadcast-card">
        <div className="broadcast-header">
          <h1 className="broadcast-title">Broadcast Alert</h1>
          <p className="broadcast-subtitle">
            Send instant AI-translated emergency voice announcements for test calls, all registered farmers, or a selected village.
          </p>
        </div>

        <AlertTabs tabs={BROADCAST_TABS} activeTab={activeTab} onChange={handleTabChange} />

        {activeTab === 'test' && (
          <form onSubmit={handleTestSubmit} className="broadcast-form" noValidate>
            <div className="broadcast-form-grid">
              <div className={`form-group ${testErrors.farmerName ? 'has-error' : ''}`}>
                <label className="field-label">Farmer Name <span className="required">*</span></label>
                <input
                  type="text"
                  name="farmerName"
                  className="broadcast-input"
                  placeholder="e.g. Rammayya"
                  value={testForm.farmerName}
                  onChange={handleTestChange}
                  disabled={isSubmitting}
                />
                {testErrors.farmerName && <span className="validation-error">{testErrors.farmerName}</span>}
              </div>

              <div className={`form-group ${testErrors.phoneNumber ? 'has-error' : ''}`}>
                <label className="field-label">Phone Number <span className="required">*</span></label>
                <input
                  type="tel"
                  name="phoneNumber"
                  className="broadcast-input"
                  placeholder="10-digit mobile number"
                  maxLength={10}
                  value={testForm.phoneNumber}
                  onChange={handleTestChange}
                  disabled={isSubmitting}
                />
                {testErrors.phoneNumber && <span className="validation-error">{testErrors.phoneNumber}</span>}
              </div>

              <div className={`form-group ${testErrors.gender ? 'has-error' : ''}`}>
                <label className="field-label">Gender <span className="required">*</span></label>
                <select
                  name="gender"
                  className="broadcast-input"
                  value={testForm.gender}
                  onChange={handleTestChange}
                  disabled={isSubmitting}
                >
                  <option value="" disabled>Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
                {testErrors.gender && <span className="validation-error">{testErrors.gender}</span>}
              </div>

              <div className={`form-group ${testErrors.language ? 'has-error' : ''}`}>
                <label className="field-label">Language <span className="required">*</span></label>
                <select
                  name="language"
                  className="broadcast-input"
                  value={testForm.language}
                  onChange={handleTestChange}
                  disabled={isSubmitting}
                >
                  <option value="" disabled>Select Language</option>
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>{lang}</option>
                  ))}
                </select>
                {testErrors.language && <span className="validation-error">{testErrors.language}</span>}
              </div>

              <div className={`form-group full-span ${testErrors.villageName ? 'has-error' : ''}`}>
                <label className="field-label">Village Name <span className="required">*</span></label>
                <input
                  type="text"
                  name="villageName"
                  className="broadcast-input"
                  placeholder="e.g. Singarapuram"
                  value={testForm.villageName}
                  onChange={handleTestChange}
                  disabled={isSubmitting}
                />
                {testErrors.villageName && <span className="validation-error">{testErrors.villageName}</span>}
              </div>

              <div className={`form-group full-span ${testErrors.emergencyMessage ? 'has-error' : ''}`}>
                <label className="field-label">Emergency Message <span className="required">*</span></label>
                <textarea
                  name="emergencyMessage"
                  className="broadcast-textarea"
                  placeholder="Enter the emergency alert message..."
                  rows={5}
                  value={testForm.emergencyMessage}
                  onChange={handleTestChange}
                  disabled={isSubmitting}
                />
                {testErrors.emergencyMessage && <span className="validation-error">{testErrors.emergencyMessage}</span>}
              </div>
            </div>

            <button type="submit" className="broadcast-submit-btn" disabled={isSubmitting}>
              {isSubmitting ? 'Sending...' : '📞 Send Broadcast Test Call'}
            </button>
          </form>
        )}

        {activeTab === 'call-all' && (
          <form onSubmit={handleAllSubmit} className="broadcast-form" noValidate>
            <div className={`form-group ${allError ? 'has-error' : ''}`}>
              <label className="field-label">Emergency Message <span className="required">*</span></label>
              <textarea
                className="broadcast-textarea"
                placeholder="Enter the alert message to broadcast to all farmers..."
                rows={7}
                value={allMessage}
                onChange={(e) => {
                  setAllMessage(e.target.value);
                  if (allError) setAllError('');
                }}
                disabled={isSubmitting}
              />
              {allError && <span className="validation-error">{allError}</span>}
            </div>

            <button type="submit" className="broadcast-submit-btn" disabled={isSubmitting}>
              {isSubmitting ? 'Broadcasting...' : '📢 Broadcast Alert to All Farmers'}
            </button>
          </form>
        )}

        {activeTab === 'call-by-village' && (
          <form onSubmit={handleVillageSubmit} className="broadcast-form" noValidate>
            <div className={`form-group ${villageErrors.villageName ? 'has-error' : ''}`}>
              <label className="field-label">Village Name <span className="required">*</span></label>
              <input
                type="text"
                name="villageName"
                className="broadcast-input"
                placeholder="e.g. Singarapuram"
                value={villageForm.villageName}
                onChange={handleVillageChange}
                disabled={isSubmitting}
              />
              {villageErrors.villageName && <span className="validation-error">{villageErrors.villageName}</span>}
            </div>

            <div className={`form-group ${villageErrors.emergencyMessage ? 'has-error' : ''}`}>
              <label className="field-label">Emergency Message <span className="required">*</span></label>
              <textarea
                name="emergencyMessage"
                className="broadcast-textarea"
                placeholder="Enter the alert message for farmers in this village..."
                rows={6}
                value={villageForm.emergencyMessage}
                onChange={handleVillageChange}
                disabled={isSubmitting}
              />
              {villageErrors.emergencyMessage && <span className="validation-error">{villageErrors.emergencyMessage}</span>}
            </div>

            <button type="submit" className="broadcast-submit-btn" disabled={isSubmitting}>
              {isSubmitting ? 'Broadcasting...' : '📍 Broadcast Alert to Village'}
            </button>
          </form>
        )}

        {activeTab === 'call-history' && (
          <CallHistoryPanel
            title="Broadcast Call History"
            subtitle="Call statuses, message delivery statuses, durations, emergency messages, and transcripts recorded for broadcast calls."
            records={historyRecords}
            loading={historyLoading}
            error={historyError}
            showEmergencyMessage
            onRefresh={fetchCallHistory}
            onUpdateRecord={handleUpdateHistoryRecord}
            onClearAll={handleClearAllHistory}
          />
        )}

        {status && (
          <div className={`broadcast-status ${status.type}`} role="alert">
            <div className="status-header">
              <span className="status-icon">{status.type === 'success' ? '✓' : '✕'}</span>
              <h3>{status.title}</h3>
            </div>
            <p className="status-text">{status.text}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default Broadcast;
