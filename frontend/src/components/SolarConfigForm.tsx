import { useState } from 'react';
import { Save, Loader2 } from 'lucide-react';

interface Props {
  initialData: any;
  onSave: (data: any) => Promise<void>;
}

export default function SolarConfigForm({ initialData, onSave }: Props) {
  const [form, setForm] = useState({
    panelWattage: initialData?.panelWattage ?? '',
    batteryCapacityKwh: initialData?.batteryCapacityKwh ?? '',
    city: initialData?.city ?? '',
    latitude: initialData?.latitude ?? '',
    longitude: initialData?.longitude ?? '',
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        panelWattage: Number(form.panelWattage),
        batteryCapacityKwh: Number(form.batteryCapacityKwh),
        city: form.city,
        latitude: Number(form.latitude) || 6.5244,
        longitude: Number(form.longitude) || 3.3792,
      });
    } finally {
      setSaving(false);
    }
  };

  const update = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
      <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
        Solar Configuration
      </h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Panel Wattage (W)</label>
            <input
              type="number"
              required
              min={100}
              value={form.panelWattage}
              onChange={(e) => update('panelWattage', e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-solar-500"
              placeholder="e.g. 3000"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Battery Capacity (kWh)</label>
            <input
              type="number"
              required
              min={1}
              value={form.batteryCapacityKwh}
              onChange={(e) => update('batteryCapacityKwh', e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-solar-500"
              placeholder="e.g. 10"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">City</label>
            <input
              type="text"
              required
              value={form.city}
              onChange={(e) => update('city', e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-solar-500"
              placeholder="e.g. Lagos"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Latitude</label>
              <input
                type="number"
                step="any"
                value={form.latitude}
                onChange={(e) => update('latitude', e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-solar-500"
                placeholder="6.5244"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Longitude</label>
              <input
                type="number"
                step="any"
                value={form.longitude}
                onChange={(e) => update('longitude', e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-solar-500"
                placeholder="3.3792"
              />
            </div>
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-2 bg-solar-500 hover:bg-solar-600 disabled:bg-solar-500/50 text-white text-sm font-medium rounded-lg px-4 py-2 transition-colors"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? 'Saving...' : 'Save Configuration'}
        </button>
      </form>
    </div>
  );
}
