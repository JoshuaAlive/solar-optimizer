import { useState } from 'react';
import { forecasts as forecastsApi } from '../api/api';

interface ScheduleEntry {
  scheduleId: number;
  applianceId: number;
  hour: number;
  powerSource: string;
  isOverriddenByUser?: boolean;
  appliance?: { name: string; powerRatingWatts: number };
}

interface Props {
  schedule: ScheduleEntry[];
  loading: boolean;
  tariffNaira?: number;
}

const powerColors: Record<string, string> = {
  solar: 'bg-solar-500/20 text-solar-300 border-solar-500/30',
  battery: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  grid: 'bg-red-500/20 text-red-300 border-red-500/30',
  off: 'bg-gray-800 text-gray-600 border-gray-700',
};

const powerLabels: Record<string, string> = {
  solar: '☀️ Solar',
  battery: '🔋 Battery',
  grid: '⚡ Grid',
  off: '⚫ Off',
};

const powerCycle: Record<string, string> = {
  off: 'solar',
  solar: 'battery',
  battery: 'grid',
  grid: 'off',
};

const powerCostRate: Record<string, number> = {
  solar: 0,    // Free
  battery: 0,  // Stored solar (effectively free)
  grid: 1,     // Full tariff cost
  off: 0,      // No cost
};

