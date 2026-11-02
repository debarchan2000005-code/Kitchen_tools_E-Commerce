import { useCallback, useEffect, useMemo, useState } from "react";
import { getSettings, updateSettings, uploadPaymentQR, changeAdminPassword } from "../../lib/settings";
import { supabaseAdmin } from "../../lib/supabaseAdmin";
import { errorMessage } from "../../lib/adminData";
import { ImageField, useImageDraft } from "../components/ImageField";
import {
  Button, Card, ErrorState, Field, InlineMessage, PageHeader, Spinner, TextArea, TextInput, Toggle, cx, useToast,
} from "../ui";

/* ------------------------------------------------------------------ *
 * Settings = genuine, working configuration only.
 *
 * Every field below is read somewhere: by the storefront (footer, About,
 * policy pages, payment page), by invoices, or by the admin itself (stock
 * threshold). Fields that nothing reads (tax, notifications, language/date
 * formats, shipping charge, store-open toggle, brand colour ...) were removed
 * from this screen. Their database columns are untouched.
 * ------------------------------------------------------------------ */

type FieldType = "text" | "email" | "phone" | "url" | "number" | "textarea" | "toggle";
interface FieldConfig {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  hint?: string;
  min?: number;
  max?: number;
  full?: boolean;
  placeholder?: string;
}
interface SectionConfig {
  key: string;
  title: string;
  description: string;
  fields: FieldConfig[];
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+]?[\d\s()-]{7,18}$/;

function validate(field: FieldConfig, value: unknown): string | null {
  if (field.type === "toggle") return null;
  const str = value === null || value === undefined ? "" : String(value).trim();
  if (field.required && !str) return `${field.label} is required.`;
  if (!str) return null;
  if (field.type === "email" && !EMAIL_RE.test(str)) return "Enter a valid email address.";
  if (field.type === "phone" && !PHONE_RE.test(str)) return "Enter a valid phone number.";
  if (field.type === "url" && !/^https?:\/\/\S+\.\S+/i.test(str)) return "Enter a full link starting with https://";
  if (field.type === "number") {
    const n = Number(str);
    if (!Number.isFinite(n)) return `${field.label} must be a number.`;
    if (field.min !== undefined && n < field.min) return `${field.label} can’t be less than ${field.min}.`;
    if (field.max !== undefined && n > field.max) return `${field.label} can’t be more than ${field.max}.`;
  }
  return null;
}

const WEBSITE: SectionConfig[] = [
  {
    key: "identity",
    title: "Store identity",
    description: "Your name and contact details. Shown in the footer, About page and on invoices.",
    fields: [
      { key: "store_name", label: "Store name", type: "text", required: true },
      { key: "store_email", label: "Business email", type: "email", required: true },
      { key: "phone_1", label: "Phone number", type: "phone" },
      { key: "address", label: "Address", type: "textarea", full: true },
      { key: "business_city", label: "City", type: "text", hint: "Printed on invoices." },
      { key: "business_state", label: "State", type: "text" },
      { key: "business_pincode", label: "PIN code", type: "text" },
      { key: "business_country", label: "Country", type: "text" },
    ],
  },
  {
    key: "footer",
    title: "Footer",
    description: "The text and social links at the bottom of every page. Leave a link empty to hide its icon.",
    fields: [
      { key: "footer_description", label: "Footer description", type: "textarea", full: true },
      { key: "footer_facebook", label: "Facebook link", type: "url", placeholder: "https://facebook.com/…" },
      { key: "footer_instagram", label: "Instagram link", type: "url", placeholder: "https://instagram.com/…" },
      { key: "footer_twitter", label: "Twitter / X link", type: "url", placeholder: "https://x.com/…" },
      { key: "footer_youtube", label: "YouTube link", type: "url", placeholder: "https://youtube.com/…" },
      { key: "developer_name", label: "Developer credit: name", type: "text" },
      { key: "developer_phone", label: "Developer credit: phone", type: "phone" },
      { key: "developer_email", label: "Developer credit: email", type: "email" },
    ],
  },
  {
    key: "policies",
    title: "Policy pages",
    description: "The full text of the pages customers open from the footer.",
    fields: [
      { key: "shipping_policy", label: "Shipping policy", type: "textarea", full: true },
      { key: "returns_policy", label: "Returns and refunds", type: "textarea", full: true },
      { key: "terms_conditions", label: "Terms and conditions", type: "textarea", full: true },
      { key: "privacy_policy", label: "Privacy policy", type: "textarea", full: true },
    ],
  },
];

const PAYMENTS: SectionConfig = {
  key: "payments",
  title: "UPI payment details",
  description: "Shown to customers on the payment page after they choose online payment.",
  fields: [
    { key: "upi_id", label: "UPI ID", type: "text", placeholder: "name@bank" },
    { key: "phonepe_number", label: "Payment phone number", type: "phone", hint: "Shown as the PhonePe / UPI number." },
  ],
};

