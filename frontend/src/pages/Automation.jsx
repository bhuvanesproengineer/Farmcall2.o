import React, { useState, useEffect } from 'react';
import './Automation.css';

const getTodayIsoDate = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

function Automation() {
  const [selectedMode, setSelectedMode] = useState('daily');
  const [dailyTime, setDailyTime] = useState('07:00');
  const [weeklyDate, setWeeklyDate] = useState(getTodayIsoDate());
  const [weeklyTime, setWeeklyTime] = useState('07:00');
  const [dailySchedule, setDailySchedule] = useState(null);
  const [weeklySchedule, setWeeklySchedule] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const getApiBase = () => {
    if (import.meta.env.VITE_API_BASE_URL) {
      return import.meta.env.VITE_API_BASE_URL.replace(/\/+$/, '');
    }
    const hostname = window.location.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://127.0.0.1:8000';
    }
    return 'https://farmcall-project-1.onrender.com';
  };

  const extractApiError = (data, fallbackMessage) => {
    if (data && typeof data === 'object') {
      if (typeof data.detail === 'string') return data.detail;
      if (Array.isArray(data.detail) && data.detail.length > 0) {
        return data.detail.map((item) => item.msg || JSON.stringify(item)).join(', ');
      }
      return data.message || data.error || fallbackMessage;
    }
    return fallbackMessage;
  };

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const apiBase = getApiBase();
      const token = localStorage.getItem('farmcall_token');
      const response = await fetch(`${apiBase}/automate/status`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await response.json();
      if (response.ok && data) {
        if (data.daily) {
          setDailySchedule(data.daily);
          if (data.daily.call_time) setDailyTime(data.daily.call_time);
        }
        if (data.weekly) {
          setWeeklySchedule(data.weekly);
          if (data.weekly.schedule_date) setWeeklyDate(data.weekly.schedule_date);
          if (data.weekly.call_time) setWeeklyTime(data.weekly.call_time);
        }
      }
    } catch (err) {
      console.error('Error fetching automation status:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const showToast = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback(null);
    }, 4000);
  };

  const formatTime12h = (time24) => {
    if (!time24) return '';
    const [hStr, mStr] = time24.split(':');
    let hours = parseInt(hStr, 10);
    const minutes = mStr || '00';
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    return `${hours}:${minutes} ${ampm}`;
  };

  const handleSaveSchedule = async (e) => {
    e.preventDefault();

    if (selectedMode === 'daily' && !dailyTime) {
      showToast('error', 'Please select a valid time for daily automated calls.');
      return;
    }

    if (selectedMode === 'weekly' && (!weeklyDate || !weeklyTime)) {
      showToast('error', 'Please select both date and time for weekly automated calls.');
      return;
    }

    setIsSubmitting(true);
    try {
      const apiBase = getApiBase();
      const token = localStorage.getItem('farmcall_token');
      const endpoint = selectedMode === 'daily' ? '/automate/daily' : '/automate/weekly';
      const payload =
        selectedMode === 'daily'
          ? { call_time: dailyTime }
          : { schedule_date: weeklyDate, call_time: weeklyTime };

      const response = await fetch(`${apiBase}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.ok) {
        if (selectedMode === 'daily') {
          setDailySchedule(data);
          showToast(
            'success',
            `Daily automated calls scheduled for ${formatTime12h(data.call_time)} IST!`
          );
        } else {
          setWeeklySchedule(data);
          showToast(
            'success',
            `Weekly automated calls scheduled for ${data.schedule_date} (${data.day_of_week}) at ${formatTime12h(data.call_time)} IST!`
          );
        }
      } else {
        showToast('error', extractApiError(data, 'Failed to save automation schedule.'));
      }
    } catch (err) {
      console.error('Error saving automation schedule:', err);
      showToast('error', 'Error connecting to server.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeSchedule = selectedMode === 'daily' ? dailySchedule : weeklySchedule;
  const isModeActive = Boolean(activeSchedule?.is_active);

  return (
    <div className="automation-page">
      {feedback && (
        <div className={`automation-toast ${feedback.type}`}>
          <span>{feedback.type === 'success' ? '✓' : '✕'}</span>
          {feedback.text}
        </div>
      )}

      <div className="automation-card">
        <div className="automation-header">
          <div>
            <h1 className="automation-title">Call Automation Scheduler</h1>
            <p className="automation-subtitle">
              Configure daily and weekly automated AI voice weather advisory calls to all registered farmers.
            </p>
          </div>
          <div className={`status-pill ${isModeActive ? 'pill-active' : 'pill-inactive'}`}>
            <span className="pill-dot"></span>
            <span className="pill-text">{isModeActive ? 'ACTIVE' : 'NOT SET'}</span>
          </div>
        </div>

        {/* Daily / Weekly Mode Selector */}
        <div className="mode-toggle-group" role="tablist" aria-label="Automation frequency">
          <button
            type="button"
            role="tab"
            aria-selected={selectedMode === 'daily'}
            className={`mode-toggle-btn ${selectedMode === 'daily' ? 'active' : ''}`}
            onClick={() => setSelectedMode('daily')}
          >
            Daily Automation
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={selectedMode === 'weekly'}
            className={`mode-toggle-btn ${selectedMode === 'weekly' ? 'active' : ''}`}
            onClick={() => setSelectedMode('weekly')}
          >
            Weekly Automation
          </button>
        </div>

        {/* Saved Schedules Overview */}
        <div className="scheduled-summary-grid">
          <div className={`scheduled-time-hero ${selectedMode === 'daily' ? 'hero-selected' : ''}`}>
            <div className="hero-time-info">
              <span className="hero-time-label">Daily Schedule</span>
              {loading ? (
                <span className="hero-time-zone">Loading...</span>
              ) : dailySchedule ? (
                <div className="hero-time-display">
                  <span className="hero-time-value">{formatTime12h(dailySchedule.call_time)}</span>
                  <span className="hero-time-zone">({dailySchedule.call_time} IST)</span>
                </div>
              ) : (
                <span className="note-inactive">Not configured yet</span>
              )}
            </div>
            <div className="hero-status-note">
              {dailySchedule?.is_active ? (
                <span className="note-active">● Runs daily</span>
              ) : (
                <span className="note-inactive">○ Inactive</span>
              )}
            </div>
          </div>

          <div className={`scheduled-time-hero ${selectedMode === 'weekly' ? 'hero-selected' : ''}`}>
            <div className="hero-time-info">
              <span className="hero-time-label">Weekly Schedule</span>
              {loading ? (
                <span className="hero-time-zone">Loading...</span>
              ) : weeklySchedule ? (
                <div className="hero-time-display">
                  <span className="hero-time-value">{formatTime12h(weeklySchedule.call_time)}</span>
                  <span className="hero-time-zone">
                    {weeklySchedule.schedule_date
                      ? `${weeklySchedule.schedule_date} (${weeklySchedule.day_of_week})`
                      : weeklySchedule.day_of_week}
                  </span>
                </div>
              ) : (
                <span className="note-inactive">Not configured yet</span>
              )}
            </div>
            <div className="hero-status-note">
              {weeklySchedule?.is_active ? (
                <span className="note-active">● Runs weekly</span>
              ) : (
                <span className="note-inactive">○ Inactive</span>
              )}
            </div>
          </div>
        </div>

        {/* Configuration Form */}
        <form onSubmit={handleSaveSchedule} className="automation-form">
          {selectedMode === 'daily' ? (
            <div className="form-section">
              <label htmlFor="dailyTime" className="time-picker-label">
                Select Daily Call Time (IST) <span className="required">*</span>
              </label>
              <div className="time-picker-row">
                <input
                  type="time"
                  id="dailyTime"
                  name="dailyTime"
                  value={dailyTime}
                  onChange={(e) => setDailyTime(e.target.value)}
                  disabled={isSubmitting}
                  className="time-input"
                  required
                />
              </div>
              <p className="field-hint">
                Every day at this exact time, FarmCall will automatically trigger the daily rain advisory call for all registered farmers.
              </p>
            </div>
          ) : (
            <div className="form-section">
              <label className="time-picker-label">
                Select Weekly Date &amp; Call Time (IST) <span className="required">*</span>
              </label>
              <div className="datetime-picker-row">
                <div className="picker-field">
                  <label htmlFor="weeklyDate" className="sub-label">
                    Schedule Date
                  </label>
                  <input
                    type="date"
                    id="weeklyDate"
                    name="weeklyDate"
                    value={weeklyDate}
                    onChange={(e) => setWeeklyDate(e.target.value)}
                    disabled={isSubmitting}
                    className="time-input"
                    required
                  />
                </div>
                <div className="picker-field">
                  <label htmlFor="weeklyTime" className="sub-label">
                    Call Time
                  </label>
                  <input
                    type="time"
                    id="weeklyTime"
                    name="weeklyTime"
                    value={weeklyTime}
                    onChange={(e) => setWeeklyTime(e.target.value)}
                    disabled={isSubmitting}
                    className="time-input"
                    required
                  />
                </div>
              </div>
              <p className="field-hint">
                FarmCall will trigger the weekly forecast advisory call for all registered farmers on this selected date and repeat every week at the chosen time.
              </p>
            </div>
          )}

          <div className="button-group">
            <button
              type="submit"
              className="start-automation-btn"
              disabled={isSubmitting}
            >
              {isSubmitting
                ? 'Saving Schedule...'
                : selectedMode === 'daily'
                ? 'Save Daily Automation'
                : 'Save Weekly Automation'}
            </button>
          </div>
        </form>

        {/* Workflow Process Section */}
        <div className="workflow-section">
          <h3 className="workflow-title">Automated Calling Process</h3>
          <div className="workflow-grid">
            <div className="workflow-step">
              <div className="step-header">
                <div className="step-num">1</div>
                <span className="step-icon">⏰</span>
              </div>
              <h4>Scheduled Trigger</h4>
              <p>Triggers automatically at your configured daily or weekly IST schedule.</p>
            </div>

            <div className="workflow-step">
              <div className="step-header">
                <div className="step-num">2</div>
                <span className="step-icon">🌦️</span>
              </div>
              <h4>Weather Intelligence</h4>
              <p>Fetches real-time weather &amp; farm advisory for each farmer.</p>
            </div>

            <div className="workflow-step">
              <div className="step-header">
                <div className="step-num">3</div>
                <span className="step-icon">🤖</span>
              </div>
              <h4>AI Voice Synthesis</h4>
              <p>Translates advisory into the farmer's native language &amp; converts to audio.</p>
            </div>

            <div className="workflow-step">
              <div className="step-header">
                <div className="step-num">4</div>
                <span className="step-icon">📞</span>
              </div>
              <h4>Twilio Call &amp; SMS</h4>
              <p>Dials farmer's phone via Twilio, with SMS fallback if unanswered.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Automation;
