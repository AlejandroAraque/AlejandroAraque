import { describe, expect, it } from 'vitest';
import { diaSemana, diasEntre, hoy, horaMadrid, lunesDe, sumarDias } from './fecha';

describe('fechas en Madrid', () => {
  it('usa el día de Madrid, no el de UTC', () => {
    // 23:30 UTC del 31-dic = 00:30 del 1-ene en Madrid (invierno, UTC+1)
    expect(hoy(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01');
    // 22:30 UTC del 30-jun = 00:30 del 1-jul en Madrid (verano, UTC+2)
    expect(hoy(new Date('2026-06-30T22:30:00Z'))).toBe('2026-07-01');
    expect(horaMadrid(new Date('2026-06-30T22:30:00Z'))).toBe(0);
  });
  it('semana de lunes a domingo', () => {
    expect(diaSemana('2026-12-21')).toBe(0); // lunes
    expect(diaSemana('2026-12-20')).toBe(6); // domingo
    expect(lunesDe('2026-12-20')).toBe('2026-12-14');
    expect(lunesDe('2026-12-21')).toBe('2026-12-21');
  });
  it('suma días cruzando el cambio de hora y el año', () => {
    expect(sumarDias('2026-03-28', 2)).toBe('2026-03-30');
    expect(sumarDias('2026-12-30', 3)).toBe('2027-01-02');
    expect(diasEntre('2026-10-24', '2026-10-26')).toBe(2);
  });
});
