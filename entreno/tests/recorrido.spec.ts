import { expect, test, type Page } from '@playwright/test';

const grupo = (page: Page, ejercicio: string) => page.getByRole('group', { name: `Series de ${ejercicio}` });

test('instalable y sin red: carga el plan y registra el service worker', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Semana de entreno' })).toBeVisible();
  await expect(page.locator('.day')).toHaveCount(7);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.day')).toHaveCount(7);
  await page.getByRole('button', { name: 'Ejercicios' }).click();
  await page.getByPlaceholder('Buscar ejercicio').fill('nordico');
  await page.getByRole('button', { name: /Nórdico de isquio/ }).click();
  await expect(page.locator('.frames svg')).toHaveCount(2);
});

test('registra una sesión de pierna con semáforo, descanso, notas y progreso', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  // Semana sin partido y sin futsal: lunes = pierna
  await page.getByRole('button', { name: 'Cambiar semana' }).click();
  await page.getByRole('group', { name: 'Partido' }).getByRole('button', { name: 'Sin partido' }).click();
  await page.getByRole('group', { name: 'Entrenos de futsal' }).getByRole('button', { name: 'Ninguno' }).click();
  await page.getByRole('button', { name: 'Listo' }).click();
  await expect(page.getByText('Futsal: Ninguno')).toBeVisible();
  await page.locator('.day').first().click();
  await expect(page.getByRole('heading', { level: 2, name: 'Pierna' })).toBeVisible();
  await expect(page.getByText('Extra si no hay partido')).toBeVisible();

  const hip = grupo(page, 'Hip thrust con barra');
  await hip.getByLabel('Kilos, serie 1, Hip thrust con barra').fill('100');
  await hip.getByLabel('Reps, serie 1, Hip thrust con barra').fill('6');
  await hip.getByLabel('RIR, serie 1, Hip thrust con barra').fill('2');
  await hip.getByLabel('Serie 1 hecha').click();
  await expect(hip.getByLabel('Serie 1 hecha')).toHaveAttribute('aria-pressed', 'true');
  // Superserie con las dominadas: no hay descanso hasta hacer la serie de la pareja
  await expect(page.getByRole('status').filter({ hasText: 'Ahora: Dominadas · serie 1' })).toBeVisible();
  await expect(page.getByRole('timer')).toHaveCount(0);
  const dom = grupo(page, 'Dominadas');
  await dom.getByLabel('Reps, serie 1, Dominadas').fill('6');
  await dom.getByLabel('Serie 1 hecha').click();
  await expect(page.getByRole('timer')).toContainText('Descanso');
  await page.getByRole('button', { name: 'Saltar' }).click();
  for (const n of [2, 3]) {
    await hip.getByLabel(`Kilos, serie ${n}, Hip thrust con barra`).fill('100');
    await hip.getByLabel(`Reps, serie ${n}, Hip thrust con barra`).fill('6');
    await hip.getByLabel(`RIR, serie ${n}, Hip thrust con barra`).fill('2');
    await hip.getByLabel(`Serie ${n} hecha`).click();
  }
  await expect(page.getByRole('button', { name: 'Ejercicio hecho: Hip thrust con barra' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/^1 de \d+ hechos$/)).toBeVisible();

  // Semáforo amarillo con dolor 4 en la búlgara
  const bul = grupo(page, 'Búlgara con torso inclinado');
  await bul.getByLabel('Kilos, serie 1, Búlgara con torso inclinado').fill('20');
  await bul.getByLabel('Reps, serie 1, Búlgara con torso inclinado').fill('8');
  await bul.getByLabel('Dolor de rodilla, serie 1, Búlgara con torso inclinado').fill('4');
  await bul.getByLabel('Serie 1 hecha').click();
  await expect(page.getByRole('alert').filter({ hasText: 'baja un 25 %' })).toContainText('15 kg');
  // El dolor del día se precarga en la siguiente serie
  await expect(bul.getByLabel('Dolor de rodilla, serie 2, Búlgara con torso inclinado')).toHaveValue('4');
  await page.getByRole('button', { name: 'Aplicar a las siguientes' }).click();
  await expect(bul.getByLabel('Kilos, serie 2, Búlgara con torso inclinado')).toHaveValue('15');
  await expect(bul.getByLabel('Kilos, serie 3, Búlgara con torso inclinado')).toHaveValue('15');

  // Notas
  await page.getByLabel('Para el próximo día (aparecerá arriba la próxima vez)').first().fill('Probar búlgara más corta');
  await page.getByLabel('Notas de la sesión').first().click();

  // Cerrar y volver: nada se pierde, también sin red
  await page.waitForTimeout(900);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Cambiar semana' }).waitFor();
  await page.locator('.day').first().click();
  await expect(grupo(page, 'Hip thrust con barra').getByLabel('Kilos, serie 3, Hip thrust con barra')).toHaveValue('100');
  await expect(page.getByLabel('Para el próximo día (aparecerá arriba la próxima vez)').first()).toHaveValue('Probar búlgara más corta');

  // Progreso
  await page.getByRole('button', { name: 'Progreso' }).click();
  await expect(page.getByRole('heading', { name: 'Recomendaciones' })).toBeVisible();
  await expect(page.locator('.rec').filter({ hasText: 'Búlgara con torso inclinado: dolor 4/10' })).toBeVisible();
  // 3 series de hip thrust + 1 de búlgara (pierna y glúteo); semana sin futsal ni partido → referencia 6-12
  await expect(page.locator('.vol-fila').filter({ hasText: 'Glúteo' })).toContainText('4/6-12');
  await expect(page.locator('.vol-fila').filter({ hasText: 'Pierna' })).toContainText('1/12-18');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
