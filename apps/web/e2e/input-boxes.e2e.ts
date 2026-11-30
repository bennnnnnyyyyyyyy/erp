import { expect, test } from '@playwright/test';

// Ben, 25 Nov 2026: the "Edit customer" dialog let him type a 50-digit phone and a very long name; checking only when Save is pressed
// is not enough. The boxes must guide the person while they type (components/Fields.tsx). Runs on the sample build, which edits
// customers in memory with the same dialog. SHOT_DIR=<folder> also saves screenshots (for the review).

const shot = (name: string) => (process.env.SHOT_DIR ? { path: `${process.env.SHOT_DIR}/${name}.png` } : {});

test('the edit customer dialog guides while typing: phone, name limit, Save off', async ({ page }, info) => {
  await page.goto('/sales/customers');
  await page.getByRole('button', { name: /^Edit / }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const save = dialog.getByRole('button', { name: 'Save changes' });

  // Phone: Ben's 50+ digit number. Letters are dropped, the box stops at 15 digits, a red line shows at once, Save is off.
  const phone = dialog.getByLabel(/Phone/);
  await phone.fill('');
  await phone.pressSequentially('0155564874444abc4444444444444444444444444444444444');
  const typed = await phone.inputValue();
  expect(typed.replace(/\D/g, '').length).toBe(15);
  expect(typed).not.toMatch(/[a-z]/i);
  await expect(dialog.getByText('An Egyptian mobile is 11 digits: 01x xxxx xxxx.', { exact: false })).toBeVisible();
  await expect(phone).toHaveAttribute('aria-invalid', 'true');
  await expect(save).toBeDisabled();
  await page.screenshot({ ...shot(`edit-customer-bad-phone-${info.project.name}`), fullPage: false });

  // A good number: the line goes, Save is on again.
  await phone.fill('010 0123 4567');
  await expect(dialog.getByText('An Egyptian mobile is 11 digits', { exact: false })).toHaveCount(0);
  await expect(save).toBeEnabled();

  // Name: the box stops at 200 and shows the counter near the limit.
  const name = dialog.getByLabel('Name');
  await name.fill('testd' + 'w'.repeat(400));
  expect((await name.inputValue()).length).toBe(200);
  await expect(dialog.getByText('200/200')).toBeVisible();
  await page.screenshot({ ...shot(`edit-customer-long-name-${info.project.name}`), fullPage: false });

  // Save with a good phone and the 200-character name works (the sample build keeps it in memory).
  await save.click();
  await expect(dialog).toHaveCount(0);
});

// Ben, 25 Nov 2026: "10-15 with either + or 00 or 0 if the company set a region". A 0-number is read as Egyptian by default; a +
// number is international; in a company that works in several countries a 0-number is refused.
test('phone numbers: a 0-number, a +-number, and the company phone region', async ({ page }, info) => {
  await page.goto('/sales/customers');
  await page.getByRole('button', { name: /^Edit / }).first().click();
  let dialog = page.getByRole('dialog');
  const phone = () => dialog.getByLabel(/Phone/);
  const save = () => dialog.getByRole('button', { name: 'Save changes' });
  await phone().fill('010 0123 4567');
  await expect(phone()).not.toHaveAttribute('aria-invalid', 'true');
  await expect(save()).toBeEnabled();
  await page.screenshot({ ...shot(`phone-zero-number-${info.project.name}`) });
  await phone().fill('+971 50 123 4567');
  await expect(phone()).not.toHaveAttribute('aria-invalid', 'true');
  await expect(save()).toBeEnabled();
  await page.screenshot({ ...shot(`phone-plus-number-${info.project.name}`) });
  await phone().fill('2010');
  await expect(phone()).toHaveAttribute('aria-invalid', 'true');
  await expect(save()).toBeDisabled();
  await page.keyboard.press('Escape');

  // Settings: the company works in several countries. In-app navigation only: a reload resets the sample build.
  const go = (path: string) =>
    page.evaluate((p) => {
      window.history.pushState({}, '', p);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, path);
  await go('/settings');
  // Where the company works is part of the company profile (Ben, 30 Nov 2026), saved with it.
  const card = page.locator('form.form-card', { has: page.getByRole('heading', { name: 'Company profile, region and formats' }) });
  await card.getByLabel('Where does your company work?').selectOption('none');
  await card.getByRole('button', { name: 'Save changes' }).click();
  await expect(card.getByText('Saved.')).toBeVisible();
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({ ...shot(`phone-region-settings-${info.project.name}`) });

  // Then a 0-number is red and Save is off; a + number still saves.
  await go('/sales/customers');
  await page.getByRole('button', { name: /^Edit / }).first().click();
  dialog = page.getByRole('dialog');
  await phone().fill('010 0123 4567');
  await expect(phone()).toHaveAttribute('aria-invalid', 'true');
  await expect(dialog.getByText('Start with + or 00 and the country code: 10 to 15 digits.')).toBeVisible();
  await expect(save()).toBeDisabled();
  await page.screenshot({ ...shot(`phone-zero-number-no-region-${info.project.name}`) });
  await phone().fill('+20 100 123 4567');
  await expect(save()).toBeEnabled();
});

// Ben, 25 Nov 2026: item cost "1,500 saves as 1500 (but gives me the same error message for 10)". Every money box reads text the same
// way (AmountField, parseAmount); a taken item code is named instead of "a value is not valid".
test('item cost: 10 and 1,500 both save; letters can not be typed; a taken code is named', async ({ page }, info) => {
  const open = async () => {
    await page.getByText('Opening stock for a new item').first().click();
    return page.getByRole('dialog');
  };
  await page.goto('/inventory/receive');
  for (const [code, cost] of [
    ['COST-10', '10'],
    ['COST-1500', '1,500'],
  ] as const) {
    const dialog = await open();
    await dialog.getByLabel('SKU').fill(code);
    await dialog.getByLabel('Name', { exact: true }).fill(`Cost test ${cost}`);
    await dialog.getByLabel(/Opening stock/).fill('5');
    const box = dialog.getByLabel(/Unit cost/);
    await box.pressSequentially(cost);
    await expect(box).toHaveValue(cost);
    await expect(box).toHaveAttribute('aria-invalid', 'false');
    await page.screenshot({ ...shot(`item-cost-${code.toLowerCase()}-typed-${info.project.name}`) });
    await dialog.getByRole('button', { name: 'Add item' }).click();
    await expect(dialog).toHaveCount(0);
  }
  const dialog = await open();
  const box = dialog.getByLabel(/Unit cost/);
  await box.pressSequentially('1o.5x');
  await expect(box).toHaveValue('1.5');
  await box.fill('');
  await box.pressSequentially('12.345');
  await expect(dialog.getByText('At most 2 digits after the point.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Add item' })).toBeDisabled();
  await page.screenshot({ ...shot(`item-cost-three-decimals-${info.project.name}`) });
  await box.fill('10');
  await dialog.getByLabel('SKU').fill('COST-10');
  await dialog.getByLabel('Name', { exact: true }).fill('Same code again');
  await dialog.getByRole('button', { name: 'Add item' }).click();
  await expect(dialog.getByText(/This item code is already used; choose another code: COST-10/)).toBeVisible();
  await page.screenshot({ ...shot(`item-code-taken-${info.project.name}`) });
});

// Ben, 30 Nov 2026: "This is an Egypt-first ERP but allow regionals": in a company of another country a 9-digit local landline is fine.
test('a company in the UAE: a 9-digit local landline is accepted, 8 digits are not', async ({ page }, info) => {
  await page.goto('/settings');
  const form = page.locator('form.form-card', { has: page.getByRole('heading', { name: 'Company profile, region and formats' }) });
  await form.getByLabel('Where does your company work?').selectOption('AE');
  await form.getByRole('button', { name: 'Save changes' }).click();
  await expect(form.getByText('Saved.')).toBeVisible();
  await page.evaluate(() => {
    window.history.pushState({}, '', '/sales/customers');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await page.getByRole('button', { name: /^Edit / }).first().click();
  const dialog = page.getByRole('dialog');
  const phone = dialog.getByLabel(/Phone/);
  await phone.fill('04 555 010');
  await phone.blur();
  await expect(phone).toHaveAttribute('aria-invalid', 'true');
  await expect(dialog.getByText(/In United Arab Emirates: 0 and the number, 9 to 15 digits/)).toBeVisible();
  await phone.fill('04 555 0102');
  await expect(phone).not.toHaveAttribute('aria-invalid', 'true');
  await expect(dialog.getByRole('button', { name: 'Save changes' })).toBeEnabled();
  await page.screenshot({ ...shot(`phone-uae-nine-digits-${info.project.name}`) });
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toHaveCount(0);
});
