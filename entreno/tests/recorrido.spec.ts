import { expect, test } from '@playwright/test';

test('abre, carga el plan, registra el service worker y funciona sin red', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Semana de entreno' })).toBeVisible();
  await expect(page.locator('.day')).toHaveCount(7);
  // Sin scroll horizontal a 375-390 px
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // ya controlada por el SW

  await page.getByRole('button', { name: 'Ejercicios' }).click();
  await page.getByPlaceholder('Buscar ejercicio').fill('nordico');
  await page.getByRole('button', { name: /Nórdico de isquio/ }).click();
  await expect(page.locator('.frames svg')).toHaveCount(2);

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.day')).toHaveCount(7);
  await page.getByRole('button', { name: 'Datos' }).click();
  await expect(page.getByText('113 ejercicios')).toBeVisible();
});
