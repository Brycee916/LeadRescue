import { expect, test } from "@playwright/test";

test.describe("LeadRescue Critical End-to-End Browser Journeys", () => {
  test("1. Landing page, onboarding sign-up, empty state, consent gate, two-way SMS, STOP suppression, booking & dashboard metrics", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => consoleErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    // 1. Public landing page & legal draft banner check
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Missed a call\? Don't lose the job\./i })
    ).toBeVisible();

    await page.goto("/messaging-policy");
    await expect(page.getByText(/NOT ATTORNEY-APPROVED/i)).toBeVisible();

    // 2. Sign up a brand-new plumbing business to verify clean empty state + full onboarding
    const uniqueEmail = `e2e_${Date.now()}@riveraplumbing.example`;
    await page.goto("/signup");
    await page.getByLabel("Your Full Name").fill("Alex Rivera");
    await page.getByLabel("Owner Email").fill(uniqueEmail);
    await page.getByLabel("Password (8+ characters)").fill("PlumberSafe2026!");
    await page.getByLabel("Plumbing Business Name").fill("Rivera Plumbing E2E");
    await page.getByLabel(/Service Area/i).fill("Tacoma Metro");
    await page.getByRole("button", { name: "Create Plumbing Workspace" }).click();

    await page.waitForURL("**/app");
    await expect(
      page.getByText(/Demo mode — no real calls or texts are sent\./i)
    ).toBeVisible();

    // Verify zeroed initial metrics (no fake metrics in a fresh account)
    await expect(page.getByTestId("metric-incoming-calls")).toHaveText("0");
    await expect(page.getByTestId("metric-missed-calls")).toHaveText("0");
    await expect(page.getByTestId("metric-texts-sent")).toHaveText("0");
    await expect(page.getByTestId("metric-booked-jobs")).toHaveText("0");

    // 3. Simulate a missed call WITHOUT consent -> lead created, ZERO text sent
    await page.getByRole("button", { name: "Simulate Call / SMS" }).click();
    await page.getByLabel("Caller Phone Number").fill("(503) 555-0191");
    await page.getByLabel(/Caller Display Name/i).fill("NoConsent Caller");
    await page.getByLabel("Call Forwarding Outcome").selectOption("no_answer");
    await page
      .getByLabel("Caller IVR Text-Follow-Up Consent")
      .selectOption("not_requested");
    await page.getByRole("button", { name: "Run Call Simulation" }).click();

    await expect(page.getByText(/No SMS sent:/i)).toBeVisible();
    await page.getByRole("button", { name: /Inspect Created Lead/i }).click();

    await page.waitForURL("**/app/leads/**");
    await expect(page.getByText("No Text Consent — Call Back Manually")).toBeVisible();
    await expect(page.getByLabel("Reply message composer")).toBeDisabled();

    // 4. Simulate an ANSWERED call -> increments incoming calls, does NOT create a missed-call lead
    await page.getByRole("button", { name: "Simulate Call / SMS" }).click();
    await page.getByLabel("Caller Phone Number").fill("(503) 555-0192");
    await page.getByLabel(/Caller Display Name/i).fill("Answered Direct Caller");
    await page.getByLabel("Call Forwarding Outcome").selectOption("answered");
    await page.getByRole("button", { name: "Run Call Simulation" }).click();
    await expect(page.getByText(/No missed-call lead created\./i)).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();

    // 5. Simulate a missed call WITH affirmative consent -> simulated follow-up SMS appears
    await page.getByRole("button", { name: "Simulate Call / SMS" }).click();
    await page.getByLabel("Caller Phone Number").fill("(503) 555-0193");
    await page.getByLabel(/Caller Display Name/i).fill("Consented Burst Pipe");
    await page.getByLabel("Call Forwarding Outcome").selectOption("no_answer");
    await page
      .getByLabel("Caller IVR Text-Follow-Up Consent")
      .selectOption("granted_service_followup");
    await page.getByRole("button", { name: "Run Call Simulation" }).click();

    await expect(
      page.getByText(/Simulated follow-up SMS sent \(valid consent confirmed\)\./i)
    ).toBeVisible();
    await page.getByRole("button", { name: /Inspect Created Lead/i }).click();
    await expect(
      page.getByRole("heading", { name: "Consented Burst Pipe", exact: true })
    ).toBeVisible();

    // Verify automated text bubble + consent evidence panel
    await expect(
      page.getByText(/Hi, this is Rivera Plumbing E2E\. We missed your call\./i)
    ).toBeVisible();
    await expect(page.getByText("SIMULATED_DTMF_1")).toBeVisible();

    // 6. Simulate customer SMS reply on this lead
    await page.getByRole("button", { name: "Simulate Customer SMS" }).click();
    await page
      .getByLabel("Inbound SMS Body")
      .fill("Kitchen shutoff valve is spraying water, need help ASAP!");
    await page
      .getByRole("button", { name: "Simulate Inbound Customer SMS" })
      .click();
    await expect(page.getByText("Simulated customer SMS processed")).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();

    await expect(
      page.getByText("Kitchen shutoff valve is spraying water, need help ASAP!")
    ).toBeVisible();

    // Send manual staff reply & add internal note
    await page
      .getByLabel("Reply message composer")
      .fill("Technician is 20 minutes away.");
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await expect(page.getByLabel("Reply message composer")).toHaveValue("");
    await expect(page.getByText("Technician is 20 minutes away.")).toBeVisible();

    await page
      .getByLabel(/Add internal staff note/i)
      .fill("Shutoff valve 1/2-inch compression");
    await page.getByRole("button", { name: "Add Internal Note" }).click();
    await expect(page.getByLabel(/Add internal staff note/i)).toHaveValue("");
    await expect(page.getByText("Shutoff valve 1/2-inch compression")).toBeVisible();

    // 7. Mark Contacted -> Confirm Booked Job
    await page.getByRole("button", { name: "Mark Contacted" }).click();
    await expect(page.getByText(/Marked as contacted/i)).toBeVisible();

    await page.getByRole("button", { name: "Confirm Booked Job" }).click();
    await expect(page.getByText(/Marked as booked/i)).toBeVisible();

    // Test STOP suppression in browser
    await page.getByRole("button", { name: "Simulate Customer SMS" }).click();
    await page.getByRole("button", { name: "Test STOP" }).click();
    await page
      .getByRole("button", { name: "Simulate Inbound Customer SMS" })
      .click();
    await expect(page.getByText(/STOP opt-out processed/i)).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();

    await expect(
      page.getByText("Recipient Opted Out — Outbound Messaging Disabled")
    ).toBeVisible();
    await expect(page.getByLabel("Reply message composer")).toBeDisabled();

    // 8. Verify deterministic Overview dashboard counters updated accurately
    await page.getByRole("link", { name: "Overview" }).click();
    await page.waitForURL("**/app");
    await expect(page.getByTestId("metric-incoming-calls")).toHaveText("3");
    await expect(page.getByTestId("metric-missed-calls")).toHaveText("2");
    await expect(page.getByTestId("metric-texts-sent")).toHaveText("2"); // 1 auto + 1 manual
    await expect(page.getByTestId("metric-customer-replies")).toHaveText("1"); // STOP excluded
    await expect(page.getByTestId("metric-booked-jobs")).toHaveText("1");

    expect(consoleErrors).toEqual([]);
  });

  test("2. Mobile responsive layout, disabled live controls & member role settings restrictions", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // Enter Demo Workspace as Staff Member (Sarah Chen)
    await page.goto("/demo");
    await page.getByRole("button", { name: "Enter Demo as Staff Member" }).click();
    await page.waitForURL("**/app");

    // Verify no horizontal overflow and header controls fit within 390px viewport
    const mobileOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(mobileOverflow.scrollWidth).toBeLessThanOrEqual(mobileOverflow.innerWidth);

    const signOutBox = await page.getByRole("button", { name: "Sign out" }).boundingBox();
    expect(signOutBox).not.toBeNull();
    expect((signOutBox?.x ?? 0) + (signOutBox?.width ?? 0)).toBeLessThanOrEqual(390);

    // Open mobile drawer menu and navigate to Settings
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    await page
      .getByRole("dialog", { name: "Mobile navigation" })
      .getByRole("link", { name: "Settings" })
      .click();

    await page.waitForURL("**/app/settings");
    await expect(
      page.getByText(/You are signed in as a Staff Member \(member role\)/i)
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Save Business Profile" })
    ).toBeDisabled();

    // Inspect Phone Setup tab -> verify readiness checklist & disabled live SMS button
    await page.getByRole("tab", { name: "Phone Setup" }).click();
    await expect(
      page.getByText("Setup Checklist (Ready for When You Add Accounts)")
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Enable Live SMS \(Not Configured\)/i })
    ).toBeDisabled();

    // Verify Call History mobile card layout has zero horizontal overflow
    await page.goto("/app/calls");
    const callsOverflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(callsOverflow.scrollWidth).toBeLessThanOrEqual(callsOverflow.innerWidth);

    // Verify mobile drawer Larger Text toggle & Quick Help Guide
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    const drawer = page.getByRole("dialog", { name: "Mobile navigation" });
    await drawer.getByRole("button", { name: /Larger Text/i }).click();
    const textSizeAttr = await page.evaluate(() =>
      document.documentElement.getAttribute("data-text-size")
    );
    expect(textSizeAttr).toBe("large");
    await drawer.getByRole("button", { name: /Quick Help Guide/i }).click();
    await expect(page.getByRole("heading", { name: "Quick Help Guide" })).toBeVisible();
    await page.getByRole("button", { name: "Got it" }).click();

    // Verify manual Add Lead on /app/leads keeps SMS strictly disabled
    await page.goto("/app/leads");
    await page.getByRole("button", { name: "Add Lead" }).click();
    await page.getByLabel("Customer Phone Number").fill("(503) 555-0185");
    await page.getByLabel("Customer Name (Optional)").fill("Direct Cell Caller");
    await page.getByLabel("What do they need help with?").fill("Main shutoff drip");
    await page.getByRole("button", { name: "Save Lead" }).click();
    await page.waitForURL("**/app/leads/**");
    await expect(page.getByText("No Text Consent — Call Back Manually")).toBeVisible();
    await expect(page.getByLabel("Reply message composer")).toBeDisabled();
  });

  test("3. Health probe, Notifications bell, Safe Test Text, CSV export, Team Invite & Change Password flow", async ({
    page,
    request,
  }) => {
    const healthRes = await request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    const healthJson = await healthRes.json();
    expect(healthJson.ok).toBe(true);
    expect(healthJson.database).toBe("connected");
    expect(healthJson.runtime.liveSmsEnabled).toBe(false);

    await page.goto("/demo");
    await page.getByRole("button", { name: "Enter Demo as Owner" }).click();
    await page.waitForURL("**/app");

    // Notifications bell opens and marks read
    await page.getByRole("button", { name: /Notifications/i }).click();
    await expect(page.getByText("Alerts & Updates")).toBeVisible();
    await page.getByRole("button", { name: "Close alerts" }).click();

    // Safe simulated test text in Messaging tab
    await page.goto("/app/settings");
    await page.getByRole("tab", { name: "Messaging & Texts" }).click();
    await page.getByLabel("Your Own Cell Phone Number").fill("(503) 555-0100");
    await page.getByRole("checkbox", { name: /my own phone number/i }).check();
    await page.getByRole("button", { name: /Run Safe Test Text/i }).click();
    await expect(page.getByText(/Practice test text created/i)).toBeVisible();

    // Create Team Invitation Link & verify acceptance page loads cleanly
    await page.getByRole("tab", { name: "Team & Backups" }).click();
    await page.getByLabel("Name", { exact: true }).fill("Linda Moore");
    await page.getByLabel("Email Address").fill("linda.e2e@harborplumbing.example");
    await page.getByRole("button", { name: "Create Invite Link" }).click();
    await expect(
      page.getByText(/Share this one-time link with your new team member/i)
    ).toBeVisible();

    const inviteUrl = await page
      .getByLabel("Generated team invitation link")
      .inputValue();
    expect(inviteUrl).toContain("/invite/");

    // CSV Download button is clickable & enabled for Owner
    await expect(
      page.getByRole("button", { name: /Download Leads \(Excel \/ CSV\)/i })
    ).toBeEnabled();

    // Open invite link as a new staff member and accept
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL((url) => url.pathname === "/");
    await page.goto(inviteUrl);
    await expect(page.getByRole("heading", { name: /Join Harbor Plumbing/i })).toBeVisible();
    await page.getByLabel(/Create Your Password/i).fill("LindaSafe2026!");
    await page.getByRole("button", { name: /Accept Invite & Open Inbox/i }).click();
    await page.waitForURL("**/app");
    await expect(page.getByText("Linda Moore", { exact: true })).toBeVisible();

    // Newly invited user can update their own password and sign back in with it
    await page.goto("/app/settings");
    await page.getByRole("tab", { name: "Team & Backups" }).click();
    await page.getByLabel("Current Password").fill("LindaSafe2026!");
    await page.getByLabel("New Password", { exact: true }).fill("LindaUpdated2026!");
    await page.getByLabel("Confirm New Password").fill("LindaUpdated2026!");
    await page.getByRole("button", { name: "Update Password" }).click();
    await expect(page.getByText("Your password has been updated.")).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL((url) => url.pathname === "/");
    await page.goto("/login");
    await page.getByLabel(/Email/i).fill("linda.e2e@harborplumbing.example");
    await page.getByLabel("Password", { exact: true }).fill("LindaUpdated2026!");
    await page.getByRole("button", { name: /Sign In/i }).click();
    await page.waitForURL("**/app");
    await expect(page.getByText("Linda Moore", { exact: true })).toBeVisible();
  });
});
