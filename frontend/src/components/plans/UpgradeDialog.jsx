import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { upgradeService } from '../../services/upgrade.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import { getErrorMessage } from '../../services/api.js';
import PaymentMethods from './PaymentMethods.jsx';
import { getPaymentMethods } from '../../lib/paymentMethods.js';
import { buildPassRequestMessage, buildWhatsAppUrl } from '../../lib/whatsapp.js';
import { PLAN_CATALOG } from '../../lib/plans.js';

export default function UpgradeDialog({ open, onClose, planRequested = 'event_pass', eventId = null }) {
  const planDef = PLAN_CATALOG[planRequested] || null;
  const planName = planDef?.id === 'pro' ? 'Pro' : "Pass Événement";
  const priceFcfa = planDef?.priceFcfa ?? null;
  const whatsappHref = buildWhatsAppUrl(buildPassRequestMessage(planName, priceFcfa));
  const toast = useToast();
  const [info, setInfo] = useState({ waveLink: null, orangeNumber: null, whatsapp: null });
  const [form, setForm] = useState({ payerPhone: '', transactionRef: '', amount: '' });
  const [loading, setLoading] = useState(false);
  const [reference, setReference] = useState(null);

  useEffect(() => {
    if (open) {
      upgradeService.paymentInfo().then(setInfo).catch(() => {});
    }
  }, [open]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const req = await upgradeService.createRequest({
        planRequested,
        eventId,
        payerPhone: form.payerPhone,
        transactionRef: form.transactionRef,
        amount: form.amount ? Number(form.amount) : undefined,
      });
      setReference(req.reference);
      toast.success("Demande envoyée. Après vérification du paiement.");
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-3 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-card border border-line bg-surface/95 p-5 shadow-glass backdrop-blur-glass sm:p-6">
        <button className="absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-paper/70 hover:text-ink" onClick={onClose} aria-label="Fermer"><X size={18} /></button>
        <h2 className="mb-2 pr-10 text-2xl font-bold text-ink">Passer au Premium</h2>
        <p className="mb-4 text-base text-muted">Choisissez un moyen de paiement puis confirmez votre demande. Pour le contact WhatsApp, le message est pré-rempli avec la formule.</p>
        {reference && (
          <div className="mb-3 rounded-card border border-gold/25 bg-gold/10 px-3 py-2 text-base text-ink">
            Code de référence : <span className="font-mono font-semibold">{reference}</span>
          </div>
        )}
        <PaymentMethods methods={getPaymentMethods(info)} layout="list" />
        <div className="mb-4 mt-3 flex flex-wrap gap-2 text-base">
          <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="btn-outline min-h-[44px] px-3 text-sm">
            WhatsApp (message pré-rempli)
          </a>
          <Link to="/tarifs" onClick={onClose} className="btn-outline min-h-[44px] px-3 text-sm">
            Voir les formules
          </Link>
        </div>
        {!reference ? (
          <form onSubmit={handleSubmit} className="space-y-3">
            <input className="input" placeholder="Numéro de paiement" value={form.payerPhone} onChange={(e)=>setForm({...form,payerPhone:e.target.value})} required />
            <input className="input" placeholder="Référence de transaction" value={form.transactionRef} onChange={(e)=>setForm({...form,transactionRef:e.target.value})} required />
            <input className="input" placeholder="Montant (FCFA)" value={form.amount} onChange={(e)=>setForm({...form,amount:e.target.value})} />
            <button className="btn-primary w-full" disabled={loading}>{loading ? 'Envoi...' : "J&apos;ai payé"}</button>
            <p className="text-sm text-muted">Aucun message ne promet un délai d&apos;activation ; après vérification du paiement.</p>
          </form>
        ) : (
          <button className="btn-outline w-full" onClick={onClose}>Fermer</button>
        )}
      </div>
    </div>
  );
}
