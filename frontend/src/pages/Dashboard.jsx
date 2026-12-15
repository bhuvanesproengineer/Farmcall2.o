import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  RefreshIcon,
  UsersIcon,
  PhoneIcon,
  PhoneCallIcon,
  PhoneOffIcon,
  MessageSquareIcon,
  ClockIcon,
  RadioIcon,
  MicIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  XCircleIcon,
} from '../components/Icons';
import { apiRequest } from '../utils/api';
import './Dashboard.css';

const computeCallMetrics = (records) => {
  const total = records.length;
  const answered = records.filter(
    (l) => (l.call_status || l.status || '').toLowerCase() === 'completed'
  ).length;
  const unanswered = total - answered;
  const failedSms = records.filter(
    (l) =>
      (l.message_status || '').toLowerCase() === 'sent' ||
      (l.sms_status || '').toLowerCase() === 'delivered' ||
      ['failed', 'busy', 'no-answer'].includes((l.call_status || '').toLowerCase())
  ).length;
  const durationSum = records.reduce(
    (acc, l) => acc + parseInt(l.call_duration_sec ?? l.call_duration ?? l.duration ?? 0, 10),
    0
  );
  return {
    total,
    answered,
    unanswered,
    failedSms,
    avgDuration: total > 0 ? Math.round(durationSum / total) : 0,
    successRate: total > 0 ? Math.round((answered / total) * 100) : 0,
    failureRate: total > 0 ? Math.round((unanswered / total) * 100) : 0,
  };
};

