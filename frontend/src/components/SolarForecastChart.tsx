import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

interface Props {
  hourlyData: any[] | null;
}

export default function SolarForecastChart({ hourlyData }: Props) {
  const data =
    hourlyData?.map((h: any, i: number) => ({
      hour: `${i}:00`,
      solar: h?.solar_kw ?? h?.solar ?? 0,
      load: h?.load_kw ?? h?.load ?? 0,
    })) ?? [];

  if (data.length === 0) {
    return (
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
          Solar Forecast & Load
        </h3>
        <div className="h-64 flex items-center justify-center text-gray-600 text-sm">
          Run the pipeline to see forecast data
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
      <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
        Solar Forecast & Load
      </h3>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 5, left: -10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
            <XAxis
              dataKey="hour"
              tick={{ fill: '#6b7280', fontSize: 11 }}
              tickLine={false}
              interval={3}
            />
            <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} tickLine={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#111827',
                border: '1px solid #1f2937',
                borderRadius: '8px',
                color: '#f3f4f6',
              }}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="solar"
              stroke="#10b981"
              strokeWidth={2}
              dot={false}
              name="Solar (kW)"
            />
            <Line
              type="monotone"
              dataKey="load"
              stroke="#f59e0b"
              strokeWidth={2}
              dot={false}
              name="Load (kW)"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
