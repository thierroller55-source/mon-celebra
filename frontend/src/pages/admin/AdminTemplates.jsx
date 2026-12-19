import { useEffect, useState } from 'react';
import {
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { adminService } from '../../services/admin.service.js';
import { getErrorMessage } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

const emptyForm = {
  name: '',
  categorySlug: 'mariage',
  componentKey: '',
  thumbnail: '',
  canvaUrl: '',
  order: 0,
  isActive: true,
  isPremium: false,
};

function toPayload(form) {
  return {
    name: form.name.trim(),
    categorySlug: form.categorySlug,
    componentKey: form.componentKey.trim(),
    thumbnail: form.thumbnail.trim() || null,
    canvaUrl: form.canvaUrl.trim() || null,
    order: Number(form.order) || 0,
    isActive: Boolean(form.isActive),
    isPremium: Boolean(form.isPremium),
  };
}

function TemplateFields({ form, setForm, categories }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <label className="block text-sm font-medium text-muted">
        Nom
        <input
          className="input mt-1"
          placeholder="Nom du modèle"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          required
        />
      </label>
      <label className="block text-sm font-medium text-muted">
        Catégorie
        <select
          className="input mt-1"
          value={form.categorySlug}
          onChange={(e) => setForm((f) => ({ ...f, categorySlug: e.target.value }))}
        >
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm font-medium text-muted">
        Clé de composant
        <input
          className="input mt-1"
          placeholder="mariage-elegant"
          value={form.componentKey}
          onChange={(e) => setForm((f) => ({ ...f, componentKey: e.target.value }))}
          required
        />
      </label>
      <label className="block text-sm font-medium text-muted">
        Ordre
        <input
          className="input mt-1"
          type="number"
          min="0"
          step="1"
          value={form.order}
          onChange={(e) => setForm((f) => ({ ...f, order: e.target.value }))}
        />
      </label>
      <label className="block text-sm font-medium text-muted sm:col-span-2">
        Image d’aperçu (URL ou chemin /...)
        <input
          className="input mt-1"
          placeholder="/template-previews/mariage-elegant.svg"
          value={form.thumbnail}
          onChange={(e) => setForm((f) => ({ ...f, thumbnail: e.target.value }))}
        />
      </label>
      <label className="block text-sm font-medium text-muted sm:col-span-2">
        Lien Canva (édition)
        <input
          className="input mt-1"
          placeholder="https://www.canva.com/design/..."
          value={form.canvaUrl}
          onChange={(e) => setForm((f) => ({ ...f, canvaUrl: e.target.value }))}
        />
      </label>
      <label className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-muted">
        <input
          type="checkbox"
          className="h-11 w-11 shrink-0 cursor-pointer accent-[var(--gold)]"
          checked={form.isActive}
          onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
        />
        Visible
      </label>
      <label className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-muted">
        <input
          type="checkbox"
          className="h-11 w-11 shrink-0 cursor-pointer accent-[var(--gold)]"
          checked={form.isPremium}
          onChange={(e) => setForm((f) => ({ ...f, isPremium: e.target.checked }))}
        />
        Premium
      </label>
    </div>
  );
}

