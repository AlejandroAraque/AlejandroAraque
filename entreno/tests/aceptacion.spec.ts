import { expect, test, type Page } from '@playwright/test';

async function irAPierna(page: Page) {
  await page.getByRole('button', { name: 'Hoy' }).click();
  await page.locator('.day').first().click();
}

test('cerrar la app a mitad de escritura no pierde lo escrito', async ({ page }) => {
  await page.goto('/');
  await irAPierna(page);
  const kg = page.getByLabel(/^Kilos, serie 1,/).first();
  const etiqueta = (await kg.getAttribute('aria-label'))!;
  await kg.fill('37,5');
  // La app pasa a segundo plano y el sistema la cierra antes de la espera del guardado
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(150);
  await page.reload();
  await irAPierna(page);
  await expect(page.getByLabel(etiqueta)).toHaveValue('37,5');
});

/** Elementos táctiles visibles de menos de 44 × 44 px. */
async function pequenos(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href], summary, [role="button"], label.archivo')]
      .filter((e) => {
        if (e instanceof HTMLInputElement && e.type === 'file') return false; // va dentro de su etiqueta
        // Una casilla dentro de su etiqueta se toca por toda la etiqueta
        const objetivo = e instanceof HTMLInputElement && /checkbox|radio/.test(e.type) && e.closest('label') ? e.closest('label')! : e;
        const r = objetivo.getBoundingClientRect();
        if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden') return false;
        return r.height < 44 || r.width < 44;
      })
      .map((e) => `${e.tagName.toLowerCase()} «${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40)}» ${Math.round(e.getBoundingClientRect().width)}×${Math.round(e.getBoundingClientRect().height)}`),
  );
}

test('375 px: objetivos de 44 px, teclado numérico y sin scroll horizontal en todas las pestañas', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('/');
  const fallos: string[] = [];
  const revisar = async (donde: string) => {
    for (const p of await pequenos(page)) fallos.push(`${donde}: ${p}`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `scroll horizontal en ${donde}`).toBe(true);
  };

  await irAPierna(page);
  // Abrimos las herramientas de un ejercicio y el semáforo para revisarlos también
  await page.getByLabel(/^Dolor de rodilla, serie 1,/).first().fill('4');
  await page.getByLabel(/^Dolor de rodilla, serie 1,/).first().blur();
  await page.getByRole('button', { name: 'Cambiar semana' }).click();
  await page.getByRole('button', { name: 'Cambiar este día' }).click();
  await revisar('Hoy');
  // Los campos numéricos sacan el teclado numérico
  const modos = await page.evaluate(() => [...document.querySelectorAll('.serie input')].map((i) => i.getAttribute('inputmode')));
  expect(modos.length).toBeGreaterThan(0);
  expect(modos.every((m) => m === 'decimal' || m === 'numeric')).toBe(true);

  await page.getByRole('button', { name: 'Ejercicios' }).click();
  await page.locator('.ex-cat .exbtn').first().click();
  await revisar('Ejercicios');
  await page.getByRole('button', { name: 'Progreso' }).click();
  await revisar('Progreso');
  await page.getByRole('button', { name: 'Datos' }).click();
  await page.locator('.ed-botones button[aria-label^="Editar"]').first().click();
  await page.getByRole('button', { name: '+ Nueva rutina' }).click();
  await revisar('Datos');
  expect(fallos).toEqual([]);
});
