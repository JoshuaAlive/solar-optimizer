import { Zap, Sun, Battery, CircleDollarSign } from 'lucide-react';

interface Props {
  forecast: any;
}

const cards = [
  {
    label: 'Battery Level',
    key: 'batteryLevel',
    icon: Battery,
    color: 'text-solar-400',
    bg: 'bg-solar-500/10',
    border: 'border-solar-500/20',
    suffix: '%',
    default: '--',
  },
  {
    label: 'Solar Generated Today',
    key: 'totalSolarKwh',
    icon: Sun,
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/20',
    suffix: ' kWh',
    default: '--',
  },
  {
    label: 'Total Load',
    key: 'totalLoadKwh',
    icon: Zap,
    color: 'text-blue-400',
    bg: 'bg-blue-500/10',
    border: 'border-blue-500/20',
    suffix: ' kWh',
    default: '--',
  },
  {
    label: 'Savings Today',
    key: 'totalSavingsNaira',
    icon: CircleDollarSign,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/20',
    prefix: '₦',
    suffix: '',
    default: '--',
  },
];

export default function SummaryCards({ forecast }: Props) {
  // Battery level is inside hourlyData, not a top-level field
  // Dynamically grab the battery percentage for the current real-world hour
  const currentHour = new Date().getHours();
  const batteryPct = forecast?.hourlyData
    ? forecast.hourlyData[currentHour]?.battery_pct
    : null;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        const value = card.key === 'batteryLevel'
          ? batteryPct
          : forecast
            ? forecast[card.key]
            : null;
        return (
          <div
            key={card.key}
            className={`${card.bg} ${card.border} border rounded-xl p-4 transition-colors`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                {card.label}
              </span>
              <Icon className={`w-4 h-4 ${card.color}`} />
            </div>
            <p className={`text-2xl font-bold ${card.color}`}>
              {value != null
                ? `${card.prefix || ''}${typeof value === 'number' ? value.toFixed(1) : value}${card.suffix}`
                : card.default}
            </p>
          </div>
        );
      })}
    </div>
  );
}