export default function AdminTemplates() {
  const toast = useToast();
  const [templates, setTemplates] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [tpls, cats] = await Promise.all([
          adminService.templates(),
          adminService.categories(),
        ]);
        if (!active) return;
        setTemplates(tpls);
        setCategories(cats);
        if (cats[0]?.slug) {
          setForm((f) => ({ ...f, categorySlug: cats[0].slug }));
        }
      } catch (err) {
        toast.error(getErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.componentKey.trim()) {
      toast.error('Nom et clé de composant obligatoires.');
      return;
    }
    setSaving(true);
    try {
      const created = await adminService.createTemplate(toPayload(form));
      setTemplates((list) => [...list, created]);
      setForm((f) => ({ ...emptyForm, categorySlug: f.categorySlug }));
      toast.success('Template créé.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (template) => {
    setEditing(template);
    setEditForm({
      name: template.name || '',
      categorySlug: template.categorySlug || categories[0]?.slug || 'mariage',
      componentKey: template.componentKey || '',
      thumbnail: template.thumbnail || '',
      canvaUrl: template.canvaUrl || '',
      order: template.order ?? 0,
      isActive: Boolean(template.isActive),
      isPremium: Boolean(template.isPremium),
    });
  };

  const handleUpdate = async (template, changes, options = {}) => {
    try {
      const updated = await adminService.updateTemplate(template._id, changes);
      setTemplates((list) => list.map((t) => (t._id === updated._id ? updated : t)));
      if (options.successMessage) toast.success(options.successMessage);
      return updated;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return null;
    }
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    const updated = await handleUpdate(editing._id, toPayload(editForm), {
      successMessage: 'Template mis à jour.',
    });
    setSaving(false);
    if (updated) {
      setEditing(null);
      setEditForm(emptyForm);
    }
  };

  const handleDelete = async (template) => {
    if (!window.confirm(`Supprimer le template "${template.name}" ?`)) return;
    try {
      await adminService.deleteTemplate(template._id);
      setTemplates((list) => list.filter((t) => t._id !== template._id));
      if (editing?._id === template._id) setEditing(null);
      toast.success('Template supprimé.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-bold text-ink">Templates</h1>
          <p className="mt-1 text-base text-muted">
            Gérez les affiches gratuites et Premium, leurs aperçus et leurs liens Canva.
          </p>
        </div>
        <span className="rounded-full bg-surface-solid/60 px-3 py-1 text-sm font-medium text-muted">
          {templates.length} modèles
        </span>
      </div>

      <form onSubmit={handleCreate} className="mb-6 space-y-4 rounded-card border border-line bg-surface/85 p-4 shadow-card backdrop-blur-glass">
        <div className="flex items-center gap-2 font-semibold">
          <Plus size={16} /> Ajouter un modèle
        </div>
        <TemplateFields form={form} setForm={setForm} categories={categories} />
        <div className="flex justify-end">
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? <Loader2 className="animate-spin" size={15} /> : <Plus size={15} />}
            Ajouter
          </button>
        </div>
      </form>

      {editing && (
        <form onSubmit={handleEditSave} className="mb-6 space-y-4 rounded-card border border-gold/35 bg-surface/85 p-4 shadow-card backdrop-blur-glass">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold">
              <Pencil size={16} /> Modifier « {editing.name} »
            </div>
            <button
              type="button"
              className="btn-outline inline-flex h-11 w-11 items-center justify-center p-0"
              onClick={() => setEditing(null)}
              title="Annuler"
            >
              <X size={15} />
            </button>
          </div>
          <TemplateFields form={editForm} setForm={setEditForm} categories={categories} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-outline" onClick={() => setEditing(null)}>
              Annuler
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? <Loader2 className="animate-spin" size={15} /> : <Save size={15} />}
              Enregistrer
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted">
          <Loader2 className="animate-spin" size={20} /> Chargement...
        </div>
      ) : (
        <ul className="space-y-2">
          {templates.map((template) => (
            <li key={template._id} className="flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface/85 p-3 shadow-card backdrop-blur-glass">
              <div className="flex h-20 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-solid/60">
                {template.thumbnail ? (
                  <img
                    src={template.thumbnail}
                    alt=""
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <ImageIcon size={20} className="text-muted" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate font-medium">{template.name}</p>
                  <span
                    className={`rounded-full px-2.5 py-1 text-label font-semibold uppercase ${
                      template.isPremium
                        ? 'bg-surface-solid text-gold'
                        : 'bg-surface-solid/60 text-muted'
                    }`}
                  >
                    {template.isPremium ? 'Premium' : 'Gratuit'}
                  </span>
                  {!template.isActive && (
                    <span className="rounded-full bg-gold/10 px-2.5 py-1 text-label font-semibold uppercase text-gold">
                      Masqué
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-sm text-muted">
                  {template.categorySlug} · {template.componentKey} · ordre {template.order}
                </p>
                {template.canvaUrl && (
                  <a
                    href={template.canvaUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-gold hover:underline"
                  >
                    <ExternalLink size={12} /> Lien Canva
                  </a>
                )}
              </div>

              <label className="inline-flex min-h-[44px] items-center gap-2 text-sm text-muted">
                <input
                  type="checkbox"
                  className="h-11 w-11 shrink-0 cursor-pointer accent-[var(--gold)]"
                  checked={template.isActive}
                  onChange={(e) => handleUpdate(template, { isActive: e.target.checked })}
                />
                Visible
              </label>
              <label className="inline-flex min-h-[44px] items-center gap-2 text-sm text-muted">
                <input
                  type="checkbox"
                  className="h-11 w-11 shrink-0 cursor-pointer accent-[var(--gold)]"
                  checked={template.isPremium}
                  onChange={(e) => handleUpdate(template, { isPremium: e.target.checked })}
                />
                Premium
              </label>
              <button
                type="button"
                className="btn-outline inline-flex h-11 w-11 items-center justify-center p-0"
                title="Modifier"
                onClick={() => startEdit(template)}
              >
                <Pencil size={15} />
              </button>
              <button
                type="button"
                className="btn-outline inline-flex h-11 w-11 items-center justify-center p-0 text-danger"
                title="Supprimer"
                onClick={() => handleDelete(template)}
              >
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