export default function ScheduleGrid({ schedule, loading, tariffNaira = 225 }: Props) {
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [overriding, setOverriding] = useState<string | null>(null);

  // Confirmation dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    scheduleId: number;
    applianceName: string;
    powerKw: number;
    hour: number;
    currentSource: string;
    nextSource: string;
    currentCost: number;
    nextCost: number;
  } | null>(null);

  // Group by appliance and track scheduleIds
  const grouped: Record<
    number,
    { name: string; powerKw: number; slots: Record<number, { source: string; scheduleId: number; overridden: boolean }> }
  > = {};

  schedule.forEach((entry) => {
    const id = entry.applianceId;
    if (!grouped[id]) {
      grouped[id] = {
        name: entry.appliance?.name || `Appliance #${id}`,
        powerKw: (entry.appliance?.powerRatingWatts || 0) / 1000,
        slots: {},
      };
    }
    const displaySource = overrides[`${entry.scheduleId}`] || entry.powerSource;
    grouped[id].slots[entry.hour] = {
      source: displaySource,
      scheduleId: entry.scheduleId,
      overridden: !!entry.isOverriddenByUser || !!overrides[`${entry.scheduleId}`],
    };
  });

  const applianceIds = Object.keys(grouped).map(Number);
  const hours = Array.from({ length: 24 }, (_, i) => i);

  const handleCellClick = (scheduleId: number, currentSource: string, applianceName: string, powerKw: number, hour: number) => {
    const nextSource = powerCycle[currentSource] || 'off';

    // Calculate cost impact
    const currentCost = powerCostRate[currentSource] || 0;
    const nextCost = powerCostRate[nextSource] || 0;
    const costDiff = (nextCost - currentCost) * powerKw * tariffNaira;

    // Show confirmation dialog
    setConfirmDialog({
      scheduleId,
      applianceName,
      powerKw,
      hour,
      currentSource,
      nextSource,
      currentCost: currentCost * powerKw * tariffNaira,
      nextCost: nextCost * powerKw * tariffNaira,
    });
  };

  const handleConfirmOverride = async () => {
    if (!confirmDialog) return;
    const { scheduleId, nextSource } = confirmDialog;
    const key = `${scheduleId}`;

    setConfirmDialog(null);
    setOverrides((prev) => ({ ...prev, [key]: nextSource }));
    setOverriding(key);
    try {
      await forecastsApi.overrideSchedule(scheduleId, nextSource);
    } catch {
      setOverrides((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    } finally {
      setOverriding(null);
    }
  };

  const handleCancelOverride = () => {
    setConfirmDialog(null);
  };

  if (!loading && schedule.length === 0) {
    return (
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
          Appliance Schedule
        </h3>
        <div className="text-gray-600 text-sm text-center py-8">
          Run the pipeline to see the schedule
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 overflow-x-auto">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
          Appliance Schedule (24h) — Click cells to override
        </h3>

        {/* Legend */}
        <div className="flex flex-wrap gap-3 mb-4 text-xs">
          {Object.entries(powerLabels).map(([key, label]) => (
            <span key={key} className={`px-2 py-1 rounded border ${powerColors[key] || powerColors.off}`}>
              {label}
            </span>
          ))}
        </div>

        <div className="min-w-[600px]">
          <div className="flex border-b border-gray-800 pb-2 mb-2">
            <div className="w-32 shrink-0 text-xs font-medium text-gray-500">Appliance</div>
            <div className="flex flex-1 gap-0.5">
              {hours.map((h) => (
                <div key={h} className="flex-1 text-center text-[10px] font-medium text-gray-600">
                  {h}:00
                </div>
              ))}
            </div>
          </div>

          {applianceIds.map((id) => {
            const appliance = grouped[id];
            if (!appliance) return null;
            const name = appliance.name || `Appliance #${id}`;
            return (
              <div key={id} className="flex border-b border-gray-800/50 py-1.5">
                <div className="w-32 shrink-0 text-xs text-gray-400 truncate self-center">
                  {name}
                </div>
                <div className="flex flex-1 gap-0.5">
                  {hours.map((h) => {
                    const slot = appliance.slots[h];
                    const source = slot?.source || 'off';
                    const scheduleId = slot?.scheduleId;
                    const overridden = slot?.overridden;
                    const isOverriding = overriding === `${scheduleId}`;

                    return (
                      <button
                        key={h}
                        onClick={() => scheduleId && handleCellClick(scheduleId, source, name, appliance.powerKw, h)}
                        disabled={!scheduleId || isOverriding}
                        className={`flex-1 h-6 rounded-sm border ${powerColors[source] || powerColors.off} flex items-center justify-center transition-opacity ${overridden ? 'ring-1 ring-white/20' : ''} ${scheduleId ? 'cursor-pointer hover:opacity-70' : ''} ${isOverriding ? 'animate-pulse' : ''}`}
                        title={`${name} @ ${h}:00 — ${powerLabels[source]}${overridden ? ' (manual override)' : ''}`}
                      >
                        <span className="text-[8px] leading-none">
                          {source === 'off' ? '' : source === 'solar' ? '☀' : source === 'battery' ? '🔋' : '⚡'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 🟢 Cost Impact Confirmation Dialog */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/60" onClick={handleCancelOverride} />

          {/* Dialog */}
          <div className="relative bg-gray-900 border border-gray-700 rounded-xl p-6 w-full max-w-sm mx-4 shadow-2xl">
            <h3 className="text-lg font-semibold text-white mb-2">Confirm Override</h3>
            <p className="text-sm text-gray-400 mb-4">This will change the power source for this hour.</p>

            <div className="space-y-3 mb-5">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Appliance</span>
                <span className="text-white font-medium">{confirmDialog.applianceName}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Hour</span>
                <span className="text-white">{confirmDialog.hour}:00 — {confirmDialog.hour + 1}:00</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Power</span>
                <span className="text-white">{confirmDialog.powerKw.toFixed(2)} kW</span>
              </div>
              <div className="border-t border-gray-800 pt-3 flex justify-between text-sm">
                <span className="text-gray-500">Current</span>
                <span className={`font-medium ${confirmDialog.currentSource === 'grid' ? 'text-red-400' : 'text-solar-400'}`}>
                  {powerLabels[confirmDialog.currentSource]}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Change to</span>
                <span className={`font-medium ${confirmDialog.nextSource === 'grid' ? 'text-red-400' : 'text-solar-400'}`}>
                  {powerLabels[confirmDialog.nextSource]}
                </span>
              </div>

              {/* Cost Impact */}
              <div className="border-t border-gray-800 pt-3">
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-500">Current cost</span>
                  <span className="text-gray-300">₦{confirmDialog.currentCost.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-500">New cost</span>
                  <span className="text-gray-300">₦{confirmDialog.nextCost.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-base font-semibold">
                  <span className={`${confirmDialog.nextCost <= confirmDialog.currentCost ? 'text-solar-400' : 'text-red-400'}`}>
                    {confirmDialog.nextCost <= confirmDialog.currentCost ? '💵 Savings' : '⚠️ Cost Impact'}
                  </span>
                  <span className={confirmDialog.nextCost <= confirmDialog.currentCost ? 'text-solar-400' : 'text-red-400'}>
                    {confirmDialog.nextCost <= confirmDialog.currentCost ? '−' : '+'}
                    ₦{Math.abs(confirmDialog.nextCost - confirmDialog.currentCost).toFixed(2)}/hr
                  </span>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleCancelOverride}
                className="flex-1 bg-gray-800 hover:bg-gray-700 text-gray-300 font-medium rounded-lg px-4 py-2.5 text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmOverride}
                className="flex-1 bg-solar-500 hover:bg-solar-600 text-white font-medium rounded-lg px-4 py-2.5 text-sm transition-colors"
              >
                Apply Override
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
