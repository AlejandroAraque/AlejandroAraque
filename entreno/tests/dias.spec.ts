import { expect, test, type Page } from '@playwright/test';

const dia = (page: Page, nombre: string) => page.locator('.week').getByRole('button', { name: new RegExp(`^${nombre} \\d+:`) });
const titulo = (page: Page) => page.getByRole('heading', { level: 2 });

test('intercambiar días, partido aplazado y rutina propia', async ({ page }) => {
  page.on('dialog', (d) => d.accept());
  await page.goto('/');

  // Lunes (pierna) ↔ miércoles (Sup A)
  await dia(page, 'Lunes').click();
  await expect(titulo(page)).toHaveText('Pierna');
  await page.getByRole('button', { name: 'Cambiar este día' }).click();
  await page.getByRole('button', { name: /^Intercambiar con miércoles \d+: Superior A/ }).click();
  await expect(titulo(page)).toHaveText('Superior A · empuje');
  await expect(dia(page, 'Lunes')).toHaveAccessibleName(/Superior A · empuje, cambiado/);
  await expect(dia(page, 'Miércoles')).toHaveAccessibleName(/: Pierna, cambiado/);
  await expect(page.getByText('Cambiado a mano')).toBeVisible();

  // Partido aplazado del sábado al jueves
  await dia(page, 'Sábado').click();
  await page.getByRole('button', { name: 'Cambiar este día' }).click();
  const sesiones = page.getByRole('group', { name: 'Sesiones del día' });
  await sesiones.getByRole('button', { name: /^Partido/ }).click(); // quitar
  await sesiones.getByRole('button', { name: /^Descanso/ }).click();
  await page.getByRole('button', { name: 'Guardar este día' }).click();
  await expect(titulo(page)).toHaveText('Descanso');
  await dia(page, 'Jueves').click();
  await page.getByRole('button', { name: 'Cambiar este día' }).click();
  for (const b of await sesiones.getByRole('button', { pressed: true }).all()) await b.click();
  await sesiones.getByRole('button', { name: /^Partido/ }).click();
  await page.getByRole('button', { name: 'Guardar este día' }).click();
  await expect(titulo(page)).toHaveText('Partido');

  // Volver al plan deshace el cambio de un día
  await dia(page, 'Lunes').click();
  await page.getByRole('button', { name: 'Cambiar este día' }).click();
  await page.getByRole('button', { name: 'Volver al plan' }).click();
  await expect(titulo(page)).toHaveText('Pierna');
  await expect(dia(page, 'Lunes')).not.toHaveAccessibleName(/cambiado/);

  // Rutina propia copiando Superior B, con un ejercicio más
  await page.getByRole('button', { name: 'Datos' }).click();
  await page.getByRole('button', { name: '+ Nueva rutina' }).click();
  await page.getByLabel('Nombre', { exact: true }).fill('Tirón en el hotel');
  await page.getByLabel('Nombre corto (para la tira de días)').fill('Hotel');
  await page.getByLabel('Empezar').selectOption({ label: 'Copiando Superior B · tirón' });
  await page.getByRole('button', { name: 'Verde' }).click();
  await page.getByRole('button', { name: 'Crear rutina' }).click();
  await expect(page.getByLabel('Sesión')).toHaveValue(/^r-/);
  await expect(page.getByText('con cambios del editor')).toHaveCount(0);
  const ultimo = page.locator('.ed-bloque').last();
  await ultimo.getByRole('button', { name: '+ Añadir ejercicio' }).click();
  await ultimo.getByLabel('Buscar en el catálogo').fill('pallof');
  await ultimo.locator('.opts .opt').first().click();
  await ultimo.getByRole('button', { name: 'Añadir', exact: true }).click();

  // Usarla el viernes
  await page.getByRole('button', { name: 'Hoy' }).click();
  await dia(page, 'Viernes').click();
  await page.getByRole('button', { name: 'Cambiar este día' }).click();
  for (const b of await sesiones.getByRole('button', { pressed: true }).all()) await b.click();
  await sesiones.getByRole('button', { name: /^Tirón en el hotel/ }).click();
  await page.getByRole('button', { name: 'Guardar este día' }).click();
  await expect(titulo(page)).toHaveText('Tirón en el hotel');
  await expect(dia(page, 'Viernes')).toContainText('Hotel');
  await expect(page.getByRole('group', { name: /^Series de Pallof/ })).toBeVisible();
  // Se puede registrar en ella
  const kg = page.getByLabel(/^Kilos, serie 1,/).first();
  await kg.fill('20');
  await page.getByRole('button', { name: 'Serie 1 hecha' }).first().click();
  await expect(page.getByRole('button', { name: 'Serie 1 hecha' }).first()).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await dia(page, 'Viernes').click();
  await expect(titulo(page)).toHaveText('Tirón en el hotel');
  await expect(page.getByLabel(/^Kilos, serie 1,/).first()).toHaveValue('20');
});