const RULES: SectionConfig = {
  key: "rules",
  title: "Stock and cancellation rules",
  description: "Thresholds and rules that apply across the store.",
  fields: [
    { key: "low_stock_threshold", label: "Low-stock threshold (units)", type: "number", min: 0, hint: "Products at or below this are flagged on the Dashboard and in Products." },
    { key: "allow_customer_cancellation", label: "Allow customers to cancel their orders", type: "toggle" },
    { key: "cancellation_window_hours", label: "Cancellation window (hours)", type: "number", min: 0, max: 720 },
  ],
};

function SettingsSection({
  config,
  settings,
  onSaved,
  extra,
  extraDirty,
  beforeSave,
  afterSave,
}: {
  config: SectionConfig;
  settings: Record<string, any>;
  onSaved: (patch: Record<string, any>) => void;
  extra?: React.ReactNode;
  extraDirty?: boolean;
  /** Return extra columns to write (e.g. a freshly uploaded image URL). */
  beforeSave?: () => Promise<Record<string, any>>;
  afterSave?: (ok: boolean) => Promise<void>;
}) {
  const toast = useToast();
  // Only fields whose column exists in the settings row are shown, so a save can never fail on a missing column.
  const fields = useMemo(() => config.fields.filter((f) => f.key in settings), [config.fields, settings]);
  const [draft, setDraft] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const reset = useCallback(() => {
    setDraft(Object.fromEntries(fields.map((f) => [f.key, settings[f.key]])));
    setShowErrors(false);
    setFormError(null);
  }, [fields, settings]);
  useEffect(reset, [reset]);

  if (fields.length === 0 && !extra) return null;

  const errors = Object.fromEntries(fields.map((f) => [f.key, validate(f, draft[f.key])]));
  const fieldsDirty = fields.some((f) => String(draft[f.key] ?? "") !== String(settings[f.key] ?? ""));
  const dirty = fieldsDirty || !!extraDirty;

  async function save() {
    setShowErrors(true);
    if (Object.values(errors).some(Boolean)) {
      setFormError("Fix the highlighted fields, then save again.");
      return;
    }
    setFormError(null);
    setSaving(true);
    let ok = false;
    try {
      const extraCols = beforeSave ? await beforeSave() : {};
      const payload: Record<string, any> = { id: settings.id, ...extraCols };
      fields.forEach((f) => {
        const v = draft[f.key];
        payload[f.key] =
          f.type === "number" ? (v === "" || v === null || v === undefined ? null : Number(v)) : f.type === "toggle" ? !!v : typeof v === "string" ? v.trim() : v;
      });
      const rows = await updateSettings(payload, supabaseAdmin);
      if (!rows || rows.length === 0) throw new Error("Nothing was saved (the row wasn’t found, or you don’t have permission).");
      onSaved(payload);
      ok = true;
      toast.success(`${config.title} saved.`);
    } catch (e) {
      setFormError(`Couldn’t save. ${errorMessage(e)}`);
    } finally {
      if (afterSave) await afterSave(ok);
      setSaving(false);
    }
  }

  return (
    <Card>
      <div className="mb-4">
        <h2 className="text-base font-semibold text-gray-900">{config.title}</h2>
        <p className="text-sm text-gray-500 mt-0.5">{config.description}</p>
      </div>
      {formError && <div className="mb-4"><InlineMessage tone="error">{formError}</InlineMessage></div>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {fields.map((f) => {
          const id = `set-${f.key}`;
          const err = showErrors ? errors[f.key] : null;
          if (f.type === "toggle") {
            return (
              <div key={f.key} className="sm:col-span-2 flex items-center justify-between gap-4 rounded-lg border border-gray-200 px-4 py-3">
                <label htmlFor={id} className="text-sm font-medium text-gray-800">{f.label}</label>
                <Toggle on={!!draft[f.key]} label={f.label} onChange={(v) => setDraft((d) => ({ ...d, [f.key]: v }))} />
              </div>
            );
          }
          return (
            <Field key={f.key} label={f.label} htmlFor={id} required={f.required} error={err} hint={f.hint} className={f.full ? "sm:col-span-2" : ""}>
              {f.type === "textarea" ? (
                <TextArea id={id} rows={f.key.endsWith("_policy") || f.key === "terms_conditions" ? 7 : 3} value={draft[f.key] ?? ""} invalid={!!err} onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))} />
              ) : (
                <TextInput id={id} type={f.type === "number" ? "number" : f.type === "email" ? "email" : "text"} min={f.min} max={f.max} placeholder={f.placeholder} value={draft[f.key] ?? ""} invalid={!!err} onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))} />
              )}
            </Field>
          );
        })}
      </div>
      {extra && <div className="mt-6 pt-5 border-t border-gray-200">{extra}</div>}
      <div className="flex items-center gap-2 mt-6">
        <Button variant="success" onClick={save} loading={saving} disabled={!dirty}>Save changes</Button>
        <Button variant="secondary" onClick={reset} disabled={!dirty || saving}>Discard</Button>
        {dirty && <span className="text-xs text-amber-700 ml-1">Unsaved changes</span>}
      </div>
    </Card>
  );
}

