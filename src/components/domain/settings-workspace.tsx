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
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  Trash2,
  UserPlus,
  Copy,
  Send,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, NativeSelect, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { renderServiceFollowupTemplate } from "@/modules/consent/rules";
import { formatPhoneDisplay } from "@/lib/phone";
import { formatDateTime } from "@/lib/utils";
import type { RuntimeSafetyConfig } from "@/lib/env";
import type { TeamInvitationSummary } from "@/modules/team/service";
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

interface ReadinessCheck {
  id: string;
  label: string;
  status: "ready" | "demo" | "needs_setup";
  detail: string;
}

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
  invitations: TeamInvitationSummary[];
  readinessChecks: readonly ReadinessCheck[];
  suppressedContactsCount: number;
  runtimeSafety: RuntimeSafetyConfig;
  healthState: IntegrationHealthState;
  viewerRole: MembershipRole;
  viewerUserId: string;
}

export function SettingsWorkspace({
  business,
  phoneSettings,
  hours,
  members,
  invitations,
  readinessChecks,
  suppressedContactsCount,
  runtimeSafety,
  healthState,
  viewerRole,
  viewerUserId,
}: SettingsWorkspaceProps) {
  const router = useRouter();
  const isAdmin = viewerRole === "owner" || viewerRole === "admin";
  const isOwner = viewerRole === "owner";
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

  // Messaging & test SMS state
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
  const [testSmsPhone, setTestSmsPhone] = React.useState("");
  const [testSmsConsent, setTestSmsConsent] = React.useState(false);

  // Team invite state
  const [localMembers, setLocalMembers] = React.useState(members);
  const [localInvites, setLocalInvites] = React.useState(invitations);
  const [inviteName, setInviteName] = React.useState("");
  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteRole, setInviteRole] = React.useState<"member" | "admin">("member");
  const [latestInviteUrl, setLatestInviteUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    setLocalMembers(members);
  }, [members]);

  React.useEffect(() => {
    setLocalInvites(invitations);
  }, [invitations]);

  // Delete state
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [permanentDeleteMode, setPermanentDeleteMode] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState("");

  // Feedback
  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Password Change State
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [changingPassword, setChangingPassword] = React.useState(false);
  const [passwordFeedback, setPasswordFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const viewerMember = localMembers.find((m) => m.user_id === viewerUserId);
  const viewerEmailLower = viewerMember?.email?.toLowerCase() ?? "";
  const isSeededDemoAccount =
    business.mode === "demo" &&
    (viewerEmailLower === "mike@harborplumbing.example" ||
      viewerEmailLower === "sarah@harborplumbing.example");

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordFeedback(null);
    if (newPassword.length < 8) {
      setPasswordFeedback({
        type: "error",
        message: "New password must be at least 8 characters.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: "error",
        message: "New password and confirmation do not match.",
      });
      return;
    }

    setChangingPassword(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setPasswordFeedback({
          type: "error",
          message: json.error?.message || "Could not update password.",
        });
      } else {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setPasswordFeedback({
          type: "success",
          message: "Your password has been updated.",
        });
      }
    } finally {
      setChangingPassword(false);
    }
  }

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
          message: json.error?.message || "Could not save business settings.",
        });
      } else {
        setFeedback({ type: "success", message: "Business profile and hours saved!" });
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
          message: json.error?.message || "Could not save phone settings.",
        });
      } else {
        setNewDestinationPhone("");
        setFeedback({
          type: "success",
          message: "Phone settings saved safely (your number is encrypted).",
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
          message: json.error?.message || "Could not save text message settings.",
        });
      } else {
        setFeedback({ type: "success", message: "Text message rules and wording saved!" });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSendTestSms(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/settings/test-sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toPhone: testSmsPhone,
          confirmOwnerConsent: testSmsConsent,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          message: json.error?.message || "Could not send test text.",
        });
      } else {
        const d = json.data;
        setFeedback({
          type: "success",
          message:
            d.deliveryStatus === "simulated"
              ? `Practice test text created for ${d.recipientDisplay} (no real text sent in Demo Mode).`
              : `Test text sent (${d.deliveryStatus}) to ${d.recipientDisplay}.`,
        });
        setTestSmsConsent(false);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleInviteMember(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setLatestInviteUrl(null);
    try {
      const res = await fetch("/api/team/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invitedName: inviteName.trim() || undefined,
          email: inviteEmail,
          role: inviteRole,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          message: json.error?.message || "Could not create invitation.",
        });
      } else {
        setLocalInvites((prev) => [json.data.invitation, ...prev]);
        setLatestInviteUrl(json.data.inviteUrl);
        setInviteName("");
        setInviteEmail("");
        setFeedback({
          type: "success",
          message: "Invite link created! Copy and send it to your team member.",
        });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleRevokeInvite(invitationId: string) {
    const res = await fetch(`/api/team/invitations/${invitationId}`, { method: "DELETE" });
    if (res.ok) {
      setLocalInvites((prev) =>
        prev.map((inv) =>
          inv.id === invitationId ? { ...inv, revoked_at: new Date().toISOString() } : inv
        )
      );
      setFeedback({ type: "success", message: "Invitation canceled." });
      router.refresh();
    }
  }

  async function handleUpdateMemberRole(membershipId: string, nextRole: string) {
    const res = await fetch(`/api/team/members/${membershipId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      setFeedback({ type: "error", message: json.error?.message || "Could not change role." });
    } else {
      setLocalMembers((prev) =>
        prev.map((m) => (m.id === membershipId ? { ...m, role: nextRole } : m))
      );
      setFeedback({ type: "success", message: "Team member role updated." });
      router.refresh();
    }
  }

  async function handleRemoveMember(membershipId: string, nameLabel: string) {
    if (!window.confirm(`Remove ${nameLabel} from this business workspace?`)) return;
    const res = await fetch(`/api/team/members/${membershipId}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok || !json.ok) {
      setFeedback({ type: "error", message: json.error?.message || "Could not remove member." });
    } else {
      setLocalMembers((prev) => prev.filter((m) => m.id !== membershipId));
      setFeedback({ type: "success", message: `${nameLabel} was removed from the team.` });
      router.refresh();
    }
  }

  async function handleDownload(format: "leads-csv" | "calls-csv" | "json") {
    setFeedback(null);
    const res = await fetch(`/api/settings/export?format=${format}`);
    if (!res.ok) {
      const errJson = await res.json().catch(() => null);
      setFeedback({
        type: "error",
        message: errJson?.error?.message || "Download failed.",
      });
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download =
      format === "leads-csv"
        ? `leadrescue-leads.csv`
        : format === "calls-csv"
          ? `leadrescue-calls.csv`
          : `leadrescue-backup.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({
      type: "success",
      message:
        format === "json"
          ? "Full backup file downloaded."
          : "Spreadsheet (CSV) downloaded — you can open it right in Excel.",
    });
  }

  async function handleDeleteAction() {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/settings/delete-request", {
        method: permanentDeleteMode ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmPhrase: deleteConfirmText }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setFeedback({
          type: "error",
          message: json.error?.message || "Could not complete deletion action.",
        });
      } else if (permanentDeleteMode) {
        router.push("/");
        router.refresh();
      } else {
        setDeleteDialogOpen(false);
        setDeleteConfirmText("");
        setFeedback({
          type: "success",
          message: "Deletion request recorded. You can cancel it anytime below.",
        });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleCancelDeletionRequest() {
    const res = await fetch("/api/settings/delete-request", { method: "DELETE" });
    if (res.ok) {
      setFeedback({ type: "success", message: "Deletion request canceled." });
      router.refresh();
    }
  }

  async function copyInviteLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setFeedback({ type: "success", message: "Invite link copied to clipboard!" });
    } catch {
      setFeedback({ type: "error", message: "Highlight and copy the link manually." });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="mt-1 text-[15px] text-muted-foreground">
            Manage your business info, phone number forwarding, text messages, and team members.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-muted-foreground">Phone Status:</span>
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
          className="flex items-start gap-3 rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-[15px] text-amber-950"
        >
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <span>
            You are signed in as a <strong>Staff Member (member role)</strong>. You can view and
            answer leads, while only an <strong>Owner</strong> or <strong>Admin</strong> can
            change business settings, phone setup, or invite new staff.
          </span>
        </div>
      )}

      {/* Large, easy-to-read tabs */}
      <div className="flex flex-wrap gap-1 border-b-2 border-border" role="tablist">
        {[
          { id: "business" as const, label: "Business Profile", icon: Building2 },
          { id: "phone" as const, label: "Phone Setup", icon: Phone },
          { id: "messaging" as const, label: "Messaging & Texts", icon: MessageSquareText },
          { id: "team" as const, label: "Team & Backups", icon: Users },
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
              className={`-mb-[2px] flex min-h-[48px] items-center gap-2.5 border-b-2 px-5 py-3 text-[15px] font-semibold transition-colors ${
                active
                  ? "border-primary bg-card text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-center gap-2.5 rounded-xl border-2 px-4 py-3.5 text-[15px] font-medium ${
            feedback.type === "success"
              ? "border-emerald-300 bg-emerald-50 text-emerald-950"
              : "border-rose-300 bg-rose-50 text-rose-950"
          }`}
        >
          {feedback.type === "success" ? (
            <Check className="h-5 w-5 shrink-0 text-emerald-700" />
          ) : (
            <AlertTriangle className="h-5 w-5 shrink-0 text-rose-700" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* TAB 1: BUSINESS PROFILE */}
      {tab === "business" && (
        <Card>
          <CardHeader>
            <CardTitle>Your Business Details &amp; Hours</CardTitle>
            <CardDescription>
              We use your business name in text replies so callers always recognize who is texting
              them.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveBusinessProfile} className="space-y-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="biz-name">Business Name</Label>
                  <Input
                    id="biz-name"
                    value={bizName}
                    disabled={!isAdmin}
                    onChange={(e) => setBizName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="biz-category">Type of Business</Label>
                  <NativeSelect
                    id="biz-category"
                    value={category}
                    disabled={!isAdmin}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="plumbing">Plumbing</option>
                    <option value="drain_sewer">Drain &amp; Sewer</option>
                    <option value="hvac">Heating &amp; Cooling (HVAC)</option>
                    <option value="electrical">Electrical Service</option>
                  </NativeSelect>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="biz-website">Website (Optional)</Label>
                  <Input
                    id="biz-website"
                    value={website}
                    disabled={!isAdmin}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://yourplumbing.com"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="biz-tz">Your Time Zone</Label>
                  <NativeSelect
                    id="biz-tz"
                    value={timezone}
                    disabled={!isAdmin}
                    onChange={(e) => setTimezone(e.target.value)}
                  >
                    <option value="America/Los_Angeles">Pacific Time</option>
                    <option value="America/Denver">Mountain Time</option>
                    <option value="America/Chicago">Central Time</option>
                    <option value="America/New_York">Eastern Time</option>
                  </NativeSelect>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="biz-email">Owner Email</Label>
                  <Input
                    id="biz-email"
                    type="email"
                    value={ownerEmail}
                    disabled={!isAdmin}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="biz-area">Towns / Areas You Serve</Label>
                <Input
                  id="biz-area"
                  value={serviceArea}
                  disabled={!isAdmin}
                  onChange={(e) => setServiceArea(e.target.value)}
                  placeholder="e.g. Portland, Beaverton & Gresham"
                />
              </div>

              <div className="space-y-3 border-t border-border pt-5">
                <Label>Open Hours Each Day</Label>
                <div className="space-y-2.5">
                  {hourState.map((h, idx) => (
                    <div
                      key={h.weekday}
                      className="grid items-center gap-3 rounded-lg border border-border bg-muted/20 p-3 sm:grid-cols-4"
                    >
                      <span className="text-[15px] font-semibold">{WEEKDAY_NAMES[h.weekday]}</span>
                      <label className="flex min-h-[38px] cursor-pointer items-center gap-2.5 text-[15px]">
                        <input
                          type="checkbox"
                          className="h-5 w-5 accent-primary"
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
                <Button type="submit" size="lg" disabled={!isAdmin || saving}>
                  {saving ? "Saving..." : "Save Business Profile"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB 2: PHONE SETUP + READINESS WIZARD */}
      {tab === "phone" && (
        <div className="space-y-6">
          {/* Plain-English Setup Checklist */}
          <Card>
            <CardHeader>
              <CardTitle>Setup Checklist (Ready for When You Add Accounts)</CardTitle>
              <CardDescription>
                Everything works safely in Practice Mode right now. Green checkmarks are ready to
                go; amber items just need your account details later.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {readinessChecks.map((chk) => (
                <div
                  key={chk.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border bg-muted/20 p-4"
                >
                  <div className="flex items-start gap-3">
                    {chk.status === "ready" ? (
                      <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" />
                    ) : (
                      <Clock className="mt-0.5 h-6 w-6 shrink-0 text-amber-700" />
                    )}
                    <div>
                      <p className="text-[15px] font-bold text-foreground">{chk.label}</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">{chk.detail}</p>
                    </div>
                  </div>
                  <Badge
                    variant={
                      chk.status === "ready"
                        ? "success"
                        : chk.status === "demo"
                          ? "info"
                          : "warning"
                    }
                  >
                    {chk.status === "ready"
                      ? "Ready"
                      : chk.status === "demo"
                        ? "Practice Mode"
                        : "Needs Setup"}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-5 text-[15px] leading-relaxed text-amber-950">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-700" />
              <div>
                <p className="font-bold">How Phone Forwarding &amp; Calling Costs Work</p>
                <p className="mt-1 text-sm leading-relaxed">
                  Customers dial your LeadRescue tracking number, and we ring your cell or office
                  phone. Once you turn on live Twilio service later, each forwarded call uses{" "}
                  <strong>two carrier legs</strong> (about $0.045 for a 2-minute US call before
                  carrier fees). While in Practice Mode, everything costs <strong>$0.00</strong>.
                </p>
              </div>
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Phone Numbers &amp; Caller Permission Greeting</CardTitle>
              <CardDescription>
                Calls are connected even if the caller doesn&apos;t press 1. Pressing 1 simply
                gives us permission to send one helpful text if you miss the call.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={savePhoneSetup} className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="phone-tracking">LeadRescue Tracking Number</Label>
                    <Input
                      id="phone-tracking"
                      value={trackingNumber}
                      disabled={!isAdmin}
                      onChange={(e) => setTrackingNumber(e.target.value)}
                      placeholder="+15035550199"
                    />
                    <p className="text-sm text-muted-foreground">
                      Current: {formatPhoneDisplay(phoneSettings?.tracking_phone_number)}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone-dest">Phone Number to Ring (Kept Private)</Label>
                    <Input
                      id="phone-dest"
                      value={newDestinationPhone}
                      disabled={!isAdmin}
                      onChange={(e) => setNewDestinationPhone(e.target.value)}
                      placeholder={
                        phoneSettings?.destination_phone_last4
                          ? `(***) ***-${phoneSettings.destination_phone_last4}`
                          : "Enter your cell/office phone"
                      }
                    />
                    <p className="text-sm text-muted-foreground">
                      {phoneSettings?.destination_phone_last4
                        ? `Saved privately (ending in ${phoneSettings.destination_phone_last4})`
                        : "Not entered yet"}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone-timeout">Seconds to Ring Before Missed</Label>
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

                <div className="space-y-2">
                  <Label htmlFor="phone-prompt">
                    Short Greeting Played Before Ringing (Version{" "}
                    {phoneSettings?.consent_prompt_version || "v1.0-draft"} — Review with Lawyer
                    First)
                  </Label>
                  <Textarea
                    id="phone-prompt"
                    rows={3}
                    disabled={!isAdmin}
                    value={consentPromptText}
                    onChange={(e) => setConsentPromptText(e.target.value)}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 p-4">
                  <div>
                    <p className="text-[15px] font-bold">Real Calls &amp; Real Texts Switch</p>
                    <p className="text-sm text-muted-foreground">
                      Safely turned OFF until you connect Twilio, finish A2P 10DLC carrier
                      approval, and complete legal review.
                    </p>
                  </div>
                  <Button type="button" variant="outline" size="sm" disabled>
                    Enable Live SMS (Not Configured)
                  </Button>
                </div>

                <div className="flex justify-end">
                  <Button type="submit" size="lg" disabled={!isAdmin || saving}>
                    {saving ? "Saving..." : "Save Phone Settings"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 3: MESSAGING & TEST SMS */}
      {tab === "messaging" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Automatic Follow-Up Text &amp; Quiet Hours</CardTitle>
              <CardDescription>
                We send at most one friendly message per missed call—and only when the caller
                gave permission.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={saveMessagingSettings} className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="msg-display-name">Name Shown in Texts</Label>
                    <Input
                      id="msg-display-name"
                      disabled={!isAdmin}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="msg-cap">
                      Max Texts Per Day (Safety limit: {runtimeSafety.maxSmsPerBusinessPerDay}/day)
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

                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="msg-quiet-start">No Auto-Texts After (Night)</Label>
                    <Input
                      id="msg-quiet-start"
                      type="time"
                      disabled={!isAdmin}
                      value={quietStart}
                      onChange={(e) => setQuietStart(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="msg-quiet-end">Resume Auto-Texts At (Morning)</Label>
                    <Input
                      id="msg-quiet-end"
                      type="time"
                      disabled={!isAdmin}
                      value={quietEnd}
                      onChange={(e) => setQuietEnd(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="msg-template">
                    Message Wording (Have your lawyer review before going live)
                  </Label>
                  <Textarea
                    id="msg-template"
                    rows={3}
                    disabled={!isAdmin}
                    value={messageTemplate}
                    onChange={(e) => setMessageTemplate(e.target.value)}
                  />
                </div>

                <div className="rounded-xl border border-border bg-muted/40 p-4">
                  <p className="text-sm font-bold text-foreground">
                    How Your Text Will Look to a Customer:
                  </p>
                  <p className="mt-2 text-[15px] leading-relaxed text-foreground">
                    &ldquo;{renderServiceFollowupTemplate(messageTemplate, displayName)}&rdquo;
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-4 text-sm">
                  <div>
                    <p className="font-bold">Automatic STOP Opt-Out Protection</p>
                    <p className="text-muted-foreground">
                      Anyone replying STOP, CANCEL, END, QUIT, or UNSUBSCRIBE is blocked from
                      future texts immediately. Currently opted out:{" "}
                      <strong>{suppressedContactsCount}</strong>
                    </p>
                  </div>
                  <Badge variant="success">Always Active</Badge>
                </div>

                <div className="flex justify-end">
                  <Button type="submit" size="lg" disabled={!isAdmin || saving}>
                    {saving ? "Saving..." : "Save Message Settings"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Controlled Test SMS to Owner Phone */}
          <Card>
            <CardHeader>
              <CardTitle>Send a Test Text to Your Own Phone</CardTitle>
              <CardDescription>
                {business.mode === "demo"
                  ? "In Practice Mode, this safely creates a simulated test message without contacting any real phone."
                  : "Once Twilio is connected and live texting is turned on, send one quick check to your own phone."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSendTestSms} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
                  <div className="space-y-2">
                    <Label htmlFor="test-sms-phone">Your Own Cell Phone Number</Label>
                    <Input
                      id="test-sms-phone"
                      disabled={!isAdmin}
                      value={testSmsPhone}
                      onChange={(e) => setTestSmsPhone(e.target.value)}
                      placeholder="(503) 555-0100"
                      required
                    />
                  </div>
                  <Button type="submit" disabled={!isAdmin || !testSmsConsent || saving}>
                    <Send className="h-4 w-4" />
                    {business.mode === "demo" ? "Run Safe Test Text" : "Send Test Text"}
                  </Button>
                </div>
                <label className="flex cursor-pointer items-start gap-2.5 text-sm text-foreground">
                  <input
                    type="checkbox"
                    className="mt-1 h-5 w-5 accent-primary"
                    disabled={!isAdmin}
                    checked={testSmsConsent}
                    onChange={(e) => setTestSmsConsent(e.target.checked)}
                  />
                  <span>
                    I confirm this is <strong>my own phone number</strong> and I agree to receive
                    this test message.
                  </span>
                </label>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 4: TEAM INVITES, CSV/JSON EXPORT & DELETION */}
      {tab === "team" && (
        <div className="space-y-6">
          {/* Invite a Team Member */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-primary" />
                Invite a Staff Member or Office Helper
              </CardTitle>
              <CardDescription>
                Creates a private one-time invite link you can text or email to your helper—so
                they get their own login and never share your password.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <form onSubmit={handleInviteMember} className="grid gap-4 sm:grid-cols-4 sm:items-end">
                <div className="space-y-2">
                  <Label htmlFor="invite-helper-name">Name</Label>
                  <Input
                    id="invite-helper-name"
                    disabled={!isAdmin}
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="e.g. Linda Moore"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="invite-helper-email">Email Address</Label>
                  <Input
                    id="invite-helper-email"
                    type="email"
                    disabled={!isAdmin}
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="linda@yourshop.com"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="invite-helper-role">Permissions</Label>
                  <NativeSelect
                    id="invite-helper-role"
                    disabled={!isAdmin}
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as "member" | "admin")}
                  >
                    <option value="member">Staff Member (Inbox only)</option>
                    <option value="admin">Admin (Can edit settings)</option>
                  </NativeSelect>
                </div>
                <Button type="submit" disabled={!isAdmin || saving}>
                  Create Invite Link
                </Button>
              </form>

              {latestInviteUrl && (
                <div className="rounded-xl border-2 border-emerald-300 bg-emerald-50 p-4">
                  <p className="text-sm font-bold text-emerald-950">
                    Share this one-time link with your new team member (valid for 7 days):
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Input
                      readOnly
                      value={latestInviteUrl}
                      aria-label="Generated team invitation link"
                      className="flex-1 bg-white font-mono text-sm"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => copyInviteLink(latestInviteUrl)}
                    >
                      <Copy className="h-4 w-4" />
                      Copy Link
                    </Button>
                  </div>
                </div>
              )}

              {localInvites.length > 0 && (
                <div className="space-y-2 border-t border-border pt-4">
                  <p className="text-sm font-bold text-foreground">Sent Invitations</p>
                  <div className="divide-y divide-border rounded-lg border border-border">
                    {localInvites.map((inv) => {
                      const status = inv.accepted_at
                        ? "Accepted"
                        : inv.revoked_at
                          ? "Canceled"
                          : new Date(inv.expires_at).getTime() < Date.now()
                            ? "Expired"
                            : "Waiting";
                      return (
                        <div
                          key={inv.id}
                          className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
                        >
                          <div>
                            <p className="font-semibold">
                              {inv.invited_name || inv.email}{" "}
                              <span className="font-normal text-muted-foreground">
                                ({inv.email})
                              </span>
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Role: {inv.role} · Expires {formatDateTime(inv.expires_at)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge
                              variant={
                                status === "Accepted"
                                  ? "success"
                                  : status === "Waiting"
                                    ? "warning"
                                    : "secondary"
                              }
                            >
                              {status}
                            </Badge>
                            {isAdmin && status === "Waiting" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => handleRevokeInvite(inv.id)}
                              >
                                <XCircle className="h-4 w-4" />
                                Cancel
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Current Team Members */}
          <Card>
            <CardHeader>
              <CardTitle>People on Your Team ({localMembers.length})</CardTitle>
              <CardDescription>
                Everyone listed below can see the shared missed-call inbox so nobody double-calls
                a customer.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="divide-y divide-border">
                {localMembers.map((m) => {
                  const isSelf = m.user_id === viewerUserId;
                  return (
                    <div
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                    >
                      <div>
                        <p className="text-[15px] font-bold">
                          {m.full_name || m.email}{" "}
                          {isSelf && (
                            <span className="text-sm font-normal text-muted-foreground">
                              (You)
                            </span>
                          )}
                        </p>
                        <p className="text-sm text-muted-foreground">{m.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {isOwner && !isSelf ? (
                          <NativeSelect
                            aria-label={`Role for ${m.full_name || m.email}`}
                            value={m.role}
                            onChange={(e) => handleUpdateMemberRole(m.id, e.target.value)}
                            className="h-10 w-40"
                          >
                            <option value="member">Staff Member</option>
                            <option value="admin">Admin</option>
                            <option value="owner">Owner</option>
                          </NativeSelect>
                        ) : (
                          <Badge variant={m.role === "owner" ? "default" : "secondary"}>
                            {m.role}
                          </Badge>
                        )}
                        {isAdmin && !isSelf && m.role !== "owner" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              handleRemoveMember(m.id, m.full_name || m.email || "Member")
                            }
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Account Security — Change Password (available to both Owners and Staff Members) */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lock className="h-5 w-5 text-primary" />
                Your Login Password
              </CardTitle>
              <CardDescription>
                Update the password you use to sign in to LeadRescue. Every team member manages
                their own password.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isSeededDemoAccount ? (
                <p className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950">
                  Built-in Practice Mode demo accounts use fixed sandbox credentials so anyone can
                  test the app. Sign up for your own workspace to set and change a custom password.
                </p>
              ) : (
                <form onSubmit={handleChangePassword} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <Label htmlFor="current-password">Current Password</Label>
                      <Input
                        id="current-password"
                        type="password"
                        autoComplete="current-password"
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="new-password">New Password</Label>
                      <Input
                        id="new-password"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="At least 8 characters"
                      />
                    </div>
                    <div>
                      <Label htmlFor="confirm-password">Confirm New Password</Label>
                      <Input
                        id="confirm-password"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                      />
                    </div>
                  </div>
                  {passwordFeedback && (
                    <div
                      role="status"
                      className={`rounded-lg border px-3.5 py-2.5 text-sm font-medium ${
                        passwordFeedback.type === "success"
                          ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                          : "border-rose-300 bg-rose-50 text-rose-900"
                      }`}
                    >
                      {passwordFeedback.message}
                    </div>
                  )}
                  <Button type="submit" disabled={changingPassword}>
                    {changingPassword ? "Updating Password..." : "Update Password"}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>

          {/* Download Spreadsheets & Backups */}
          <Card>
            <CardHeader>
              <CardTitle>Download Your Records (Excel / Backup)</CardTitle>
              <CardDescription>
                Your customer list belongs to you. Download a spreadsheet anytime for Excel or
                Google Sheets, or save a full backup file.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={!isAdmin}
                onClick={() => handleDownload("leads-csv")}
              >
                <FileSpreadsheet className="h-5 w-5 text-emerald-700" />
                Download Leads (Excel / CSV)
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!isAdmin}
                onClick={() => handleDownload("calls-csv")}
              >
                <FileSpreadsheet className="h-5 w-5 text-primary" />
                Download Call History (CSV)
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={!isAdmin}
                onClick={() => handleDownload("json")}
              >
                <Download className="h-5 w-5" />
                Full Backup (JSON)
              </Button>
            </CardContent>
          </Card>

          {/* Account Deletion Controls */}
          <Card className="border-rose-200">
            <CardHeader>
              <CardTitle className="text-rose-800">Delete Business Workspace</CardTitle>
              <CardDescription>
                Request deletion (which you can cancel later) or, if you are the Owner,
                permanently erase this workspace and all its call/lead history immediately.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-3">
              {business.deletion_requested_at ? (
                <>
                  <Badge variant="danger">
                    Deletion Requested on{" "}
                    {new Date(business.deletion_requested_at).toLocaleDateString()}
                  </Badge>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!isAdmin}
                    onClick={handleCancelDeletionRequest}
                  >
                    Cancel Request
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  disabled={!isAdmin}
                  onClick={() => {
                    setPermanentDeleteMode(false);
                    setDeleteConfirmText("");
                    setDeleteDialogOpen(true);
                  }}
                >
                  Request Deletion Review
                </Button>
              )}

              {isOwner && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => {
                    setPermanentDeleteMode(true);
                    setDeleteConfirmText("");
                    setDeleteDialogOpen(true);
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                  Permanently Delete Workspace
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
              <div className="w-full max-w-md rounded-xl border-2 border-border bg-card p-6 shadow-2xl">
                <h3
                  id="delete-workspace-title"
                  className="text-lg font-bold text-rose-800"
                >
                  {permanentDeleteMode
                    ? "Permanently Delete Everything?"
                    : "Confirm Deletion Request"}
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                  {permanentDeleteMode
                    ? "This cannot be undone. Every call, lead, message, note, and team link in this workspace will be permanently erased."
                    : "This logs a deletion request. Nothing is erased until you confirm permanent deletion."}{" "}
                  Type{" "}
                  <code className="rounded bg-muted px-1.5 py-0.5 font-bold text-foreground">
                    DELETE MY WORKSPACE
                  </code>{" "}
                  below to continue.
                </p>
                <Input
                  className="mt-4"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE MY WORKSPACE"
                />
                <div className="mt-5 flex justify-end gap-2">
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
                    onClick={handleDeleteAction}
                  >
                    {permanentDeleteMode ? "Erase Forever" : "Submit Request"}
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
