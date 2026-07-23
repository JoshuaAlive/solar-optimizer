import { useState, useEffect, useCallback } from 'react';
import { Zap, Sun, Battery, RefreshCw, AlertTriangle, Bell } from 'lucide-react';
import { pipeline, forecasts as forecastsApi, notifications as notifsApi } from '../api/api';
import SummaryCards from '../components/SummaryCards';
import SolarForecastChart from '../components/SolarForecastChart';
import BatteryTrendChart from '../components/BatteryTrendChart';
import ScheduleGrid from '../components/ScheduleGrid';
import RunPipelineButton from '../components/RunPipelineButton';
import NotificationPanel from '../components/NotificationPanel';

export default function DashboardPage() {
  const [forecast, setForecast] = useState<any>(null);
  const [schedule, setSchedule] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [pipelineLoading, setPipelineLoading] = useState(false);
  const [pipelineError, setPipelineError] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState('');

  const fetchData = useCallback(async () => {
    setRefreshError('');
    setRefreshing(true);
    try {
      const [forecastRes, notifRes] = await Promise.all([
        forecastsApi.list(),
        notifsApi.list(),
      ]);
      const forecasts = forecastRes.data.data || [];
      setNotifications(notifRes.data.data || []);

      if (forecasts.length > 0) {
        const latest = forecasts[0];
        const detailRes = await forecastsApi.detail(latest.forecastId);
        setForecast(detailRes.data.data);
        setSchedule(detailRes.data.data.schedule || []);
      }
    } catch (err: any) {
      setRefreshError('Failed to refresh. Is the backend running?');
      console.error('Refresh failed:', err);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleRunPipeline = async () => {
    setPipelineLoading(true);
    setPipelineError('');
    try {
      const res = await pipeline.run();
      const result = res.data;
      setForecast(result.forecast);
      setSchedule(result.schedule || []);
      // Refresh notifications
      const notifRes = await notifsApi.list();
      setNotifications(notifRes.data.data || []);
    } catch (err: any) {
      setPipelineError(
        err.response?.data?.message || 'Failed to run pipeline. Is the ML engine running?',
      );
    } finally {
      setPipelineLoading(false);
    }
  };

  const unreadCount = notifications.filter((n: any) => !n.isRead).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">Your energy overview</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setNotifOpen(true)}
            className="relative p-2 text-gray-400 hover:text-white bg-gray-900 border border-gray-800 rounded-lg transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>
          <button
            onClick={fetchData}
            disabled={refreshing}
            className="p-2 text-gray-400 hover:text-white bg-gray-900 border border-gray-800 rounded-lg transition-colors disabled:opacity-50"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Pipeline Error */}
      {pipelineError && (
        <div className="flex items-start gap-3 bg-red-500/10 border border-red-500/20 text-red-400 text-sm rounded-lg px-4 py-3">
          <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" />
          <p>{pipelineError}</p>
        </div>
      )}

      {/* Refresh Error */}
      {refreshError && (
        <div className="flex items-start gap-3 bg-red-500/10 border border-red-500/20 text-red-400 text-sm rounded-lg px-4 py-3 mb-3">
          <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" />
          <p>{refreshError}</p>
        </div>
      )}

      {/* Run Pipeline Button */}
      <RunPipelineButton loading={pipelineLoading} onClick={handleRunPipeline} />

      {/* Summary Cards */}
      <SummaryCards forecast={forecast} />

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SolarForecastChart hourlyData={forecast?.hourlyData} />
        <BatteryTrendChart hourlyData={forecast?.hourlyData} />
      </div>

      {/* Schedule Grid */}
      <ScheduleGrid schedule={schedule} loading={loading} />

      {/* Notification Panel */}
      <NotificationPanel
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        onMarkRead={async (id) => {
          await notifsApi.markRead(id);
          setNotifications((prev) =>
            prev.map((n) => (n.notifId === id ? { ...n, isRead: true } : n)),
          );
        }}
      />
    </div>
  );
}
