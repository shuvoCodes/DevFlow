import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useLang } from "../context/LanguageContext";
import { DevFlowLogo, SmritiSoudhoIllustration } from "../components/BangladeshArtwork";

export default function WelcomePage() {
  const navigate = useNavigate();
  const { lang, setLang, t } = useLang();

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#E7F5EA] via-[#F4FAF5] to-[#DDF0E1] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white/90 backdrop-blur rounded-3xl border border-[#D4E8D8] shadow-lg p-7 text-center relative overflow-hidden">
        <div className="flex justify-end mb-2">
          <div className="inline-flex items-center bg-[#E9F5EC] rounded-full p-0.5 text-xs border border-[#CFE6D4]">
            <button
              type="button"
              onClick={() => setLang("bn")}
              className={`px-2.5 py-0.5 rounded-full ${
                lang === "bn" ? "bg-[#0A6B38] text-white font-semibold" : "text-[#0A6B38]"
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLang("en")}
              className={`px-2.5 py-0.5 rounded-full ${
                lang === "en" ? "bg-[#0A6B38] text-white font-semibold" : "text-[#0A6B38]"
              }`}
            >
              EN
            </button>
          </div>
        </div>

        <div className="flex justify-center mb-3">
          <DevFlowLogo showTagline size="lg" />
        </div>

        <SmritiSoudhoIllustration className="w-full max-w-[300px] mx-auto my-3 rounded-2xl" />

        <h1 className="text-2xl font-bold text-[#0A6B38] whitespace-pre-line leading-snug mt-3">
          {t("heroSlogan")}
        </h1>
        <p className="text-xs text-slate-500 mt-1.5">{t("footerSlogan")} ❤️</p>

        <button
          type="button"
          onClick={() => navigate("/login")}
          className="mt-6 w-full py-3 rounded-full bg-[#0A6B38] hover:bg-[#07522B] text-white font-semibold text-base flex items-center justify-center gap-2 shadow-sm transition"
        >
          <span>{t("getStarted")}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
