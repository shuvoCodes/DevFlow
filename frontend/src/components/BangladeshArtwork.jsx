import React from "react";

export function DevFlowLogo({ dark = false, showTagline = false, size = "md" }) {
  const textColor = dark ? "text-white" : "text-[#0A6B38]";
  const subColor = dark ? "text-emerald-100" : "text-[#14532D]";
  const iconSize = size === "lg" ? "w-11 h-11" : "w-8 h-8";
  const titleSize = size === "lg" ? "text-3xl" : "text-xl";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconSize} rounded-xl flex items-center justify-center font-bold tracking-tight ${
          dark ? "bg-white/15 text-white border border-white/25" : "bg-[#E9F5EC] text-[#0A6B38] border border-[#CFE6D4]"
        }`}
      >
        <span className="font-mono text-sm">&lt;/&gt;</span>
      </div>
      <div className="leading-tight">
        <div className={`${titleSize} font-bold tracking-tight ${textColor}`}>DevFlow</div>
        {showTagline && (
          <div className={`text-[11px] font-medium ${subColor}`}>Build • Collaborate • Grow</div>
        )}
      </div>
    </div>
  );
}

export function SmritiSoudhoIllustration({ className = "" }) {
  return (
    <svg
      viewBox="0 0 360 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Subtle birds */}
      <path d="M58 46c4-3 8-3 11 0 3-3 7-3 11 0" stroke="#4D7C5D" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M272 52c3-2.5 6-2.5 9 0 3-2.5 6-2.5 9 0" stroke="#4D7C5D" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M294 36c2.5-2 5-2 7.5 0 2.5-2 5-2 7.5 0" stroke="#4D7C5D" strokeWidth="1.3" strokeLinecap="round" />

      {/* Crimson Bangladesh Sun */}
      <circle cx="180" cy="88" r="44" fill="#E12D39" />

      {/* Soft distant hills */}
      <path d="M0 175 Q80 140 165 168 T360 162 L360 220 L0 220 Z" fill="#C7E4CC" />
      <path d="M0 185 Q110 158 210 180 T360 174 L360 220 L0 220 Z" fill="#9ED1AA" />

      {/* Left & Right Trees */}
      <g fill="#2F855A">
        <circle cx="38" cy="158" r="18" />
        <circle cx="56" cy="166" r="14" />
        <circle cx="22" cy="168" r="13" />
        <circle cx="322" cy="156" r="19" />
        <circle cx="302" cy="165" r="14" />
        <circle cx="342" cy="168" r="14" />
      </g>
      <g fill="#1F6A43">
        <rect x="36" y="168" width="4" height="16" rx="2" />
        <rect x="320" y="166" width="4" height="18" rx="2" />
      </g>

      {/* Jatiyo Smriti Soudho (National Martyrs' Memorial) */}
      <g stroke="#1F3B2C" strokeWidth="1.2">
        <polygon points="180,26 112,174 248,174" fill="#F1F5F3" />
        <polygon points="180,26 146,174 214,174" fill="#DCE6E0" />
        <polygon points="180,26 168,174 192,174" fill="#FFFFFF" />
        <polygon points="180,52 126,174 146,174" fill="#E3ECE7" />
        <polygon points="180,52 214,174 234,174" fill="#CBDAD2" />
        <polygon points="180,76 100,174 116,174" fill="#D5E3DC" />
        <polygon points="180,76 244,174 260,174" fill="#B8CCC2" />
        <line x1="180" y1="26" x2="180" y2="174" stroke="#334E40" strokeWidth="1.5" />
      </g>

      {/* Foreground green lawn & pathway */}
      <path d="M0 174 H360 V220 H0 Z" fill="#1D7A46" />
      <path d="M162 174 L140 220 H220 L198 174 Z" fill="#D9ECE0" opacity="0.85" />
      <rect x="92" y="172" width="176" height="5" rx="2.5" fill="#14532D" />
    </svg>
  );
}

export function DashboardSkylineWatermark() {
  return (
    <div className="pointer-events-none fixed bottom-0 right-0 left-0 lg:left-64 overflow-hidden opacity-30 z-0">
      <svg viewBox="0 0 1200 120" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-24 object-cover">
        <path d="M0 95 Q240 55 520 88 T1200 72 V120 H0 Z" fill="#B7DEC0" />
        <path d="M0 105 Q360 72 780 98 T1200 88 V120 H0 Z" fill="#89C999" />
        {/* Subtle memorial silhouette on bottom right */}
        <polygon points="1060,25 1018,105 1102,105" fill="#5AAE73" />
        <polygon points="1060,25 1044,105 1076,105" fill="#7DC690" />
        <circle cx="965" cy="94" r="14" fill="#6BBF82" />
        <circle cx="984" cy="98" r="11" fill="#5AAE73" />
      </svg>
    </div>
  );
}
