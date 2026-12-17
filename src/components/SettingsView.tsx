import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Wallet, Save, CheckCircle2, AlertCircle, RotateCcw, Heart, Upload, Trash2, Plus } from 'lucide-react';
import { Settings, SolidarityDate } from '../types';
import { format } from 'date-fns';
import { cn } from '../lib/utils';
import { makeSolidarityDate } from '../lib/solidarity';
import { fiscalSettings } from '../lib/netto';

interface SettingsViewProps {
  solidarityDates: SolidarityDate[];
  settings: Settings;
  onUpdateSettings: (settings: Settings) => void;
  onMigrateData: () => Promise<void>;
  onAddSolidarityDates: (dates: SolidarityDate[]) => Promise<void>;
  onDeleteSolidarityDate: (id: string) => Promise<void>;
}

export function SettingsView({
  solidarityDates,
  settings,
  onUpdateSettings,
  onMigrateData,
  onAddSolidarityDates,
  onDeleteSolidarityDate
}: SettingsViewProps) {
  const [localOnCallRate, setLocalOnCallRate] = useState(settings.onCallRate);
  const [localInterventionRate, setLocalInterventionRate] = useState(settings.interventionRate);
  // Parametri fiscali: le percentuali si mostrano come 10,26 e si salvano come 0,1026.
  const toPercentText = (f: number) => String(Math.round(f * 10000) / 100).replace('.', ',');
  const [localImponibile, setLocalImponibile] = useState(() => String(fiscalSettings(settings).imponibileIrpefAnnuo).replace('.', ','));
  const [localContributi, setLocalContributi] = useState(() => toPercentText(fiscalSettings(settings).aliquotaContributi));
  const [localAddizionali, setLocalAddizionali] = useState(() => toPercentText(fiscalSettings(settings).addizionali));
  const [fiscalError, setFiscalError] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [isMigrating, setIsMigrating] = useState(false);
  const [importStatus, setImportStatus] = useState<{ type: 'success' | 'error', message: string } | null>(null);
  const [isImportingSolidarity, setIsImportingSolidarity] = useState(false);
  const solidarityInputRef = useRef<HTMLInputElement>(null);
  const [manualSolidarityDate, setManualSolidarityDate] = useState('');
  const [isAddingSolidarity, setIsAddingSolidarity] = useState(false);

  /** Aggiunta manuale di una singola data, in formato AAAA-MM-GG dal campo data. */
  const handleAddManualSolidarity = async () => {
    const [y, m, d] = manualSolidarityDate.split('-').map(Number);
    if (!y || !m || !d) return;
    const date = makeSolidarityDate(y, m - 1, d);
    if (solidarityDates.some((s) => s.id === date.id)) {
      setImportStatus({ type: 'error', message: `Il ${format(new Date(y, m - 1, d), 'dd/MM/yyyy')} è già una giornata di solidarietà.` });
      setTimeout(() => setImportStatus(null), 5000);
      return;
    }
    setIsAddingSolidarity(true);
    try {
      await onAddSolidarityDates([date]);
      setManualSolidarityDate('');
      setImportStatus({ type: 'success', message: `Aggiunto il ${format(new Date(y, m - 1, d), 'dd/MM/yyyy')}.` });
    } catch {
      setImportStatus({ type: 'error', message: 'Salvataggio non riuscito.' });
    } finally {
      setIsAddingSolidarity(false);
      setTimeout(() => setImportStatus(null), 5000);
    }
  };

  // Prima ne venivano mostrate solo 8, e le altre non erano cancellabili.
  const sortedSolidarityDates = [...solidarityDates].sort((a, b) => a.dateStr.localeCompare(b.dateStr));

  // Sync local state if props change
  useEffect(() => {
    setLocalOnCallRate(settings.onCallRate);
    setLocalInterventionRate(settings.interventionRate);
    const f = fiscalSettings(settings);
    setLocalImponibile(String(f.imponibileIrpefAnnuo).replace('.', ','));
    setLocalContributi(toPercentText(f.aliquotaContributi));
    setLocalAddizionali(toPercentText(f.addizionali));
  }, [settings]);

  const handleSave = () => {
    // "32.858,01" e "32858,01" all'italiana; "32858.01" col punto decimale.
    const num = (v: string) => {
      const t = v.trim().replace(/\s/g, '');
      return Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t);
    };
    const imponibile = num(localImponibile);
    const contributi = num(localContributi);
    const addizionali = num(localAddizionali);
    if (!Number.isFinite(imponibile) || imponibile < 0 || imponibile > 10_000_000) {
      setFiscalError('Imponibile IRPEF annuo non valido.');
      return;
    }
    if (!Number.isFinite(contributi) || contributi < 0 || contributi > 50) {
      setFiscalError('Aliquota contributi non valida (0–50%).');
      return;
    }
    if (!Number.isFinite(addizionali) || addizionali < 0 || addizionali > 20) {
      setFiscalError('Addizionali non valide (0–20%).');
      return;
    }
    if (!/^[0-9]{1,5}([.,][0-9]{1,4})?$/.test(localOnCallRate.trim()) || !/^[0-9]{1,5}([.,][0-9]{1,4})?$/.test(localInterventionRate.trim())) {
      setFiscalError('Tariffe non valide: usa un numero con al massimo 4 decimali, es. 3,5361.');
      return;
    }
    setFiscalError(null);

    onUpdateSettings({
      onCallRate: localOnCallRate.trim(),
      interventionRate: localInterventionRate.trim(),
      // Non più usata per il netto: si conserva il valore salvato.
      taxPercentage: settings.taxPercentage,
      imponibileIrpefAnnuo: Math.round(imponibile * 100) / 100,
      aliquotaContributi: Math.round(contributi * 100) / 10000,
      addizionali: Math.round(addizionali * 100) / 10000,
    });
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  const handleMigrate = async () => {
    if (window.confirm('Questa operazione aggiornerà tutti i vecchi turni al nuovo formato (aggiungendo orari di default). Continuare?')) {
      setIsMigrating(true);
      try {
        await onMigrateData();
        setImportStatus({ type: 'success', message: 'Dati migrati con successo!' });
      } catch (error) {
        setImportStatus({ type: 'error', message: 'Errore durante la migrazione.' });
      } finally {
        setIsMigrating(false);
        setTimeout(() => setImportStatus(null), 5000);
      }
    }
  };

  const handleSolidarityImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImportingSolidarity(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;
      const lines = text.split(/\r?\n/);
      const newDates: SolidarityDate[] = [];

      lines.forEach(line => {
        // Accetta sia DTSTART;VALUE=DATE:20261228 sia DTSTART:20261228T000000Z
        const match = line.match(/^DTSTART[^:]*:(\d{4})(\d{2})(\d{2})/);
        if (match) {
          const year = parseInt(match[1]);
          const month = parseInt(match[2]) - 1; // 0-indexed
          const day = parseInt(match[3]);
          const dateStr = `${match[1]}-${match[2]}-${match[3]}`;
          
          newDates.push({
            id: `solidarity-${dateStr}`,
            day,
            month,
            year,
            dateStr
          });
        }
      });

      // Il file puo' contenere piu' volte la stessa data (es. eventi ricorrenti).
      const uniqueDates = Array.from(new Map(newDates.map((d) => [d.id, d])).values());

      if (uniqueDates.length > 0) {
        try {
          await onAddSolidarityDates(uniqueDates);
          setImportStatus({ type: 'success', message: `Importate ${uniqueDates.length} date di solidarietà!` });
        } catch (error) {
          setImportStatus({ type: 'error', message: 'Errore durante l\'importazione della solidarietà.' });
        }
      } else {
        setImportStatus({ type: 'error', message: 'Nessuna data valida trovata nel file .ics.' });
      }
      setIsImportingSolidarity(false);
      if (solidarityInputRef.current) solidarityInputRef.current.value = '';
      setTimeout(() => setImportStatus(null), 5000);
    };
    reader.readAsText(file);
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-8 max-w-5xl"
    >
      <div>
        <h2 className="text-4xl font-bold font-headline mb-2">Impostazioni</h2>
        <p className="text-on-surface-variant max-w-2xl">
          Configura i parametri fondamentali per il calcolo delle tue spettanze e gestisci l'importazione dei dati.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8">
        {/* Tariffe Card */}
        <div className="p-8 rounded-2xl bg-surface-container-low border border-outline-variant/10 space-y-8 architectural-shadow">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Wallet className="w-5 h-5" />
            </div>
            <h3 className="text-xl font-bold font-headline">Impostazioni Tariffe</h3>
          </div>

          {importStatus && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn(
                "p-4 rounded-xl flex items-center gap-3 text-sm font-bold",
                importStatus.type === 'success' ? "bg-primary/10 text-primary" : "bg-error/10 text-error"
              )}
            >
              {importStatus.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
              {importStatus.message}
            </motion.div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="block text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Tariffa Oraria Reperibilità</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-on-surface font-bold">€</span>
                <input 
                  type="text" 
                  value={localOnCallRate}
                  onChange={(e) => setLocalOnCallRate(e.target.value)}
                  className="w-full bg-surface-container-lowest border border-outline-variant/20 rounded-xl py-4 pl-10 pr-4 text-xl font-bold focus:outline-none focus:border-primary/50 transition-all"
                />
              </div>
              <p className="text-[10px] text-on-surface-variant italic">Indennità per ogni ora di disponibilità.</p>
            </div>

            <div className="space-y-2">
              <label className="block text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Tariffa Oraria Interventi</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-on-surface font-bold">€</span>
                <input 
                  type="text" 
                  value={localInterventionRate}
                  onChange={(e) => setLocalInterventionRate(e.target.value)}
                  className="w-full bg-surface-container-lowest border border-outline-variant/20 rounded-xl py-4 pl-10 pr-4 text-xl font-bold focus:outline-none focus:border-primary/50 transition-all"
                />
              </div>
              <p className="text-[10px] text-on-surface-variant italic">Compenso per ore di lavoro effettivo.</p>
            </div>
          </div>

          {/* Parametri per il netto: scaglioni IRPEF e detrazioni (lib/netto.ts). */}
          <div className="pt-4 space-y-4">
            <div>
              <p className="block text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Calcolo del netto</p>
              <p className="text-[10px] text-on-surface-variant mt-1">Scaglioni IRPEF 2026 e detrazioni per lavoro dipendente.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  label: 'Imponibile IRPEF annuo',
                  value: localImponibile,
                  set: setLocalImponibile,
                  unit: '€',
                  help: 'Busta di dicembre, riga PROGRESSIVI ANNO, colonna Imponibile',
                },
                {
                  label: 'Aliquota contributi',
                  value: localContributi,
                  set: setLocalContributi,
                  unit: '%',
                  help: 'Contributi a tuo carico in busta.',
                },
                {
                  label: 'Addizionali regionale + comunale',
                  value: localAddizionali,
                  set: setLocalAddizionali,
                  unit: '%',
                  help: 'Lascia 0 per non stimarle.',
                },
              ].map((f) => (
                <div key={f.label} className="space-y-2">
                  <label className="block text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">{f.label}</label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={f.value}
                      onChange={(e) => { f.set(e.target.value); setFiscalError(null); }}
                      className="w-full bg-surface-container-lowest border border-outline-variant/20 rounded-xl py-3 pl-4 pr-10 text-right font-bold focus:outline-none focus:border-primary/50 transition-all"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-on-surface font-bold">{f.unit}</span>
                  </div>
                  <p className="text-[10px] text-on-surface-variant italic">{f.help}</p>
                </div>
              ))}
            </div>
            {fiscalError && <p className="text-xs font-bold text-error">{fiscalError}</p>}
          </div>

          <div className="pt-6 border-t border-outline-variant/10 flex justify-end items-center gap-4">
            <button 
              onClick={handleMigrate}
              disabled={isMigrating}
              className="flex items-center gap-2 px-6 py-3 bg-surface-container-highest text-on-surface rounded-xl font-bold text-sm hover:bg-surface-container-high transition-all disabled:opacity-50"
            >
              <RotateCcw className={cn("w-4 h-4", isMigrating && "animate-spin")} />
              {isMigrating ? 'Migrazione...' : 'Migra Vecchi Dati'}
            </button>
            {isSaved && (
              <motion.div 
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center gap-2 text-primary font-bold text-sm"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Tariffe Salvate!</span>
              </motion.div>
            )}
            <button 
              onClick={handleSave}
              className="flex items-center gap-2 px-8 py-3 bg-primary text-on-primary rounded-xl font-bold text-sm hover:opacity-90 transition-all shadow-lg shadow-primary/20"
            >
              <Save className="w-4 h-4" />
              Salva Tariffe
            </button>
          </div>
        </div>

        {/* Solidarity Card */}
        <div className="p-8 rounded-2xl bg-surface-container-low border border-outline-variant/10 space-y-8 architectural-shadow">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500">
                <Heart className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xl font-bold font-headline">Giornate di Solidarietà</h3>
                <p className="text-[10px] text-on-surface-variant uppercase tracking-widest font-bold mt-1">Import da .ics e modifiche manuali</p>
              </div>
            </div>
            
            <input 
              type="file" 
              accept=".ics" 
              className="hidden" 
              ref={solidarityInputRef}
              onChange={handleSolidarityImport}
            />
            
            <button 
              onClick={() => solidarityInputRef.current?.click()}
              disabled={isImportingSolidarity}
              className="flex items-center gap-2 px-6 py-3 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:opacity-90 transition-all shadow-lg shadow-emerald-600/20 disabled:opacity-50"
            >
              <Upload className={cn("w-4 h-4", isImportingSolidarity && "animate-bounce")} />
              {isImportingSolidarity ? 'Importazione...' : 'Carica File .ics'}
            </button>
          </div>

          <div className="space-y-4">
            <p className="text-sm text-on-surface-variant leading-relaxed">
              Carica il file del calendario per visualizzare i giorni di solidarietà direttamente nel tuo calendario. 
              I giorni verranno evidenziati in <b>Verde Smeraldo</b>. Puoi anche aggiungere o togliere una
              singola data qui sotto, oppure direttamente dal giorno nel calendario.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="date"
                value={manualSolidarityDate}
                onChange={(e) => setManualSolidarityDate(e.target.value)}
                aria-label="Data di solidarietà da aggiungere"
                className="bg-surface-container-lowest border border-outline-variant/20 rounded-xl px-4 py-2.5 text-sm text-on-surface [color-scheme:dark] focus:outline-none focus:border-emerald-500/60"
              />
              <button
                onClick={handleAddManualSolidarity}
                disabled={!manualSolidarityDate || isAddingSolidarity}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-emerald-500 border border-emerald-500/30 hover:bg-emerald-500/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Plus className="w-4 h-4" />
                Aggiungi data
              </button>
            </div>

            <p className="text-[11px] text-on-surface-variant/70">
              Attenzione: reimportare il file .ics riaggiunge tutte le date che contiene, comprese quelle tolte a mano.
            </p>

            {solidarityDates.length > 0 && (
              <div className="pt-4 border-t border-outline-variant/10">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">Date ({solidarityDates.length})</h4>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-72 overflow-y-auto pr-1">
                  {sortedSolidarityDates.map((date) => (
                    <div key={date.id} className="flex items-center justify-between p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/10 group">
                      <span className="text-xs font-bold">{format(new Date(date.year, date.month, date.day), 'dd/MM/yyyy')}</span>
                      <button 
                        onClick={() => onDeleteSolidarityDate(date.id)}
                        aria-label={`Elimina la data ${date.dateStr}`}
                        className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error/10 transition-all opacity-60 group-hover:opacity-100 focus-visible:opacity-100"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
