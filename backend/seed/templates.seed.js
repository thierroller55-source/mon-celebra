import { Template } from '../src/models/Template.js';
import { DEFAULT_DESIGN } from '../src/config/constants.js';
import { TEMPLATE_CATALOG, LEGACY_TEMPLATE_KEYS } from './templateCatalog.js';

/**
 * Insere / met a jour les 50 templates de base (10 categories x 5).
 * Cle d'unicite logique : categorySlug + componentKey.
 * Les anciens modeles retires du catalogue sont desactives, jamais supprimes.
 */
export async function seedTemplates() {
  const operations = TEMPLATE_CATALOG.map((template) => ({
    updateOne: {
      filter: {
        categorySlug: template.categorySlug,
        componentKey: template.componentKey,
      },
      update: {
        $set: {
          name: template.name,
          categorySlug: template.categorySlug,
          componentKey: template.componentKey,
          thumbnail: template.thumbnail,
          canvaUrl: template.canvaUrl,
          layout: { ...DEFAULT_DESIGN, ...template.layout },
          isPremium: template.isPremium,
          isActive: true,
          order: template.order,
        },
      },
      upsert: true,
    },
  }));

  const result = await Template.bulkWrite(operations);

  const legacy = await Template.updateMany(
    { componentKey: { $in: LEGACY_TEMPLATE_KEYS } },
    { $set: { isActive: false } },
  );

  return {
    created: result.upsertedCount,
    updated: result.modifiedCount,
    deactivated: legacy.modifiedCount,
    total: TEMPLATE_CATALOG.length,
    premium: TEMPLATE_CATALOG.filter((template) => template.isPremium).length,
    free: TEMPLATE_CATALOG.filter((template) => !template.isPremium).length,
  };
}
