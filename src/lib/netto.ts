import { Settings } from '../types';
import { nettoReperibilita } from './nettoReperibilita';

/**
 * ============================================================================
 *  NETTO DEL MESE
 * ============================================================================
 *  Collega nettoReperibilita.ts alle impostazioni dell'utente.
 *
 *  Il netto si calcola sul lordo TOTALE del mese (reperibilità + interventi):
 *  le imposte sono progressive, quindi il netto di due voci calcolate
 *  separatamente non è la somma dei loro netti.
 *
 *  L'imponibile annuo impostato comprende già la reperibilità del mese, quindi
 *  la si toglie prima di confrontare "con" e "senza".
 */

export const DEFAULT_ON_CALL_RATE = '3,5361';
export const DEFAULT_IMPONIBILE_IRPEF_ANNUO = 32858.01;
export const DEFAULT_ALIQUOTA_CONTRIBUTI = 0.1026;
export const DEFAULT_ADDIZIONALI = 0;

export interface FiscalSettings {
  imponibileIrpefAnnuo: number;
  aliquotaContributi: number;
  addizionali: number;
}

const finite = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** Parametri fiscali con i default per chi non li ha ancora salvati. */
export function fiscalSettings(s: Partial<Settings> | undefined): FiscalSettings {
  return {
    imponibileIrpefAnnuo: finite(s?.imponibileIrpefAnnuo, DEFAULT_IMPONIBILE_IRPEF_ANNUO),
    aliquotaContributi: finite(s?.aliquotaContributi, DEFAULT_ALIQUOTA_CONTRIBUTI),
    addizionali: finite(s?.addizionali, DEFAULT_ADDIZIONALI),
  };
}

export const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Netto stimato di un mese, a partire dal suo lordo complessivo.
 * Il lordo è arrotondato al centesimo prima del calcolo, come in busta:
 * 188 h × 3,5361 = 664,7868 → 664,79.
 */
export function nettoMese(lordoMese: number, settings: Partial<Settings> | undefined): number {
  const lordo = round2(lordoMese);
  if (!(lordo > 0)) return 0;
  const f = fiscalSettings(settings);
  return nettoReperibilita(lordo, {
    imponibileIrpefAnnuo: f.imponibileIrpefAnnuo - lordo * (1 - f.aliquotaContributi),
    aliquotaContributi: f.aliquotaContributi,
    addizionali: f.addizionali,
  });
}