function Dashboard() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [weatherLogs, setWeatherLogs] = useState([]);
  const [broadcastLogs, setBroadcastLogs] = useState([]);
  const [farmersCount, setFarmersCount] = useState(0);
  const [automation] = useState({ is_active: false, call_time: null });
  const [lastUpdated, setLastUpdated] = useState('');

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [farmersRes, weatherHistoryRes, broadcastHistoryRes] = await Promise.allSettled([
        apiRequest('/farmers/'),
        apiRequest('/weather-alerts/call-history'),
        apiRequest('/broadcast-alerts/call-history'),
      ]);

      const farmersList =
        farmersRes.status === 'fulfilled' && Array.isArray(farmersRes.value)
          ? farmersRes.value
          : [];
      setFarmersCount(farmersList.length);

      const farmerNameById = new Map(
        farmersList.map((f) => [f.id, f.farmer_name || 'Farmer'])
      );

      const normalizeLogs = (res, source) => {
        if (res.status !== 'fulfilled' || !Array.isArray(res.value)) return [];
        return res.value
          .map((item) => ({
            ...item,
            source,
            farmer_name:
              item.farmer_name ||
              farmerNameById.get(item.farmer_id) ||
              'Farmer',
          }))
          .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
      };

      setWeatherLogs(normalizeLogs(weatherHistoryRes, 'weather'));
      setBroadcastLogs(normalizeLogs(broadcastHistoryRes, 'broadcast'));

      const now = new Date();
      setLastUpdated(
        now.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
    } catch (err) {
      console.error('Dashboard fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const allLogs = [...weatherLogs, ...broadcastLogs].sort(
    (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
  );

  // --- Level 1: Overall & Today's Metrics (both tables combined) ---
  const overallMetrics = computeCallMetrics(allLogs);
  const todayStr = new Date().toDateString();
  const todayLogs = allLogs.filter((l) => {
    const logDate = l.created_at || l.createdAt || l.date || l.timestamp;
    return logDate ? new Date(logDate).toDateString() === todayStr : false;
  });
  const todayMetrics = computeCallMetrics(todayLogs);

  // --- Level 2: Per-Table Metrics (weather_call_history & broadcast_call_history) ---
  const weatherMetrics = computeCallMetrics(weatherLogs);
  const broadcastMetrics = computeCallMetrics(broadcastLogs);

  const totalCalls = overallMetrics.total;
  const answeredCalls = overallMetrics.answered;
  const unansweredCalls = overallMetrics.unanswered;
  const smsSent = overallMetrics.failedSms;
  const avgDurationSeconds = overallMetrics.avgDuration;
  const overallSuccessRate = overallMetrics.successRate;
  const overallFailureRate = overallMetrics.failureRate;

  const callsToday = todayMetrics.total;
  const answeredToday = todayMetrics.answered;
  const unansweredToday = todayMetrics.unanswered;
  const smsSentToday = todayMetrics.failedSms;
  const avgDurationTodaySeconds = todayMetrics.avgDuration;
  const todaySuccessRate = todayMetrics.successRate;
  const todayFailureRate = todayMetrics.failureRate;

  const formatSec = (sec) => {
    if (!sec) return '0s';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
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

  const formatDateShort = (dateStr) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      return d.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return dateStr;
    }
  };

  const renderHistoryCard = ({ title, linkTo, linkLabel, metrics, records, emptyText }) => (
    <div className="dashboard-card-box logs-box">
      <div className="card-box-header">
        <h3>{title}</h3>
        <Link to={linkTo} className="view-all-link">
          {linkLabel} <ArrowRightIcon size={14} />
        </Link>
      </div>

      <div className="table-metrics-strip">
        <span className="mini-metric-pill">Total: <strong>{loading ? '...' : metrics.total}</strong></span>
        <span className="mini-metric-pill green">Completed: <strong>{loading ? '...' : metrics.answered}</strong></span>
        <span className="mini-metric-pill red">Pending/Failed: <strong>{loading ? '...' : metrics.unanswered}</strong></span>
        <span className="mini-metric-pill">Avg: <strong>{loading ? '...' : formatSec(metrics.avgDuration)}</strong></span>
      </div>

      {loading ? (
        <div className="mini-loader">Fetching call history...</div>
      ) : records.length === 0 ? (
        <div className="empty-state-container">
          <div className="empty-state-icon">
            <PhoneIcon size={28} />
          </div>
          <p className="empty-state-title">{emptyText}</p>
          <p className="empty-state-desc">Call activity will appear here once calls are triggered.</p>
        </div>
      ) : (
        <div className="mini-table-wrapper">
          <table className="mini-table">
            <thead>
              <tr>
                <th>Farmer</th>
                <th>Status</th>
                <th>Duration</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {records.slice(0, 5).map((log, idx) => {
                const st = (log.call_status || log.status || 'initiated').toLowerCase();
                return (
                  <tr key={log.id || log.call_sid || idx}>
                    <td className="bold">{log.farmer_name || 'Farmer'}</td>
                    <td>
                      <span className={`mini-status ${st}`}>
                        {st === 'completed' ? (
                          <>
                            <CheckCircleIcon size={12} /> Completed
                          </>
                        ) : (
                          <>
                            <XCircleIcon size={12} /> {st}
                          </>
                        )}
                      </span>
                    </td>
                    <td>{formatSec(log.call_duration_sec ?? log.call_duration ?? log.duration)}</td>
                    <td className="subtle">{formatDateShort(log.created_at || log.createdAt || log.date)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <div className="dashboard-page">
      <div className="dashboard-container">
        {/* Page Header */}
        <div className="dashboard-header">
          <div>
            <h1 className="dashboard-title">Dashboard Overview</h1>
            <p className="dashboard-subtitle">
              Real-time analytics and performance monitor for FarmCall.
            </p>
            <div className="last-updated-text">
              Last Updated: <strong>{lastUpdated || 'Updating...'}</strong>
            </div>
          </div>
          <div className="header-actions">
            <button className="refresh-dashboard-btn" onClick={fetchDashboardData} disabled={loading}>
              <RefreshIcon className={loading ? 'spin' : ''} size={16} />
              <span>Refresh Stats</span>
            </button>
          </div>
        </div>

        {/* Section 1: Overall Statistics */}
        <section className="dashboard-section compact-gap">
          <div className="section-header">
            <h2 className="section-title">Overall Statistics</h2>
            <span className="section-subtitle-label">• Lifetime Summary</span>
          </div>

          <div className="stats-grid">
            {/* Card 1: Total Farmers */}
            <div className="stat-card">
              <div className="stat-icon-wrapper blue-bg">
                <UsersIcon size={20} />
              </div>
              <div className="stat-content">
                <span className="stat-label">Total Farmers</span>
                <span className="stat-value">{loading ? '...' : farmersCount}</span>
              </div>
            </div>

            {/* Card 2: Total Calls */}
            <div className="stat-card">
              <div className="stat-icon-wrapper indigo-bg">
                <PhoneIcon size={20} />
              </div>
              <div className="stat-content">
                <span className="stat-label">Total Calls</span>
                <span className="stat-value">{loading ? '...' : totalCalls}</span>
              </div>
            </div>

            {/* Card 3: Answered Calls */}
            <div className="stat-card">
              <div className="stat-icon-wrapper green-bg">
                <PhoneCallIcon size={20} />
              </div>
              <div className="stat-content">
                <span className="stat-label">Answered Calls</span>
                <div className="stat-value-container">
                  <span className="stat-value">{loading ? '...' : answeredCalls}</span>
                  {!loading && totalCalls > 0 && (
                    <span className="stat-rate-badge green" title="Success Rate">
                      {overallSuccessRate}%
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Card 4: Unanswered Calls */}
            <div className="stat-card">
              <div className="stat-icon-wrapper red-bg">
                <PhoneOffIcon size={20} />
              </div>
              <div className="stat-content">
                <span className="stat-label">Unanswered Calls</span>
                <div className="stat-value-container">
                  <span className="stat-value">{loading ? '...' : unansweredCalls}</span>
                  {!loading && totalCalls > 0 && (
                    <span className="stat-rate-badge red" title="Failure Rate">
                      {overallFailureRate}%
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Card 5: Weather Alert Calls (DB 1) */}
            <div className="stat-card">
              <div className="stat-icon-wrapper green-bg">
                <MicIcon size={20} />
              </div>
              <div className="stat-content">
                <span className="stat-label">Weather Alert Calls</span>
                <span className="stat-value">{loading ? '...' : weatherMetrics.total}</span>
              </div>
            </div>

            {/* Card 6: Broadcast Calls (DB 2) */}
            <div className="stat-card">
              <div className="stat-icon-wrapper blue-bg">
                <RadioIcon size={20} />
              </div>
              <div className="stat-content">
                <span className="stat-label">Broadcast Calls</span>
                <span className="stat-value">{loading ? '...' : broadcastMetrics.total}</span>
              </div>
            </div>

            {/* Card 7: SMS Sent */}
            <div className="stat-card">
              <div className="stat-icon-wrapper purple-bg">
                <MessageSquareIcon size={20} />
              </div>
              <div className="stat-content">
                <span className="stat-label">SMS Sent</span>
                <span className="stat-value">{loading ? '...' : smsSent}</span>
              </div>
            </div>

            {/* Card 8: Avg Call Duration */}
            <div className="stat-card">
              <div className="stat-icon-wrapper teal-bg">
                <ClockIcon size={20} />
              </div>
              <div className="stat-content">
                <span className="stat-label">Avg Duration</span>
                <span className="stat-value">{loading ? '...' : formatSec(avgDurationSeconds)}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Today's Performance */}
        <section className="dashboard-section">
          <div className="section-header">
            <h2 className="section-title">Today's Performance</h2>
            <span className="section-subtitle-label">• Today: {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
          </div>

          <div className="stats-grid today-grid">
            {/* Calls Today */}
            <div className="stat-card">
              <div className="stat-icon-wrapper indigo-bg">
                <PhoneIcon size={20} />
              </div>
              <div className="stat-content">
                <span className="stat-label">Calls Today</span>
                <span className="stat-value">{loading ? '...' : callsToday}</span>
              </div>
            </div>

            {/* Answered Today */}
            <div className="stat-card">
              <div className="stat-icon-wrapper green-bg">
                <PhoneCallIcon size={20} />
              </div>
              <div className="stat-content">
                <span className="stat-label">Answered Today</span>
                <div className="stat-value-container">
                  <span className="stat-value">{loading ? '...' : answeredToday}</span>
                  {!loading && callsToday > 0 && (
                    <span className="stat-rate-badge green" title="Success Rate Today">
                      {todaySuccessRate}%
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Unanswered Today */}
            <div className="stat-card">
              <div className="stat-icon-wrapper red-bg">
                <PhoneOffIcon size={20} />
              </div>
              <div className="stat-content">
                <span className="stat-label">Unanswered Today</span>
                <div className="stat-value-container">
                  <span className="stat-value">{loading ? '...' : unansweredToday}</span>
                  {!loading && callsToday > 0 && (
                    <span className="stat-rate-badge red" title="Failure Rate Today">
                      {todayFailureRate}%
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* SMS Sent Today */}
            <div className="stat-card">
              <div className="stat-icon-wrapper purple-bg">
                <MessageSquareIcon size={20} />
              </div>
              <div className="stat-content">
                <span className="stat-label">SMS Sent Today</span>
                <span className="stat-value">{loading ? '...' : smsSentToday}</span>
              </div>
            </div>

            {/* Avg Duration Today */}
            <div className="stat-card">
              <div className="stat-icon-wrapper teal-bg">
                <ClockIcon size={20} />
              </div>
              <div className="stat-content">
                <span className="stat-label">Avg Duration Today</span>
                <span className="stat-value">{loading ? '...' : formatSec(avgDurationTodaySeconds)}</span>
              </div>
            </div>


          </div>
        </section>

        {/* Level 2: Weather Alert Call History & Broadcast Call History */}
        <section className="dashboard-section">
          <div className="section-header">
            <h2 className="section-title">Call History Breakdown</h2>
            <span className="section-subtitle-label">• Weather Alerts &amp; Broadcast Alerts</span>
          </div>

          <div className="dashboard-row-two equal-split">
            {renderHistoryCard({
              title: 'Weather Alert History',
              linkTo: '/weather-alerts',
              linkLabel: 'Open Weather Alerts',
              metrics: weatherMetrics,
              records: weatherLogs,
              emptyText: 'No weather alert calls recorded yet.',
            })}

            {renderHistoryCard({
              title: 'Broadcast Alert History',
              linkTo: '/broadcast',
              linkLabel: 'Open Broadcast',
              metrics: broadcastMetrics,
              records: broadcastLogs,
              emptyText: 'No broadcast alert calls recorded yet.',
            })}
          </div>
        </section>

        {/* Section 4: Automation Status */}
        <section className="dashboard-section">
          <div className="dashboard-card-box automation-box">
            <div className="card-box-header">
              <h3>Automation Status</h3>
              <Link to="/automation" className="view-all-link">
                Manage <ArrowRightIcon size={14} />
              </Link>
            </div>

            <div className="automation-widget">
              {automation.call_time ? (
                <>
                  <div className={`auto-pill ${automation.is_active ? 'active' : 'inactive'}`}>
                    <span className="dot"></span>
                    <span>{automation.is_active ? 'AUTOMATION ACTIVE' : 'AUTOMATION INACTIVE'}</span>
                  </div>

                  <div className="auto-time-card">
                    <span className="auto-time-label">Scheduled Call Time</span>
                    <div className="auto-time-val">{formatTime12h(automation.call_time)}</div>
                    <span className="auto-time-sub">({automation.call_time} IST Daily)</span>
                  </div>

                  <p className="auto-desc">
                    {automation.is_active
                      ? 'FarmCall automatically fetches daily weather and dials all farmers at this scheduled time.'
                      : 'Daily automated call scheduler is currently stopped.'}
                  </p>
                </>
              ) : (
                <div className="empty-state-container">
                  <div className="empty-state-icon teal-icon-bg">
                    <ClockIcon size={28} />
                  </div>
                  <p className="empty-state-title">No automation schedule configured.</p>
                  <p className="empty-state-desc">Set up daily calling time in automation settings.</p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Section 5: Quick Actions */}
        <section className="dashboard-section">
          <div className="section-header">
            <h2 className="section-title">Quick Actions</h2>
          </div>

          <div className="quick-actions-grid">
            <div className="action-card" onClick={() => navigate('/weather-alerts')}>
              <div className="action-icon-box green-icon">
                <MicIcon size={20} />
              </div>
              <div className="action-info">
                <h4>Weather Alerts</h4>
                <p>Trigger test, all-farmer & village weather calls</p>
              </div>
            </div>

            <div className="action-card" onClick={() => navigate('/broadcast')}>
              <div className="action-icon-box blue-bg">
                <RadioIcon size={20} />
              </div>
              <div className="action-info">
                <h4>Broadcast Alert</h4>
                <p>Send emergency voice alerts to all or by village</p>
              </div>
            </div>



            <div className="action-card" onClick={() => navigate('/farmers')}>
              <div className="action-icon-box purple-icon">
                <UsersIcon size={20} />
              </div>
              <div className="action-info">
                <h4>Manage Farmers</h4>
                <p>Register, edit & view farmer directory</p>
              </div>
            </div>

            <div className="action-card" onClick={() => navigate('/automation')}>
              <div className="action-icon-box teal-icon">
                <ClockIcon size={20} />
              </div>
              <div className="action-info">
                <h4>Schedule Automation</h4>
                <p>Set daily call automation time & settings</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Dashboard;
