import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, ApiError, type OnboardingSubmission } from "../../api";
import { Card } from "../../components/Card";
import { QueryState } from "../../components/QueryState";

const STEP_LABELS = ["1. Business", "2. Director KYC", "3. Bank account", "4. Review"];
const INDUSTRIES = ["Textile", "Electronics", "Pharmaceuticals", "Chemicals", "Handicrafts", "Agriculture", "Other"];

const REQUIRED_BY_STEP: (keyof OnboardingSubmission)[][] = [
  ["companyName", "gstin", "iec", "city", "industry"],
  ["directorName", "directorPan"],
  ["bankAccountNo", "ifsc", "bankName"],
  [],
];

function emptyForm(): OnboardingSubmission {
  return {
    companyName: "",
    gstin: "",
    iec: "",
    msmeUdyam: "",
    city: "",
    industry: "",
    directorName: "",
    directorPan: "",
    bankAccountNo: "",
    ifsc: "",
    bankName: "",
  };
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-gray-700">{label}</label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
      />
    </div>
  );
}

export function Onboarding() {
  const queryClient = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["dashboard"], queryFn: api.getDashboard });
  const [view, setView] = useState<"walkthrough" | "summary">("walkthrough");
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<OnboardingSubmission>(emptyForm());
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [justOnboarded, setJustOnboarded] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (payload: OnboardingSubmission) => api.submitOnboarding(payload),
    onSuccess: (exporter) => {
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setSubmitError(null);
      setJustOnboarded(exporter.companyName);
      setForm(emptyForm());
      setStep(0);
      setView("summary");
    },
    onError: (err: unknown) => {
      setSubmitError(err instanceof ApiError ? err.message : "Could not save onboarding details.");
    },
  });

  function update<K extends keyof OnboardingSubmission>(key: K, value: OnboardingSubmission[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function stepComplete(i: number): boolean {
    return REQUIRED_BY_STEP[i]!.every((key) => form[key].trim().length > 0);
  }

  const canSubmit = REQUIRED_BY_STEP.flat().every((key) => form[key].trim().length > 0);

  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Onboarding</h1>
        <p className="text-sm text-gray-500">Set up your export workspace</p>
      </div>

      <QueryState isLoading={isLoading} error={error} onRetry={refetch}>
        {data && (
          <>
            <p className="text-sm text-gray-600">
              Each submission onboards a brand-new exporter with their own virtual SGD account (PRD F1-F2) — it
              becomes the active exporter across your dashboard, orders, and admin. Demo KYC/bank checks are stubs;
              no real verification happens.
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setView("walkthrough")}
                className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                  view === "walkthrough" ? "bg-primary text-white" : "border border-gray-300 text-gray-700"
                }`}
              >
                Onboard a new exporter
              </button>
              <button
                type="button"
                onClick={() => setView("summary")}
                className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                  view === "summary" ? "bg-primary text-white" : "border border-gray-300 text-gray-700"
                }`}
              >
                Active exporter
              </button>
            </div>

            {view === "walkthrough" ? (
              <>
                <div className="flex flex-wrap gap-2">
                  {STEP_LABELS.map((label, i) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setStep(i)}
                      className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                        step === i ? "bg-primary text-white" : "bg-primary/10 text-gray-800"
                      }`}
                    >
                      {label}
                      {stepComplete(i) && step !== i ? " ✓" : ""}
                    </button>
                  ))}
                </div>

                <Card>
                  {step === 0 && (
                    <div className="space-y-4">
                      <Field label="Company name" value={form.companyName} onChange={(v) => update("companyName", v)} />
                      <Field label="GSTIN" value={form.gstin} onChange={(v) => update("gstin", v.toUpperCase())} />
                      <Field
                        label="IEC (Import Export Code)"
                        value={form.iec}
                        onChange={(v) => update("iec", v.toUpperCase())}
                      />
                      <Field
                        label="MSME Udyam (optional)"
                        value={form.msmeUdyam}
                        onChange={(v) => update("msmeUdyam", v)}
                      />
                      <Field label="City" value={form.city} onChange={(v) => update("city", v)} />
                      <div>
                        <label className="mb-1 block text-sm font-medium text-gray-700">Industry</label>
                        <select
                          value={form.industry}
                          onChange={(e) => update("industry", e.target.value)}
                          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                        >
                          <option value="">Select an industry</option>
                          {INDUSTRIES.map((industry) => (
                            <option key={industry} value={industry}>
                              {industry}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {step === 1 && (
                    <div className="space-y-4">
                      <Field
                        label="Director / promoter name"
                        value={form.directorName}
                        onChange={(v) => update("directorName", v)}
                      />
                      <Field
                        label="PAN"
                        value={form.directorPan}
                        onChange={(v) => update("directorPan", v.toUpperCase())}
                        placeholder="AAAPM1234A"
                      />
                      <label className="flex items-center gap-2 text-sm text-gray-700">
                        <input type="checkbox" checked readOnly disabled />
                        Aadhaar OTP verified (demo stub)
                      </label>
                    </div>
                  )}

                  {step === 2 && (
                    <div className="space-y-4">
                      <Field
                        label="INR current account number"
                        value={form.bankAccountNo}
                        onChange={(v) => update("bankAccountNo", v)}
                      />
                      <Field label="IFSC" value={form.ifsc} onChange={(v) => update("ifsc", v.toUpperCase())} />
                      <Field label="Bank name" value={form.bankName} onChange={(v) => update("bankName", v)} />
                      <p className="text-sm text-gray-500">Penny-drop verification runs as a demo stub on save.</p>
                    </div>
                  )}

                  {step === 3 && (
                    <div className="space-y-3 text-sm text-gray-700">
                      <p>
                        <span className="text-gray-400">Company: </span>
                        <span className="font-medium text-gray-900">{form.companyName || "—"}</span>
                      </p>
                      <p>
                        <span className="text-gray-400">GSTIN / IEC: </span>
                        <span className="font-medium text-gray-900">
                          {form.gstin || "—"} / {form.iec || "—"}
                        </span>
                      </p>
                      <p>
                        <span className="text-gray-400">Director / PAN: </span>
                        <span className="font-medium text-gray-900">
                          {form.directorName || "—"} / {form.directorPan || "—"}
                        </span>
                      </p>
                      <p>
                        <span className="text-gray-400">INR account: </span>
                        <span className="font-medium text-gray-900">
                          {form.bankAccountNo || "—"} ({form.ifsc || "—"})
                        </span>
                      </p>
                      {!canSubmit && (
                        <p className="text-amber-600">Fill in every required field on the earlier steps first.</p>
                      )}
                      {submitError && <p className="text-red-600">{submitError}</p>}
                      <p className="pt-2 font-medium text-primary">
                        Submitting creates this as a new exporter and provisions a brand-new virtual SGD account for
                        them — it becomes the active exporter across your dashboard, orders, and documents.
                      </p>
                    </div>
                  )}

                  <div className="mt-6 flex items-center justify-between border-t border-gray-100 pt-4">
                    <button
                      type="button"
                      onClick={() => setStep((s) => Math.max(0, s - 1))}
                      disabled={step === 0}
                      className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 disabled:opacity-40"
                    >
                      Back
                    </button>
                    {step < 3 ? (
                      <button
                        type="button"
                        onClick={() => setStep((s) => Math.min(3, s + 1))}
                        className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white"
                      >
                        Next step
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSubmitError(null);
                          mutation.mutate(form);
                        }}
                        disabled={!canSubmit || mutation.isPending}
                        className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
                      >
                        {mutation.isPending ? "Onboarding…" : "Complete onboarding"}
                      </button>
                    )}
                  </div>
                </Card>
              </>
            ) : (
              <Card className="border-primary/30 bg-primary/5">
                {justOnboarded && (
                  <p className="mb-3 font-medium text-green-600">
                    Onboarded — {justOnboarded} is now the active exporter, with its own new virtual SGD account
                    linked below.
                  </p>
                )}
                <p className="mb-2 font-semibold text-primary">Status: {data.exporter.kycStatus}</p>
                <div className="space-y-2 text-sm text-gray-700">
                  <p>
                    <span className="text-gray-400">Company: </span>
                    <span className="font-medium text-gray-900">{data.exporter.companyName}</span>
                  </p>
                  <p>
                    <span className="text-gray-400">GSTIN / IEC: </span>
                    <span className="font-medium text-gray-900">
                      {data.exporter.gstin} / {data.exporter.iec}
                    </span>
                  </p>
                  <p>
                    <span className="text-gray-400">Director / PAN: </span>
                    <span className="font-medium text-gray-900">
                      {data.exporter.directorName} / {data.exporter.directorPan}
                    </span>
                  </p>
                  <p>
                    <span className="text-gray-400">INR account: </span>
                    <span className="font-medium text-gray-900">
                      {data.exporter.bankAccountNo} ({data.exporter.ifsc})
                    </span>
                  </p>
                  <p>
                    <span className="text-gray-400">Virtual SGD account: </span>
                    <span className="font-medium text-gray-900">
                      {data.virtualAccount ? data.virtualAccount.accountNo : "—"}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setView("walkthrough")}
                  className="mt-4 text-sm font-medium text-primary hover:underline"
                >
                  Onboard another exporter →
                </button>
              </Card>
            )}

            <Card>
              <h2 className="mb-3 font-semibold text-gray-900">Virtual SGD account</h2>
              <p className="mb-3 text-sm text-gray-500">
                Onboarding is what provisions this — not server startup — and it's unique to this exporter (PRD
                F2.1): each new exporter gets their own account, never a shared or reused one.
              </p>
              {data.virtualAccount && (
                <div className="rounded-lg border border-primary bg-primary/10 px-3 py-2 text-sm font-medium text-primary">
                  {data.virtualAccount.accountNo} · {data.virtualAccount.bankName} · {data.virtualAccount.swift}
                </div>
              )}
            </Card>
          </>
        )}
      </QueryState>
    </div>
  );
}
