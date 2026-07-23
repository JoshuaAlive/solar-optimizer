import { useState } from 'react';
import { Plus, Trash2, Loader2 } from 'lucide-react';

interface Appliance {
  applianceId: number;
  name: string;
  powerRatingWatts: number;
  priorityLevel: string;
  isDeferrable: boolean;
}

interface Props {
  appliances: Appliance[];
  onAdd: (data: any) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

export default function ApplianceList({ appliances, onAdd, onDelete }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: '',
    powerRatingWatts: '',
    priorityLevel: 'medium',
    isDeferrable: true,
  });
  const [adding, setAdding] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdding(true);
    try {
      await onAdd({
        name: form.name,
        powerRatingWatts: Number(form.powerRatingWatts),
        priorityLevel: form.priorityLevel,
        isDeferrable: form.isDeferrable,
      });
      setForm({ name: '', powerRatingWatts: '', priorityLevel: 'medium', isDeferrable: true });
      setShowForm(false);
    } finally {
      setAdding(false);
    }
  };

  const priorityColors: Record<string, string> = {
    critical: 'bg-red-500/10 text-red-400 border-red-500/20',
    high: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
    medium: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    low: 'bg-gray-700 text-gray-400 border-gray-600',
  };

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
          Appliances ({appliances.length})
        </h2>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-1.5 text-sm text-solar-400 hover:text-solar-300 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Appliance
        </button>
      </div>

      {/* Add form */}
      {showForm && (
        <form onSubmit={handleAdd} className="mb-4 p-4 bg-gray-800/50 rounded-lg border border-gray-700 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-solar-500"
                placeholder="e.g. Washing Machine"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Power (Watts)</label>
              <input
                type="number"
                required
                min={1}
                value={form.powerRatingWatts}
                onChange={(e) => setForm({ ...form, powerRatingWatts: e.target.value })}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-solar-500"
                placeholder="e.g. 1500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Priority</label>
              <select
                value={form.priorityLevel}
                onChange={(e) => setForm({ ...form, priorityLevel: e.target.value })}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-solar-500"
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Deferrable</label>
              <select
                value={form.isDeferrable ? 'true' : 'false'}
                onChange={(e) => setForm({ ...form, isDeferrable: e.target.value === 'true' })}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-solar-500"
              >
                <option value="true">Yes (can be shifted)</option>
                <option value="false">No (run on demand)</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={adding}
            className="flex items-center gap-1.5 bg-solar-500 hover:bg-solar-600 disabled:bg-solar-500/50 text-white text-sm font-medium rounded-lg px-4 py-2 transition-colors"
          >
            {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {adding ? 'Adding...' : 'Add Appliance'}
          </button>
        </form>
      )}

      {/* List */}
      {appliances.length === 0 ? (
        <div className="text-gray-600 text-sm text-center py-6">
          No appliances yet. Click "Add Appliance" to get started.
        </div>
      ) : (
        <div className="space-y-2">
          {appliances.map((app) => (
            <div
              key={app.applianceId}
              className="flex items-center justify-between p-3 bg-gray-800/30 rounded-lg border border-gray-800 hover:border-gray-700 transition-colors"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded border ${priorityColors[app.priorityLevel] || priorityColors.medium}`}
                >
                  {app.priorityLevel}
                </span>
                <div>
                  <p className="text-sm font-medium text-gray-200">{app.name}</p>
                  <p className="text-xs text-gray-500">
                    {app.powerRatingWatts} W &middot; {app.isDeferrable ? 'Deferrable' : 'On-demand'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => onDelete(app.applianceId)}
                className="p-1.5 text-gray-600 hover:text-red-400 transition-colors rounded-lg hover:bg-gray-700/50"
                title="Remove"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
