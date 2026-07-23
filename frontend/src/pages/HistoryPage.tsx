import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { forecasts as forecastsApi } from '../api/api';
import { Calendar, ArrowRight, Loader2 } from 'lucide-react';

export default function HistoryPage() {
  const [forecasts, setForecasts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await forecastsApi.list();
        setForecasts(res.data.data || []);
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
        Loading...
      </div>
    );
  }

  if (forecasts.length === 0) {
    return (
      <div className="text-center py-16">
        <Calendar className="w-12 h-12 text-gray-700 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-gray-400 mb-1">No Forecast History</h2>
        <p className="text-sm text-gray-600">
          Run the pipeline from the dashboard to see forecast history here.
        </p>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 mt-4 text-sm text-solar-400 hover:text-solar-300"
        >
          Go to Dashboard <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-white">Forecast History</h1>
        <p className="text-sm text-gray-500 mt-0.5">View past pipeline runs and schedules</p>
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-800 text-gray-500 text-xs uppercase tracking-wider">
              <th className="text-left px-4 py-3 font-medium">Date</th>
              <th className="text-right px-4 py-3 font-medium">Solar (kWh)</th>
              <th className="text-right px-4 py-3 font-medium">Load (kWh)</th>
              <th className="text-right px-4 py-3 font-medium">Savings (₦)</th>
              <th className="text-right px-4 py-3 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {forecasts.map((f) => (
              <tr
                key={f.forecastId}
                className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors"
              >
                <td className="px-4 py-3 text-gray-300">
                  {new Date(f.forecastDate).toLocaleDateString('en-GB', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </td>
                <td className="px-4 py-3 text-right text-solar-400">
                  {f.totalSolarKwh?.toFixed(1)}
                </td>
                <td className="px-4 py-3 text-right text-amber-400">
                  {f.totalLoadKwh?.toFixed(1)}
                </td>
                <td className="px-4 py-3 text-right text-emerald-400">
                  ₦{f.totalSavingsNaira?.toFixed(0)}
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    to={`/dashboard`}
                    className="text-xs text-gray-500 hover:text-solar-400 transition-colors"
                  >
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
