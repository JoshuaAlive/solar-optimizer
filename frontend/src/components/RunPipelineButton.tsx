import { Loader2 } from 'lucide-react';

interface Props {
  loading: boolean;
  onClick: () => void;
}

export default function RunPipelineButton({ loading, onClick }: Props) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className="w-full flex items-center justify-center gap-3 bg-solar-500 hover:bg-solar-600 disabled:bg-solar-500/40 text-white font-semibold rounded-xl px-6 py-4 text-lg transition-all shadow-lg shadow-solar-500/20 hover:shadow-solar-500/30 disabled:shadow-none"
    >
      {loading ? (
        <>
          <Loader2 className="w-6 h-6 animate-spin" />
          Running Pipeline...
        </>
      ) : (
        <>
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          Run Pipeline Now
        </>
      )}
    </button>
  );
}
