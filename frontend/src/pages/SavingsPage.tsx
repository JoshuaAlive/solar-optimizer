import { useState, useEffect } from 'react';
import { Sun, Zap, Battery, TrendingUp, Loader2 } from 'lucide-react';
import { forecasts as forecastsApi } from '../api/api';

export default function SavingsPage() {
  const [forecast, setForecast] = useState<any>(null);
  const [pastForecasts, setPastForecasts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      try {
        const allRes = await forecastsApi.list();
        const all = allRes.data.data || [];
        setPastForecasts(all);
        if (all.length > 0) {
          const detailRes = await forecastsApi.detail(all[0].forecastId);
          setForecast(detailRes.data.data);
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500">
        <Loader2 className="w-5 h-5 animate-spin mr-2" />
        Loading analytics...
      </div>
    );
  }

  if (!forecast) {
    return (
      <div className="text-center py-16">
        <TrendingUp className="w-12 h-12 text-gray-700 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-gray-400 mb-1">No Data Yet</h2>
        <p className="text-sm text-gray-600">
          Run the pipeline from the dashboard first to see savings analytics.
        </p>
      </div>
    );
  }

  const today = new Date();
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const remainingDays = daysInMonth - today.getDate() + 1;

  const dailySolar = forecast?.totalSolarKwh || 0;
  const dailyLoad = forecast?.totalLoadKwh || 0;
  const dailySavings = forecast?.totalSavingsNaira || 0;
  const dailyGrid = forecast?.totalGridKwh || 0;
  const tariff = forecast?.tariffNairaPerKwh || forecast?.tariff_naira_per_kwh || 225;

  const monthlySolar = dailySolar * daysInMonth;
  const monthlySavings = dailySavings * daysInMonth;
  const monthlyGrid = dailyGrid * daysInMonth;
  const yearlySavings = dailySavings * 365;

  const solarPercent = dailyLoad > 0 ? Math.min(100, (dailySolar / dailyLoad) * 100) : 0;
  const gridPercent = dailyLoad > 0 ? (dailyGrid / dailyLoad) * 100 : 0;
  const batteryPercent = Math.max(0, 100 - solarPercent - gridPercent);

  const pastAvgSavings = pastForecasts.length > 0
    ? pastForecasts.reduce((sum: number, f: any) => sum + (f.totalSavingsNaira || 0), 0) / pastForecasts.length
    : 0;

  // Hourly breakdown for chart
  const hourlyData = forecast?.hourlyData || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Savings Analytics</h1>
        <p className="text-sm text-gray-500 mt-0.5">Track your energy savings and projections</p>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-solar-500/10 border border-solar-500/20 rounded-xl p-4">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Today's Savings</p>
          <p className="text-2xl font-bold text-solar-400">₦{dailySavings.toFixed(0)}</p>
        </div>
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Avg Daily</p>
          <p className="text-2xl font-bold text-amber-400">₦{pastAvgSavings.toFixed(0)}</p>
        </div>
        <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Monthly Projection</p>
          <p className="text-2xl font-bold text-blue-400">₦{monthlySavings.toFixed(0)}</p>
        </div>
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4">
          <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Yearly Projection</p>
          <p className="text-2xl font-bold text-emerald-400">₦{yearlySavings.toFixed(0)}</p>
        </div>
      </div>

      {/* Energy Source Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
            Power Source Breakdown
          </h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="flex items-center gap-1.5"><Sun className="w-4 h-4 text-solar-400" /> Solar</span>
                <span className="text-solar-400 font-medium">{solarPercent.toFixed(0)}%</span>
              </div>
              <div className="w-full bg-gray-700 rounded-full h-3 overflow-hidden">
                <div className="bg-solar-500 h-3 rounded-full" style={{ width: `${solarPercent}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="flex items-center gap-1.5"><Battery className="w-4 h-4 text-orange-400" /> Battery</span>
                <span className="text-orange-400 font-medium">{batteryPercent.toFixed(0)}%</span>
              </div>
              <div className="w-full bg-gray-700 rounded-full h-3 overflow-hidden">
                <div className="bg-orange-500 h-3 rounded-full" style={{ width: `${batteryPercent}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="flex items-center gap-1.5"><Zap className="w-4 h-4 text-red-400" /> Grid</span>
                <span className="text-red-400 font-medium">{gridPercent.toFixed(0)}%</span>
              </div>
              <div className="w-full bg-gray-700 rounded-full h-3 overflow-hidden">
                <div className="bg-red-500 h-3 rounded-full" style={{ width: `${gridPercent}%` }} />
              </div>
            </div>
          </div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
            Usage Breakdown
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between py-2 border-b border-gray-800">
              <span className="text-gray-400 text-sm">Total Solar Generated</span>
              <span className="text-amber-400 font-medium">{dailySolar.toFixed(1)} kWh</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-800">
              <span className="text-gray-400 text-sm">Total Household Load</span>
              <span className="text-blue-400 font-medium">{dailyLoad.toFixed(1)} kWh</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-800">
              <span className="text-gray-400 text-sm">Grid Usage</span>
              <span className="text-red-400 font-medium">{dailyGrid.toFixed(1)} kWh</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-800">
              <span className="text-gray-400 text-sm">Tariff Rate</span>
              <span className="text-white font-medium">₦{tariff}/kWh</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-800">
              <span className="text-gray-400 text-sm">Monthly Solar</span>
              <span className="text-amber-400 font-medium">{monthlySolar.toFixed(0)} kWh</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-gray-400 text-sm">Monthly Grid Avoided</span>
              <span className="text-solar-400 font-medium">{monthlyGrid.toFixed(0)} kWh</span>
            </div>
          </div>
        </div>
      </div>

      {/* Hourly Breakdown */}
      {hourlyData.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
            Hourly Breakdown
          </h3>

          {/* Column headers */}
          <div className="flex items-center gap-3 text-xs font-medium text-gray-500 uppercase tracking-wider pb-2 border-b border-gray-700 mb-1">
            <span className="w-10">Time</span>
            <div className="flex-1">Solar vs Load</div>
            <span className="w-16 text-right">Solar</span>
            <span className="w-16 text-right">Load</span>
          </div>

          <div className="space-y-1 max-h-80 overflow-y-auto">
            {hourlyData.map((h: any) => {
              const solar = h.solar_kw || 0;
              const load = h.load_kw || 0;
              const maxLoad = Math.max(load, 0.01);
              return (
                <div key={h.hour} className="flex items-center gap-3 py-1.5 border-b border-gray-800/50 text-sm">
                  <span className="w-10 text-gray-500 text-xs">{h.hour}:00</span>
                  <div className="flex-1 flex items-center gap-2">
                    <div className="flex-1 h-4 bg-gray-800 rounded-full overflow-hidden flex">
                      <div
                        className="bg-solar-500 h-full"
                        style={{ width: `${Math.min(100, (solar / maxLoad) * 100)}%` }}
                      />
                    </div>
                  </div>
                  <span className="w-16 text-right text-amber-400 text-xs">{solar.toFixed(2)} kW</span>
                  <span className="w-16 text-right text-blue-400 text-xs">{load.toFixed(2)} kW</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Projections */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
          Projections
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-gray-800/50 rounded-xl p-4 text-center">
            <p className="text-xs text-gray-500 mb-1">Remaining Days</p>
            <p className="text-3xl font-bold text-white">{remainingDays}</p>
            <p className="text-xs text-gray-600 mt-1">this month</p>
          </div>
          <div className="bg-gray-800/50 rounded-xl p-4 text-center">
            <p className="text-xs text-gray-500 mb-1">Monthly</p>
            <p className="text-3xl font-bold text-solar-400">₦{monthlySavings.toFixed(0)}</p>
            <p className="text-xs text-gray-600 mt-1">projected savings</p>
          </div>
          <div className="bg-gray-800/50 rounded-xl p-4 text-center">
            <p className="text-xs text-gray-500 mb-1">Yearly</p>
            <p className="text-3xl font-bold text-emerald-400">₦{yearlySavings.toFixed(0)}</p>
            <p className="text-xs text-gray-600 mt-1">projected savings</p>
          </div>
        </div>
      </div>
    </div>
  );
}
