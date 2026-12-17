import { nettoReperibilita } from '../src/lib/nettoReperibilita';
import { nettoMese, round2, fiscalSettings, DEFAULT_ON_CALL_RATE } from '../src/lib/netto';
import { parseRate } from '../src/lib/hours';

let pass = 0, fail = 0;
const eq = (n: string, g: unknown, w: unknown) => {
  const ok = JSON.stringify(g) === JSON.stringify(w); ok ? pass++ : fail++;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${n.padEnd(62)} ${ok ? '' : `got=${JSON.stringify(g)} want=${JSON.stringify(w)}`}`);
};

console.log('-- Valori richiesti --');
eq('188 h × 3,5361 = 664,79', round2(188 * parseRate(DEFAULT_ON_CALL_RATE)), 664.79);
eq('netto 664,79, imponibile 32858,01 − 664,79×0,8974 = 273,34',
  nettoReperibilita(664.79, { imponibileIrpefAnnuo: 32858.01 - 664.79 * 0.8974, aliquotaContributi: 0.1026, addizionali: 0 }), 273.34);
eq('netto 664,79, imponibile 30000 = 347,92',
  nettoReperibilita(664.79, { imponibileIrpefAnnuo: 30000, aliquotaContributi: 0.1026, addizionali: 0 }), 347.92);

console.log('\n-- Collegamento alle impostazioni --');
eq('nettoMese con i default = 273,34', nettoMese(664.79, {}), 273.34);
eq('il lordo non arrotondato (664,7868) dà lo stesso netto', nettoMese(188 * 3.5361, {}), 273.34);
eq('impostazioni mancanti -> default', fiscalSettings({ onCallRate: '3,54', interventionRate: '17', taxPercentage: 44 }),
  { imponibileIrpefAnnuo: 32858.01, aliquotaContributi: 0.1026, addizionali: 0 });
eq('lordo zero -> netto zero', nettoMese(0, {}), 0);
eq('le addizionali riducono il netto', nettoMese(664.79, { addizionali: 0.03 }) < 273.34, true);

console.log(`\n${pass} passati, ${fail} falliti`);
process.exit(fail === 0 ? 0 : 1);
