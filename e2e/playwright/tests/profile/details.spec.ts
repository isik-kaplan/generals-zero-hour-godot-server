import { expect, test } from "@playwright/test";

import { login, signUpAndVerify } from "../helpers";

test("details say who somebody is, and the activity log can be narrowed to sign-ins", async ({
  page,
}) => {
  const username = `details-${Date.now().toString(36)}`;
  await signUpAndVerify(
    page,
    username,
    `${username}@example.test`,
    "correct-horse-battery-staple",
  );
  await login(page, username, "correct-horse-battery-staple");
  await expect(page.getByText(`Signed in as ${username}.`)).toBeVisible();

  await page.goto("/profile/details");
  // Players have no names of their own to edit, only the one they play under.
  await expect(
    page.getByRole("main").getByText(username, { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit" })).toHaveCount(0);

  await page.getByRole("link", { name: "Activity log" }).click();
  await expect(page).toHaveURL(/\/profile\/activity$/);
  const rows = page.getByRole("main").getByRole("listitem");
  await expect(rows.filter({ hasText: "Signed in" })).not.toHaveCount(0);

  // Narrowed to sign-ins, which the address keeps.
  const signIns = page
    .getByRole("group", { name: "Type" })
    .getByRole("button", { name: /^Sign-ins/ });
  await signIns.click();
  await expect(page).toHaveURL(/part=session/);
  await expect(signIns).toHaveAttribute("aria-pressed", "true");
  await expect(rows.filter({ hasText: "Signed in" })).not.toHaveCount(0);
});
