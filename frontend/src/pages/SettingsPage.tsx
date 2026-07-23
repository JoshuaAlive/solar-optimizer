import { useState, useEffect } from 'react';
import { solarConfig as configApi, appliances as appliancesApi, userProfile } from '../api/api';
import SolarConfigForm from '../components/SolarConfigForm';
import ApplianceList from '../components/ApplianceList';
import { CheckCircle, Save, Loader2 } from 'lucide-react';

export default function SettingsPage() {
  const [config, setConfig] = useState<any>(null);
  const [appliances, setAppliances] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [tariff, setTariff] = useState<string>('');
  const [tariffSaving, setTariffSaving] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [configRes, appRes, profileRes] = await Promise.all([
        configApi.get(),
        appliancesApi.list(),
        userProfile.get(),
      ]);
      setConfig(configRes.data.data);
      setAppliances(appRes.data.data || []);
      setTariff(String(profileRes.data.data?.electricityTariffNaira || ''));
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSaveConfig = async (data: any) => {
    await configApi.upsert(data);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    await fetchData();
  };

  const handleAddAppliance = async (data: any) => {
    await appliancesApi.create(data);
    await fetchData();
  };

  const handleDeleteAppliance = async (id: number) => {
    await appliancesApi.remove(id);
    await fetchData();
  };

  const handleSaveTariff = async () => {
    const value = parseFloat(tariff);
    if (isNaN(value) || value < 0) return;
    setTariffSaving(true);
    try {
      await userProfile.updateTariff(value);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setTariffSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500">
        Loading...
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Settings</h1>
          <p className="text-sm text-gray-500 mt-0.5">Configure your solar setup and appliances</p>
        </div>
        {saved && (
          <div className="flex items-center gap-2 text-solar-400 text-sm font-medium">
            <CheckCircle className="w-4 h-4" />
            Saved
          </div>
        )}
      </div>

      <SolarConfigForm initialData={config} onSave={handleSaveConfig} />

      {/* Tariff Override */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
          Electricity Tariff
        </h2>
        <p className="text-xs text-gray-600 mb-3">
          Set your current electricity tariff rate (₦/kWh) from your DisCo. This determines your savings calculations.
        </p>
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 flex-1">
            <span className="text-gray-500 text-sm mr-1">₦</span>
            <input
              type="number"
              min={0}
              value={tariff}
              onChange={(e) => setTariff(e.target.value)}
              className="bg-transparent border-none outline-none text-sm text-white w-full"
              placeholder="e.g. 225"
            />
            <span className="text-gray-500 text-sm">/kWh</span>
          </div>
          <button
            onClick={handleSaveTariff}
            disabled={tariffSaving}
            className="flex items-center gap-1.5 bg-solar-500 hover:bg-solar-600 disabled:bg-solar-500/50 text-white text-sm font-medium rounded-lg px-4 py-2 transition-colors"
          >
            {tariffSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {tariffSaving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      <ApplianceList
        appliances={appliances}
        onAdd={handleAddAppliance}
        onDelete={handleDeleteAppliance}
      />
    </div>
  );
}
