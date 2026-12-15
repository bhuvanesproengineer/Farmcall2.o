import React, { useEffect, useState } from 'react';
import AlertTabs from '../components/AlertTabs/AlertTabs';
import CallHistoryPanel from '../components/CallHistoryPanel/CallHistoryPanel';
import { apiRequest } from '../utils/api';
import './WeatherAlerts.css';

const ALERT_TABS = [
  { id: 'test', label: 'Test Call', icon: '🧪' },
  { id: 'call-all', label: 'Call All Farmers', icon: '📢' },
  { id: 'call-by-village', label: 'Call by Village', icon: '📍' },
  { id: 'call-history', label: 'Call History', icon: '📋' },
];

const LANGUAGES = ['Telugu', 'Tamil', 'English', 'Hindi', 'Kannada', 'Malayalam'];

function WeatherAlerts() {
  const [alertMode, setAlertMode] = useState('daily');
  const [activeTab, setActiveTab] = useState('test');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusNotice, setStatusNotice] = useState(null);

  const [testForm, setTestForm] = useState({
    farmerName: '',
    gender: '',
    phoneNumber: '',
    language: '',
    address: '',
  });
  const [testErrors, setTestErrors] = useState({});

  const [villageName, setVillageName] = useState('');
  const [villageError, setVillageError] = useState('');

  const [historyRecords, setHistoryRecords] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');

  const fetchCallHistory = async () => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const data = await apiRequest('/weather-alerts/call-history');
      setHistoryRecords(Array.isArray(data) ? data : []);
    } catch (err) {
      setHistoryError(err.message || 'Failed to load weather call history.');
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleUpdateHistoryRecord = async (historyId, payload) => {
    const updated = await apiRequest(`/weather-alerts/call-history/${historyId}`, {
      method: 'PUT',
      body: payload,
    });
    setHistoryRecords((prev) =>
      prev.map((item) => (item.id === historyId ? updated : item))
    );
    setStatusNotice({
      type: 'success',
      title: 'Call History Updated',
      text: 'Weather alert call history record updated successfully.',
    });
  };

  const handleClearAllHistory = async () => {
    try {
      const res = await apiRequest('/weather-alerts/call-history', {
        method: 'DELETE',
      });
      setHistoryRecords([]);
      setStatusNotice({
        type: 'success',
        title: 'Call History Cleared',
        text: `Deleted ${res.deleted_count ?? 0} weather call history record(s).`,
      });
    } catch (err) {
      setStatusNotice({
        type: 'error',
        title: 'Failed to Clear History',
        text: err.message || 'Unable to clear weather call history.',
      });
    }
  };

  useEffect(() => {
    if (activeTab === 'call-history') {
      fetchCallHistory();
    }
  }, [activeTab]);

  const handleModeChange = (mode) => {
    setAlertMode(mode);
    setStatusNotice(null);
  };

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setStatusNotice(null);
  };

  const handleTestChange = (e) => {
    const { name, value } = e.target;
    const nextValue = name === 'phoneNumber' ? value.replace(/\D/g, '').slice(0, 10) : value;
    setTestForm((prev) => ({ ...prev, [name]: nextValue }));
    if (testErrors[name]) {
      setTestErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validateTestForm = () => {
    const errs = {};
    if (!testForm.farmerName.trim()) errs.farmerName = 'Farmer name is required.';
    if (!testForm.gender) errs.gender = 'Please select a gender.';
    if (!/^[6-9]\d{9}$/.test(testForm.phoneNumber)) {
      errs.phoneNumber = 'Enter a valid 10-digit mobile number.';
    }
    if (!testForm.language) errs.language = 'Please select a language.';
    if (!testForm.address.trim()) errs.address = 'Address is required.';
    setTestErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleTestSubmit = async (e) => {
    e.preventDefault();
    if (!validateTestForm()) return;

    setIsSubmitting(true);
    setStatusNotice(null);
    try {
      const data = await apiRequest(`/weather-alerts/${alertMode}/test`, {
        method: 'POST',
        body: {
          farmer_name: testForm.farmerName.trim(),
          gender: testForm.gender,
          phone_number: testForm.phoneNumber.trim(),
          language: testForm.language,
          address: testForm.address.trim(),
        },
      });
      setStatusNotice({
        type: 'success',
        title: `${alertMode === 'daily' ? 'Daily Rain' : 'Weekly Forecast'} Test Call Triggered`,
        text: data.transcript || 'Weather test call triggered successfully.',
      });
    } catch (err) {
      setStatusNotice({
        type: 'error',
        title: 'Weather Test Call Failed',
        text: err.message || 'Unable to trigger test call.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCallAll = async () => {
    setIsSubmitting(true);
    setStatusNotice(null);
    try {
      const data = await apiRequest(`/weather-alerts/${alertMode}/call-all`, {
        method: 'POST',
      });
      setStatusNotice({
        type: 'success',
        title: `${alertMode === 'daily' ? 'Daily Rain' : 'Weekly Forecast'} Call-All Completed`,
        text: `Total: ${data.total_farmers ?? 0}, Triggered: ${data.calls_triggered ?? 0}, Skipped (no GPS): ${data.skipped_no_coordinates ?? 0}, Failed: ${data.failed_calls ?? 0}.`,
      });
    } catch (err) {
      setStatusNotice({
        type: 'error',
        title: 'Weather Call-All Failed',
        text: err.message || 'Unable to trigger weather calls.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVillageSubmit = async (e) => {
    e.preventDefault();
    if (!villageName.trim()) {
      setVillageError('Please enter a village name.');
      return;
    }
    setVillageError('');
    setIsSubmitting(true);
    setStatusNotice(null);
    try {
      const data = await apiRequest(`/weather-alerts/${alertMode}/call-by-village`, {
        method: 'POST',
        body: { village: villageName.trim() },
      });
      setStatusNotice({
        type: 'success',
        title: `Village Weather Alert (${data.village || villageName.trim()})`,
        text: `Status: ${data.status} | Total: ${data.total_farmers ?? 0}, Triggered: ${data.calls_triggered ?? 0}, Skipped: ${data.skipped_no_coordinates ?? 0}, Failed: ${data.failed_calls ?? 0}.`,
      });
    } catch (err) {
      setStatusNotice({
        type: 'error',
        title: 'Village Weather Alert Failed',
        text: err.message || 'Unable to trigger village weather calls.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="weather-alerts-page">
      <div className="weather-alerts-card">
        <div className="wa-header">
          <div>
            <h1 className="wa-title">Weather Alerts</h1>
            <p className="wa-subtitle">
              Trigger localized AI weather voice alerts for test numbers, all registered farmers, or a specific village.
            </p>
          </div>

          <div className="wa-mode-switch" role="group" aria-label="Weather alert schedule type">
            <button
              type="button"
              className={`wa-mode-btn ${alertMode === 'daily' ? 'active' : ''}`}
              onClick={() => handleModeChange('daily')}
              disabled={isSubmitting}
            >
              🌧️ Daily Rain
            </button>
            <button
              type="button"
              className={`wa-mode-btn ${alertMode === 'weekly' ? 'active' : ''}`}
              onClick={() => handleModeChange('weekly')}
              disabled={isSubmitting}
            >
              📅 Weekly Forecast
            </button>
          </div>
        </div>

        <AlertTabs tabs={ALERT_TABS} activeTab={activeTab} onChange={handleTabChange} />

        {activeTab === 'test' && (
          <form onSubmit={handleTestSubmit} className="wa-form" noValidate>
            <div className="wa-form-grid">
              <div className={`wa-field ${testErrors.farmerName ? 'has-error' : ''}`}>
                <label>Farmer Name <span className="required">*</span></label>
                <input
                  type="text"
                  name="farmerName"
                  placeholder="e.g. Ramesh Kumar"
                  value={testForm.farmerName}
                  onChange={handleTestChange}
                  disabled={isSubmitting}
                />
                {testErrors.farmerName && <span className="wa-error-text">{testErrors.farmerName}</span>}
              </div>

              <div className={`wa-field ${testErrors.gender ? 'has-error' : ''}`}>
                <label>Gender <span className="required">*</span></label>
                <select name="gender" value={testForm.gender} onChange={handleTestChange} disabled={isSubmitting}>
                  <option value="" disabled>Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
                {testErrors.gender && <span className="wa-error-text">{testErrors.gender}</span>}
              </div>

              <div className={`wa-field ${testErrors.phoneNumber ? 'has-error' : ''}`}>
                <label>Phone Number <span className="required">*</span></label>
                <input
                  type="tel"
                  name="phoneNumber"
                  placeholder="10-digit mobile number"
                  maxLength={10}
                  value={testForm.phoneNumber}
                  onChange={handleTestChange}
                  disabled={isSubmitting}
                />
                {testErrors.phoneNumber && <span className="wa-error-text">{testErrors.phoneNumber}</span>}
              </div>

              <div className={`wa-field ${testErrors.language ? 'has-error' : ''}`}>
                <label>Language <span className="required">*</span></label>
                <select name="language" value={testForm.language} onChange={handleTestChange} disabled={isSubmitting}>
                  <option value="" disabled>Select Language</option>
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>{lang}</option>
                  ))}
                </select>
                {testErrors.language && <span className="wa-error-text">{testErrors.language}</span>}
              </div>

              <div className={`wa-field wa-field-full ${testErrors.address ? 'has-error' : ''}`}>
                <label>Address (for Weather Location Lookup) <span className="required">*</span></label>
                <input
                  type="text"
                  name="address"
                  placeholder="e.g. Singarapuram, Kuppam, Chittoor, Andhra Pradesh - 517425"
                  value={testForm.address}
                  onChange={handleTestChange}
                  disabled={isSubmitting}
                />
                {testErrors.address && <span className="wa-error-text">{testErrors.address}</span>}
              </div>
            </div>

            <button type="submit" className="wa-submit-btn" disabled={isSubmitting}>
              {isSubmitting ? 'Calling...' : `📞 Trigger ${alertMode === 'daily' ? 'Daily Rain' : 'Weekly'} Test Call`}
            </button>
          </form>
        )}

        {activeTab === 'call-all' && (
          <div className="wa-call-all-panel">
            <div className="wa-info-box">
              <h3>
                {alertMode === 'daily'
                  ? 'Daily Emergency Rain Broadcast (All Farmers)'
                  : 'Weekly Weather Forecast Broadcast (All Farmers)'}
              </h3>
              <p>
                Uses each registered farmer&apos;s stored coordinates and preferred language from the database to deliver localized AI voice calls.
              </p>
            </div>
            <button type="button" className="wa-submit-btn" onClick={handleCallAll} disabled={isSubmitting}>
              {isSubmitting ? 'Triggering Calls...' : `📢 Call All Registered Farmers (${alertMode === 'daily' ? 'Daily Rain' : 'Weekly'})`}
            </button>
          </div>
        )}

        {activeTab === 'call-by-village' && (
          <form onSubmit={handleVillageSubmit} className="wa-form" noValidate>
            <div className={`wa-field ${villageError ? 'has-error' : ''}`}>
              <label>Village Name <span className="required">*</span></label>
              <input
                type="text"
                placeholder="e.g. Singarapuram"
                value={villageName}
                onChange={(e) => {
                  setVillageName(e.target.value);
                  if (villageError) setVillageError('');
                }}
                disabled={isSubmitting}
              />
              {villageError && <span className="wa-error-text">{villageError}</span>}
            </div>

            <button type="submit" className="wa-submit-btn" disabled={isSubmitting}>
              {isSubmitting ? 'Triggering Village Calls...' : `📍 Call Farmers in Village (${alertMode === 'daily' ? 'Daily Rain' : 'Weekly'})`}
            </button>
          </form>
        )}

        {activeTab === 'call-history' && (
          <CallHistoryPanel
            title="Weather Alert Call History"
            subtitle="Call statuses, message delivery statuses, durations, and transcripts recorded for weather alert calls."
            records={historyRecords}
            loading={historyLoading}
            error={historyError}
            showEmergencyMessage={false}
            onRefresh={fetchCallHistory}
            onUpdateRecord={handleUpdateHistoryRecord}
            onClearAll={handleClearAllHistory}
          />
        )}

        {statusNotice && (
          <div className={`wa-status-notice ${statusNotice.type || 'success'}`} role="alert">
            <strong>{statusNotice.type === 'error' ? '✕' : '✓'} {statusNotice.title}</strong>
            <p>{statusNotice.text}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default WeatherAlerts;
