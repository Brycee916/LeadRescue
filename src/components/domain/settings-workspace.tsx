"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Phone,
  MessageSquareText,
  Users,
  AlertTriangle,
  Lock,
  Check,
  Download,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, NativeSelect, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { renderServiceFollowupTemplate } from "@/modules/consent/rules";
import { formatPhoneDisplay } from "@/lib/phone";
import type { RuntimeSafetyConfig } from "@/lib/env";
import type {
  BusinessHourRecord,
  BusinessPhoneSettingsRecord,
  BusinessRecord,
  IntegrationHealthState,
  MembershipRole,
} from "@/types/domain";

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

interface SettingsWorkspaceProps {
  business: BusinessRecord;
  phoneSettings: BusinessPhoneSettingsRecord | null;
  hours: BusinessHourRecord[];
  members: Array<{
    id: string;
    user_id: string;
    role: string;
    full_name: string | null;
    email: string | null;
    created_at: string;
  }>;
  suppressedContactsCount: number;
  runtimeSafety: RuntimeSafetyConfig;
  healthState: IntegrationHealthState;
  viewerRole: MembershipRole;
}

export function SettingsWorkspace({
  business,
  phoneSettings,
  hours,
  members,
  suppressedContactsCount,
  runtimeSafety,
  healthState,
  viewerRole,
}: SettingsWorkspaceProps) {
  const router = useRouter();
  const isAdmin = viewerRole === "owner" || viewerRole === "admin";
  const [tab, setTab] = React.useState<"business" | "phone" | "messaging" | "team">("business");

  // Business Profile state
  const [bizName, setBizName] = React.useState(business.name);
  const [category, setCategory] = React.useState(business.category);
  const [website, setWebsite] = React.useState(business.website || "");
  const [timezone, setTimezone] = React.useState(business.timezone);
  const [serviceArea, setServiceArea] = React.useState(business.service_area || "");
  const [ownerEmail, setOwnerEmail] = React.useState(business.owner_email || "");
  const [hourState, setHourState] = React.useState(() =>
    Array.from({ length: 7 }).map((_, weekday) => {
      const found = hours.find((h) => h.weekday === weekday);
      return {
        weekday,
        opensAt: found?.opens_at?.slice(0, 5) || "08:00",
        closesAt: found?.closes_at?.slice(0, 5) || "17:00",
        isClosed: found?.is_closed ?? weekday === 0,
      };
    })
  );

  // Phone setup state
  const [trackingNumber, setTrackingNumber] = React.useState(
    phoneSettings?.tracking_phone_number || ""
  );
  const [newDestinationPhone, setNewDestinationPhone] = React.useState("");
  const [ringTimeout, setRingTimeout] = React.useState(
    String(phoneSettings?.ring_timeout_seconds ?? 20)
  );
  const [consentPromptText, setConsentPromptText] = React.useState(
    phoneSettings?.consent_prompt_text || ""
  );

  // Messaging state
  const [displayName, setDisplayName] = React.useState(
    business.display_name || business.name
  );
  const [messageTemplate, setMessageTemplate] = React.useState(business.message_template);
  const [quietStart, setQuietStart] = React.useState(
    business.quiet_hours_start?.slice(0, 5) || "21:00"
  );
  const [quietEnd, setQuietEnd] = React.useState(
    business.quiet_hours_end?.slice(0, 5) || "08:00"
  );
  const [dailyCap, setDailyCap] = React.useState(String(business.daily_sms_cap));

  // Team/Delete state
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState("");

  // Feedback
  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function saveBusinessProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/settings/business", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: bizName,
          category,
          website: website || null,
          timezone,
          serviceArea: serviceArea || null,
          ownerEmail: ownerEmail || "",
          hours: hourState,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          message: json.error?.message || "Failed to save business settings.",
        });
      } else {
        setFeedback({ type: "success", message: "Business profile and hours saved." });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function savePhoneSetup(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/settings/phone", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trackingPhoneNumber: trackingNumber || undefined,
          destinationPhone: newDestinationPhone.trim() || undefined,
          ringTimeoutSeconds: Number.parseInt(ringTimeout, 10) || 20,
          consentPromptText,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          message: json.error?.message || "Failed to save phone settings.",
        });
      } else {
        setNewDestinationPhone("");
        setFeedback({
          type: "success",
          message: "Phone settings saved (destination phone encrypted at rest).",
        });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function saveMessagingSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/settings/business", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          messageTemplate,
          quietHoursStart: quietStart || null,
          quietHoursEnd: quietEnd || null,
          dailySmsCap: Number.parseInt(dailyCap, 10) || 25,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          message: json.error?.message || "Failed to save messaging settings.",
        });
      } else {
        setFeedback({ type: "success", message: "Messaging rules and template saved." });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleExportData() {
    const res = await fetch("/api/settings/export");
    const json = await res.json();
    if (!res.ok || !json.ok) {
      setFeedback({
        type: "error",
        message: json.error?.message || "Export failed.",
      });
      return;
    }
    const blob = new Blob([JSON.stringify(json.data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leadrescue-export-${business.id.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ type: "success", message: "Workspace JSON export downloaded." });
  }

  async function handleRequestDeletion() {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/settings/delete-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmPhrase: deleteConfirmText }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          message: json.error?.message || "Deletion confirmation rejected.",
        });
      } else {
        setDeleteDialogOpen(false);
        setFeedback({
          type: "success",
          message: "Workspace deletion & purge request logged for operator execution.",
        });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Configure your plumbing business profile, call routing, consent prompt, and SMS
            guardrails.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Integration Health:</span>
          <Badge
            variant={
              healthState === "Live"
                ? "success"
                : healthState === "Test mode"
                  ? "warning"
                  : "secondary"
            }
          >
            {healthState}
          </Badge>
        </div>
      </div>

      {!isAdmin && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950"
        >
          <Lock className="h-4 w-4 shrink-0 text-amber-700" />
          <span>
            You are signed in with the <strong>member</strong> role. You can work leads and
            conversations, while business &amp; telephony configuration changes require{" "}
            <strong>owner</strong> or <strong>admin</strong> permissions (enforced by server
            authorization and PostgreSQL RLS).
          </span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-border" role="tablist">
        {[
          { id: "business" as const, label: "Business Profile", icon: Building2 },
          { id: "phone" as const, label: "Phone Setup", icon: Phone },
          { id: "messaging" as const, label: "Messaging & Consent", icon: MessageSquareText },
          { id: "team" as const, label: "Team & Account", icon: Users },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(item.id);
                setFeedback(null);
              }}
              className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          {feedback.type === "success" ? (
            <Check className="h-4 w-4 text-emerald-700" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-rose-700" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* TAB 1: BUSINESS PROFILE */}
      {tab === "business" && (
        <Card>
          <CardHeader>
            <CardTitle>Business Identity &amp; Operating Hours</CardTitle>
            <CardDescription>
              Displayed in service follow-up messages and used for time-zone calculations
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveBusinessProfile} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="biz-name">Business Name</Label>
                  <Input
                    id="biz-name"
                    value={bizName}
                    disabled={!isAdmin}
                    onChange={(e) => setBizName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="biz-category">Service Category</Label>
                  <NativeSelect
                    id="biz-category"
                    value={category}
                    disabled={!isAdmin}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="plumbing">Plumbing (Primary Launch Vertical)</option>
                    <option value="drain_sewer">Drain &amp; Sewer Specialist</option>
                    <option value="hvac">HVAC &amp; Mechanical</option>
                    <option value="electrical">Electrical Service</option>
                  </NativeSelect>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="biz-website">Website (Optional)</Label>
                  <Input
                    id="biz-website"
                    value={website}
                    disabled={!isAdmin}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://yourplumbing.example"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="biz-tz">Time Zone</Label>
                  <NativeSelect
                    id="biz-tz"
                    value={timezone}
                    disabled={!isAdmin}
                    onChange={(e) => setTimezone(e.target.value)}
                  >
                    <option value="America/Los_Angeles">America/Los_Angeles (PT)</option>
                    <option value="America/Denver">America/Denver (MT)</option>
                    <option value="America/Chicago">America/Chicago (CT)</option>
                    <option value="America/New_York">America/New_York (ET)</option>
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="biz-email">Owner Contact Email</Label>
                  <Input
                    id="biz-email"
                    type="email"
                    value={ownerEmail}
                    disabled={!isAdmin}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="biz-area">Service Area</Label>
                <Input
                  id="biz-area"
                  value={serviceArea}
                  disabled={!isAdmin}
                  onChange={(e) => setServiceArea(e.target.value)}
                  placeholder="e.g. Greater Portland, Beaverton & Gresham"
                />
              </div>

              <div className="space-y-2 border-t border-border pt-4">
                <Label>Weekly Operating Hours</Label>
                <div className="space-y-2">
                  {hourState.map((h, idx) => (
                    <div
                      key={h.weekday}
                      className="grid items-center gap-3 rounded-md border border-border p-2.5 text-sm sm:grid-cols-4"
                    >
                      <span className="font-medium">{WEEKDAY_NAMES[h.weekday]}</span>
                      <label className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          disabled={!isAdmin}
                          checked={h.isClosed}
                          onChange={(e) => {
                            const copy = [...hourState];
                            copy[idx] = { ...h, isClosed: e.target.checked };
                            setHourState(copy);
                          }}
                        />
                        Closed
                      </label>
                      <Input
                        type="time"
                        aria-label={`${WEEKDAY_NAMES[h.weekday]} open time`}
                        disabled={!isAdmin || h.isClosed}
                        value={h.opensAt}
                        onChange={(e) => {
                          const copy = [...hourState];
                          copy[idx] = { ...h, opensAt: e.target.value };
                          setHourState(copy);
                        }}
                      />
                      <Input
                        type="time"
                        aria-label={`${WEEKDAY_NAMES[h.weekday]} close time`}
                        disabled={!isAdmin || h.isClosed}
                        value={h.closesAt}
                        onChange={(e) => {
                          const copy = [...hourState];
                          copy[idx] = { ...h, closesAt: e.target.value };
                          setHourState(copy);
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={!isAdmin || saving}>
                  {saving ? "Saving..." : "Save Business Profile"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB 2: PHONE SETUP */}
      {tab === "phone" && (
        <div className="space-y-6">
          {/* Two-leg forwarding cost disclosure (Spec Section 7 & 9) */}
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <p className="font-semibold">
                  Important Routing &amp; Two-Leg Call Forwarding Cost Notice
                </p>
                <p className="mt-1">
                  LeadRescue tracks missed calls placed to your assigned LeadRescue tracking
                  number—it cannot automatically observe calls placed directly to an unforwarded
                  personal mobile carrier line. In live Twilio mode, each forwarded call creates{" "}
                  <strong>two billable carrier voice legs</strong> (caller &rarr; tracking number
                  at ~$0.0085/min + tracking number &rarr; destination phone at ~$0.0140/min,
                  approx. $0.045 for a 2-minute US call before taxes/carrier fees). In Demo Mode,
                  all simulated calls cost <strong>$0.00</strong>.
                </p>
              </div>
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Tracking Number, Destination &amp; IVR Consent Prompt</CardTitle>
              <CardDescription>
                Provider:{" "}
                <code className="rounded bg-muted px-1">
                  {phoneSettings?.provider || "mock"}
                </code>{" "}
                · Live Calls:{" "}
                <code className="rounded bg-muted px-1">
                  {String(runtimeSafety.liveCallsEnabled)}
                </code>{" "}
                · Live SMS:{" "}
                <code className="rounded bg-muted px-1">
                  {String(runtimeSafety.liveSmsEnabled)}
                </code>{" "}
                · Global Kill Switch:{" "}
                <code className="rounded bg-muted px-1">
                  {String(runtimeSafety.globalSmsKillSwitch)}
                </code>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={savePhoneSetup} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="phone-tracking">Assigned LeadRescue Tracking Number</Label>
                    <Input
                      id="phone-tracking"
                      value={trackingNumber}
                      disabled={!isAdmin}
                      onChange={(e) => setTrackingNumber(e.target.value)}
                      placeholder="+15035550199"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Current: {formatPhoneDisplay(phoneSettings?.tracking_phone_number)}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="phone-dest">
                      Update Forwarding Destination Phone (Encrypted)
                    </Label>
                    <Input
                      id="phone-dest"
                      value={newDestinationPhone}
                      disabled={!isAdmin}
                      onChange={(e) => setNewDestinationPhone(e.target.value)}
                      placeholder={
                        phoneSettings?.destination_phone_last4
                          ? `(***) ***-${phoneSettings.destination_phone_last4}`
                          : "Enter owner/office phone"
                      }
                    />
                    <p className="text-[11px] text-muted-foreground">
                      {phoneSettings?.destination_phone_last4
                        ? `Stored encrypted (ending in ${phoneSettings.destination_phone_last4})`
                        : "Not configured yet"}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="phone-timeout">Ring Timeout (Seconds)</Label>
                    <Input
                      id="phone-timeout"
                      type="number"
                      min={5}
                      max={60}
                      disabled={!isAdmin}
                      value={ringTimeout}
                      onChange={(e) => setRingTimeout(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="phone-prompt">
                      Affirmative IVR Consent Prompt (Draft for Legal Review — Version{" "}
                      {phoneSettings?.consent_prompt_version || "v1.0-draft"})
                    </Label>
                  </div>
                  <Textarea
                    id="phone-prompt"
                    rows={3}
                    disabled={!isAdmin}
                    value={consentPromptText}
                    onChange={(e) => setConsentPromptText(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    No keypress or timeout records{" "}
                    <code className="rounded bg-muted px-1">not_requested</code> and connects the
                    phone call normally without blocking the caller.
                  </p>
                </div>

                {/* Disabled Live Controls Box (Spec Master Prompt) */}
                <div className="rounded-lg border border-border bg-muted/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">Live Carrier &amp; SMS Mode</p>
                      <p className="text-xs text-muted-foreground">
                        Locked to dormant/disabled state until Twilio credentials, A2P 10DLC
                        campaign approval, and legal counsel sign-off are completed.
                      </p>
                    </div>
                    <Button type="button" variant="outline" size="sm" disabled>
                      Enable Live SMS (Not Configured)
                    </Button>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button type="submit" disabled={!isAdmin || saving}>
                    {saving ? "Saving..." : "Save Phone Configuration"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 3: MESSAGING & CONSENT */}
      {tab === "messaging" && (
        <Card>
          <CardHeader>
            <CardTitle>Service Follow-Up Template &amp; Safety Caps</CardTitle>
            <CardDescription>
              Sent at most once per missed call and ONLY when affirmative{" "}
              <code className="rounded bg-muted px-1">granted_service_followup</code> consent is
              verified on the server
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveMessagingSettings} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="msg-display-name">SMS Business Display Name</Label>
                  <Input
                    id="msg-display-name"
                    disabled={!isAdmin}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="msg-cap">
                    Daily Outbound SMS Cap (Platform max:{" "}
                    {runtimeSafety.maxSmsPerBusinessPerDay}/day)
                  </Label>
                  <Input
                    id="msg-cap"
                    type="number"
                    min={0}
                    max={500}
                    disabled={!isAdmin}
                    value={dailyCap}
                    onChange={(e) => setDailyCap(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="msg-quiet-start">Quiet Hours Start (Local Time)</Label>
                  <Input
                    id="msg-quiet-start"
                    type="time"
                    disabled={!isAdmin}
                    value={quietStart}
                    onChange={(e) => setQuietStart(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="msg-quiet-end">Quiet Hours End (Local Time)</Label>
                  <Input
                    id="msg-quiet-end"
                    type="time"
                    disabled={!isAdmin}
                    value={quietEnd}
                    onChange={(e) => setQuietEnd(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="msg-template">
                  Service Follow-Up Template (Placeholder for Legal/Carrier Review)
                </Label>
                <Textarea
                  id="msg-template"
                  rows={3}
                  disabled={!isAdmin}
                  value={messageTemplate}
                  onChange={(e) => setMessageTemplate(e.target.value)}
                />
              </div>

              <div className="rounded-lg border border-border bg-muted/40 p-3.5 text-xs">
                <p className="font-semibold text-foreground">Rendered SMS Preview:</p>
                <p className="mt-1 font-mono text-muted-foreground">
                  {renderServiceFollowupTemplate(messageTemplate, displayName)}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3.5 text-xs">
                <div>
                  <p className="font-semibold">Automatic STOP Opt-Out Suppression</p>
                  <p className="text-muted-foreground">
                    Active for STOP, STOPALL, UNSUBSCRIBE, CANCEL, END, QUIT · Currently
                    suppressed contacts: <strong>{suppressedContactsCount}</strong>
                  </p>
                </div>
                <Badge variant="success">Enforced Server-Side</Badge>
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={!isAdmin || saving}>
                  {saving ? "Saving..." : "Save Messaging Rules"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB 4: TEAM & ACCOUNT */}
      {tab === "team" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Workspace Members &amp; Roles</CardTitle>
              <CardDescription>
                Shared inbox prevents two staff members from contacting the same plumbing caller
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="divide-y divide-border">
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between py-3 text-sm first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="font-medium">{m.full_name || m.email}</p>
                      <p className="text-xs text-muted-foreground">{m.email}</p>
                    </div>
                    <Badge variant={m.role === "owner" ? "default" : "secondary"}>
                      {m.role}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Tenant Data Export &amp; Account Deletion</CardTitle>
              <CardDescription>
                Privacy and data portability controls for workspace administrators
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-4">
              <Button
                type="button"
                variant="outline"
                disabled={!isAdmin}
                onClick={handleExportData}
              >
                <Download className="h-4 w-4" />
                Export Workspace Data (JSON)
              </Button>

              {business.deletion_requested_at ? (
                <Badge variant="danger">
                  Deletion Requested ({new Date(business.deletion_requested_at).toLocaleDateString()})
                </Badge>
              ) : (
                <Button
                  type="button"
                  variant="destructive"
                  disabled={!isAdmin}
                  onClick={() => setDeleteDialogOpen(true)}
                >
                  <Trash2 className="h-4 w-4" />
                  Request Account Deletion
                </Button>
              )}
            </CardContent>
          </Card>

          {deleteDialogOpen && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-workspace-title"
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
            >
              <div className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-xl">
                <h3 id="delete-workspace-title" className="text-base font-semibold text-rose-700">
                  Confirm Account Deletion Request
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  Type <code className="rounded bg-muted px-1 font-bold">DELETE MY WORKSPACE</code>{" "}
                  below to log a formal tenant deletion and data purge request.
                </p>
                <Input
                  className="mt-3"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE MY WORKSPACE"
                />
                <div className="mt-4 flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDeleteDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={deleteConfirmText !== "DELETE MY WORKSPACE" || saving}
                    onClick={handleRequestDeletion}
                  >
                    Submit Deletion Request
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