function PaymentsSection({ settings, onSaved }: { settings: Record<string, any>; onSaved: (p: Record<string, any>) => void }) {
  const qr = useImageDraft(settings.payment_qr);
  // The QR is saved together with the other payment details.
  let finisher: (() => Promise<void>) | null = null;
  let abandoner: (() => Promise<void>) | null = null;
  return (
    <SettingsSection
      config={PAYMENTS}
      settings={settings}
      onSaved={onSaved}
      extraDirty={qr.dirty}
      beforeSave={async () => {
        const c = await qr.commit((b) => uploadPaymentQR(b, supabaseAdmin));
        finisher = c.finish;
        abandoner = c.abandonUpload;
        return "payment_qr" in settings || qr.dirty ? { payment_qr: c.url } : {};
      }}
      afterSave={async (ok) => {
        if (ok && finisher) await finisher();
        else if (!ok && abandoner) await abandoner();
      }}
      extra={
        "payment_qr" in settings ? (
          <ImageField
            label="Payment QR code"
            value={qr.preview}
            onPick={qr.pick}
            onRemove={qr.remove}
            aspect={1}
            aspectOptions={[{ label: "Square", value: 1 }, { label: "Original", value: null }]}
            outputType="png"
            maxSize={900}
            fit="contain"
            pending={qr.dirty}
            hint="Saved as a lossless PNG so it stays scannable."
            deleteMessage="Customers will see no QR code on the payment page until you upload a new one."
          />
        ) : undefined
      }
    />
  );
}

function SecuritySection() {
  const toast = useToast();
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (pw.length < 8) return setError("Use at least 8 characters.");
    if (pw !== confirm) return setError("The two passwords don’t match.");
    setError(null);
    setSaving(true);
    try {
      await changeAdminPassword(pw, supabaseAdmin);
      setPw("");
      setConfirm("");
      toast.success("Your password was changed.");
    } catch (e) {
      setError(`Couldn’t change the password. ${errorMessage(e)}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <div className="mb-4">
        <h2 className="text-base font-semibold text-gray-900">Change your password</h2>
        <p className="text-sm text-gray-500 mt-0.5">Applies to the admin account you are signed in with.</p>
      </div>
      {error && <div className="mb-4"><InlineMessage tone="error">{error}</InlineMessage></div>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
        <Field label="New password" htmlFor="pw-new"><TextInput id="pw-new" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        <Field label="Confirm new password" htmlFor="pw-confirm"><TextInput id="pw-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
      </div>
      <div className="mt-5"><Button variant="success" onClick={submit} loading={saving} disabled={!pw || !confirm}>Update password</Button></div>
    </Card>
  );
}

const TABS = [
  { key: "website", label: "Website" },
  { key: "payments", label: "Payments" },
  { key: "rules", label: "Store rules" },
  { key: "security", label: "Security" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

export function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, any> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>("website");

  const load = useCallback(async () => {
    setError(null);
    try {
      setSettings(await getSettings(supabaseAdmin));
    } catch (e) {
      setError(errorMessage(e, "Failed to load settings."));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const merge = (patch: Record<string, any>) => setSettings((s) => ({ ...(s ?? {}), ...patch }));

  return (
    <div className="max-w-4xl">
      <PageHeader title="Settings" description="Website content and the few global options that change how the store behaves." />
      <nav className="mb-5 flex gap-1 border-b border-gray-200 overflow-x-auto" aria-label="Settings sections">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            aria-current={tab === t.key ? "page" : undefined}
            className={cx("px-4 py-2.5 text-sm font-medium border-b-2 -mb-px whitespace-nowrap transition-colors", tab === t.key ? "border-blue-600 text-blue-700" : "border-transparent text-gray-500 hover:text-gray-800")}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === "security" ? (
        <SecuritySection />
      ) : error ? (
        <Card><ErrorState message={error} onRetry={load} /></Card>
      ) : !settings ? (
        <Spinner label="Loading settings…" />
      ) : (
        <div className="space-y-5">
          {tab === "website" && WEBSITE.map((c) => <SettingsSection key={c.key} config={c} settings={settings} onSaved={merge} />)}
          {tab === "payments" && <PaymentsSection settings={settings} onSaved={merge} />}
          {tab === "rules" && <SettingsSection config={RULES} settings={settings} onSaved={merge} />}
        </div>
      )}
    </div>
  );
}
