export default function Logo({ compact = false, dark = false }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center shadow-sm shrink-0">
        {/* Modern shopping bag combined with a smart circuit/spark node */}
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M6 8.5C6 7.39543 6.89543 6.5 8 6.5H16C17.1046 6.5 18 7.39543 18 8.5V18.5C18 19.6046 17.1046 20.5 16 20.5H8C6.89543 20.5 6 19.6046 6 18.5V8.5Z"
            stroke="white"
            strokeWidth="1.8"
          />
          <path
            d="M9.5 6.5V5.5C9.5 4.11929 10.6193 3 12 3C13.3807 3 14.5 4.11929 14.5 5.5V6.5"
            stroke="white"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* Smart Tech Circuit / Spark inside bag */}
          <path
            d="M12 10.5V13.5M12 13.5L9.8 15.2M12 13.5L14.2 15.2"
            stroke="#A7F3D0"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <circle cx="12" cy="10.2" r="1.1" fill="white" />
          <circle cx="9.6" cy="15.4" r="1" fill="#A7F3D0" />
          <circle cx="14.4" cy="15.4" r="1" fill="#A7F3D0" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className={`font-bold text-lg tracking-tight ${dark ? 'text-white' : 'text-slate-900'}`}>
            Smart<span className="text-emerald-500">Dukaan</span>
          </div>
          <div className={`text-[11px] font-medium ${dark ? 'text-slate-300' : 'text-slate-500'}`}>
            Apni Dukaan, Ab Smart Dukaan!
          </div>
        </div>
      )}
    </div>
  );
}
