// Netto reale della reperibilità = netto annuo CON la reperibilità − netto annuo SENZA.
// Così l'app tiene conto di scaglioni IRPEF e detrazioni che calano col reddito.
// Regole IRPEF 2026 (lavoro dipendente). Aggiornare se cambia la legge di bilancio.

export interface ParametriFiscali {
  imponibileIrpefAnnuo: number; // imponibile IRPEF dell'anno SENZA questa reperibilità
                                // (busta di dicembre, "PROGRESSIVI ANNO · IMPONIBILE": 2026 = 32.858,01)
  aliquotaContributi: number; // contributi a carico tuo sulla busta (tua busta 2026: 0.1026)
  addizionali: number;        // regionale + comunale, es. 0.03; 0 se non le vuoi stimare
}

const SCAGLIONI = [
  { fino: 28000, aliquota: 0.23 },
  { fino: 50000, aliquota: 0.33 },
  { fino: Infinity, aliquota: 0.43 },
];

function irpefLorda(r: number): number {
  let imposta = 0, base = 0;
  for (const s of SCAGLIONI) {
    if (r <= base) break;
    imposta += (Math.min(r, s.fino) - base) * s.aliquota;
    base = s.fino;
  }
  return imposta;
}

// Detrazione per lavoro dipendente (art. 13 TUIR), anno intero
function detrazioneLavoro(r: number): number {
  let d = 0;
  if (r <= 15000) d = 1955;
  else if (r <= 28000) d = 1910 + 1190 * (28000 - r) / 13000;
  else if (r <= 50000) d = 1910 * (50000 - r) / 22000;
  if (r > 25000 && r <= 35000) d += 65;
  return d;
}

// Ulteriore detrazione "cuneo fiscale" (L. 207/2024), voce 84W7 in busta
function ulterioreDetrazione(r: number): number {
  if (r > 20000 && r <= 32000) return 1000;
  if (r > 32000 && r < 40000) return 1000 * (40000 - r) / 8000;
  return 0;
}

function imposte(imponibile: number, p: ParametriFiscali): number {
  const irpef = Math.max(0, irpefLorda(imponibile) - detrazioneLavoro(imponibile) - ulterioreDetrazione(imponibile));
  return irpef + imponibile * p.addizionali;
}

export function nettoReperibilita(lordoRep: number, p: ParametriFiscali): number {
  const imponibileRep = lordoRep * (1 - p.aliquotaContributi);
  const tasse = imposte(p.imponibileIrpefAnnuo + imponibileRep, p) - imposte(p.imponibileIrpefAnnuo, p);
  return Math.round((imponibileRep - tasse) * 100) / 100;
}
