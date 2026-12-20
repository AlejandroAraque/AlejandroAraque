import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const grupo = (page: Page, ejercicio: string) => page.getByRole('group', { name: `Series de ${ejercicio}` });

async function irAPierna(page: Page) {
  await page.getByRole('button', { name: 'Hoy' }).click();
  await page.locator('.day').first().click();
  await expect(page.getByRole('heading', { level: 2, name: 'Pierna' })).toBeVisible();
}

test('editor del plan, exportar, importar y restaurar', async ({ page }) => {
  const dialogos: string[] = [];
  page.on('dialog', (d) => {
    dialogos.push(d.message());
    d.accept();
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Cambiar semana' }).click();
  await page.getByRole('group', { name: 'Partido' }).getByRole('button', { name: 'Sin partido' }).click();
  await page.getByRole('group', { name: 'Entrenos de futsal' }).getByRole('button', { name: 'Ninguno' }).click();
  await page.getByRole('button', { name: 'Listo' }).click();
  await irAPierna(page);

  const nordicos = await grupo(page, 'Nórdico de isquio').count();
  // Una serie registrada antes de tocar el plan
  const hip = grupo(page, 'Hip thrust con barra');
  await hip.getByLabel('Kilos, serie 1, Hip thrust con barra').fill('100');
  await hip.getByLabel('Reps, serie 1, Hip thrust con barra').fill('8');
  await hip.getByLabel('Serie 1 hecha').click();
  await expect(hip.getByLabel('Serie 1 hecha')).toHaveAttribute('aria-pressed', 'true');

  // Editor: dosis, nota, orden y añadir un ejercicio
  await page.getByRole('button', { name: 'Datos' }).click();
  await page.getByLabel('Sesión').selectOption({ label: 'Pierna' });
  await page.getByRole('button', { name: 'Editar Hip thrust con barra' }).click();
  await page.locator('.ed-item').filter({ hasText: 'Hip thrust con barra' }).getByLabel('Dosis').fill('4 × 5-7');
  await page.locator('.ed-item').filter({ hasText: 'Hip thrust con barra' }).getByLabel('Nota').fill('Pausa de 1″ arriba');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.locator('.ed-item').filter({ hasText: 'Hip thrust con barra' })).toContainText('4 × 5-7 · Pausa de 1″ arriba');
  await page.getByRole('button', { name: 'Bajar Hip thrust con barra' }).click();
  const bloqueFuerza = page.locator('.ed-bloque').filter({ hasText: 'Hip thrust con barra' });
  await expect(bloqueFuerza.locator('.ed-item').nth(1)).toContainText('Hip thrust con barra');
  await bloqueFuerza.getByRole('button', { name: '+ Añadir ejercicio' }).click();
  await bloqueFuerza.getByLabel('Buscar en el catálogo').fill('nordico');
  await bloqueFuerza.getByRole('button', { name: /Nórdico de isquio/ }).click();
  await bloqueFuerza.getByLabel('Dosis').fill('3 × 5');
  await bloqueFuerza.getByRole('button', { name: 'Añadir', exact: true }).click();
  await expect(bloqueFuerza.locator('.ed-item').last()).toContainText('Nórdico de isquio');
  await expect(page.getByText('con cambios del editor')).toBeVisible();

  // En Hoy se ve el plan editado y la serie registrada sigue en su ejercicio
  await irAPierna(page);
  await expect(page.getByText('4 × 5-7').first()).toBeVisible();
  await expect(grupo(page, 'Nórdico de isquio')).toHaveCount(nordicos + 1);
  await expect(grupo(page, 'Hip thrust con barra').getByLabel('Kilos, serie 1, Hip thrust con barra')).toHaveValue('100');

  // Exportar
  await page.getByRole('button', { name: 'Datos' }).click();
  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar copia' }).click();
  const archivo = await descarga;
  expect(archivo.suggestedFilename()).toMatch(/^entreno-\d{4}-\d{2}-\d{2}\.json$/);
  const ruta = await archivo.path();
  const copia = JSON.parse(await readFile(ruta, 'utf8'));
  expect(copia.app).toBe('entreno');
  await expect(page.getByText('Última copia:')).toBeVisible();

  // Restaurar el plan original: vuelve la dosis de siempre y se va el nórdico añadido
  await page.getByRole('button', { name: 'Restaurar plan original' }).click();
  await expect(page.getByText('con cambios del editor')).toHaveCount(0);
  await irAPierna(page);
  await expect(grupo(page, 'Nórdico de isquio')).toHaveCount(nordicos);
  // Otra serie después de exportar
  await grupo(page, 'Hip thrust con barra').getByLabel('Serie 2 hecha').click();
  await expect(grupo(page, 'Hip thrust con barra').getByLabel('Serie 2 hecha')).toHaveAttribute('aria-pressed', 'true');

  // Importar la copia: avisa antes y lo deja todo como estaba al exportar
  await page.getByRole('button', { name: 'Datos' }).click();
  await page.locator('.archivo input[type=file]').setInputFiles(ruta);
  await expect(page.getByText('Copia importada.')).toBeVisible();
  const aviso = dialogos.find((m) => m.startsWith('Vas a sustituir'));
  expect(aviso).toContain('1 series hechas');
  await expect(page.getByText('con cambios del editor')).toBeVisible();
  await irAPierna(page);
  await expect(grupo(page, 'Nórdico de isquio')).toHaveCount(nordicos + 1);
  await expect(grupo(page, 'Hip thrust con barra').getByLabel('Serie 1 hecha')).toHaveAttribute('aria-pressed', 'true');
  await expect(grupo(page, 'Hip thrust con barra').getByLabel('Serie 2 hecha')).toHaveAttribute('aria-pressed', 'false');

  // Un archivo que no es una copia se rechaza sin tocar nada
  await page.getByRole('button', { name: 'Datos' }).click();
  await page.locator('.archivo input[type=file]').setInputFiles({ name: 'otra.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await expect(page.getByText('No se puede importar: No es una copia de esta app.')).toBeVisible();
});
