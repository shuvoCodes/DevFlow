import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { PlusCircle, Send } from "lucide-react";
import { projectsApi, requirementsApi } from "../api/client";
import { useLang } from "../context/LanguageContext";

const REQUIREMENT_TYPES = [
  "Frontend",
  "Backend",
  "Database",
  "API",
  "Authentication",
  "Testing",
  "DevOps",
  "UI/UX",
  "Bug Fix",
];

export default function NewRequirementPage() {
  const { t } = useLang();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState(searchParams.get("project") || "");
  const [title, setTitle] = useState("");
  const [reqType, setReqType] = useState("Frontend");
  const [description, setDescription] = useState("");
  const [enableDeadline, setEnableDeadline] = useState(false);
  const [deadline, setDeadline] = useState("");
  const [enablePriority, setEnablePriority] = useState(true);
  const [priority, setPriority] = useState("Medium");
  const [criteriaText, setCriteriaText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    projectsApi.list().then((items) => {
      setProjects(items);
      if (!projectId && items.length > 0) {
        setProjectId(String(items[0].id));
      }
    });
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const criteria = criteriaText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((text) => ({ text, done: false }));

      await requirementsApi.create({
        project_id: Number(projectId),
        title: title.trim() || `${reqType} Requirement`,
        description,
        type: reqType,
        priority: enablePriority ? priority : "Medium",
        deadline: enableDeadline && deadline ? deadline : null,
        acceptance_criteria: criteria,
      });
      navigate(`/projects/${projectId}`);
    } catch (err) {
      setError(err.response?.data?.detail || "Could not create requirement.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="devflow-card p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2.5">
          <PlusCircle className="w-6 h-6 text-[#0A6B38]" />
          <h1 className="text-xl font-bold text-slate-800">{t("addNewRequirement")}</h1>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">{error}</div>
        )}

        {projects.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#F7FBF8] border border-[#DCECE0] text-center text-sm text-slate-600">
            No accessible projects found. Ask your Super Admin to create a project or grant you access.
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">{t("selectProject")}</label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCECE0] bg-white text-sm text-slate-800 outline-none focus:border-[#0A6B38]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">{t("requirementTitle")}</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. bKash Payment Webhook"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCECE0] bg-white text-sm outline-none focus:border-[#0A6B38]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">{t("requirementType")}</label>
            <div className="flex flex-wrap gap-2">
              {REQUIREMENT_TYPES.map((type) => (
                <label
                  key={type}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition ${
                    reqType === type
                      ? "bg-[#E9F5EC] border-[#0A6B38] text-[#0A6B38]"
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="reqType"
                    value={type}
                    checked={reqType === type}
                    onChange={() => setReqType(type)}
                    className="accent-[#0A6B38]"
                  />
                  <span>{type}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">{t("descriptionLabel")}</label>
            <textarea
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("descriptionPlaceholder")}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCECE0] bg-white text-sm outline-none focus:border-[#0A6B38]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Acceptance Criteria (one per line)
            </label>
            <textarea
              rows={2}
              value={criteriaText}
              onChange={(e) => setCriteriaText(e.target.value)}
              placeholder={"Validates payload\nReturns HTTP 200"}
              className="w-full px-3.5 py-2 rounded-xl border border-[#DCECE0] bg-white text-xs outline-none focus:border-[#0A6B38]"
            />
          </div>

          {/* Optional Info matching mobile mockup */}
          <div className="pt-2 border-t border-slate-100 space-y-2.5">
            <p className="text-xs font-bold text-slate-700">{t("additionalInfo")}</p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableDeadline}
                  onChange={(e) => setEnableDeadline(e.target.checked)}
                  className="rounded text-[#0A6B38] accent-[#0A6B38]"
                />
                <span>{t("setDeadline")}</span>
              </label>
              {enableDeadline && (
                <input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enablePriority}
                  onChange={(e) => setEnablePriority(e.target.checked)}
                  className="rounded text-[#0A6B38] accent-[#0A6B38]"
                />
                <span>{t("setPriority")}</span>
              </label>
              {enablePriority && (
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium bg-white"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#0A6B38] hover:bg-[#07522B] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span>{t("submitBtn")}</span>
          </button>
        </form>
        )}
      </div>
    </div>
  );
}
