import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-500">
      <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}
