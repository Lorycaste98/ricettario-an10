import { displayUnit } from "@/lib/units";

// Aggregazione ingredienti delle ricette di un menù in una lista della spesa.
// Raggruppa per nome+unità normalizzati (case-insensitive; dal 02/12/2026 l'unità passa da
// `displayUnit`, così «200 gr» e «100 g» di farina fanno una riga sola «300 g» e «qb»/«q.b.» non
// sdoppiano l'ingrediente; le ricette salvate non cambiano); quando gli ingredienti
// verranno unificati via IngredientMaster, Ingredient.name viene riscritto dal merge
// (vedi app/api/admin/ingredients/merge/route.ts) e la lista si allinea da sola.

export interface ShoppingListIngredient {
  name: string;
  qty: number | null;
  unit: string | null;
  optional?: boolean;
}

export interface ShoppingListRecipe {
  name: string;
  ingredients: ShoppingListIngredient[];
}

export interface ShoppingListItem {
  key: string;
  name: string;
  unit: string | null;
  qty: number | null;
  /** Opzionale solo se lo è in TUTTE le ricette che lo usano (se una lo richiede, va comprato) */
  optional: boolean;
  recipeNames: string[];
}

export function buildShoppingList(recipes: ShoppingListRecipe[]): ShoppingListItem[] {
  const map = new Map<string, ShoppingListItem>();

  for (const recipe of recipes) {
    for (const ing of recipe.ingredients) {
      const name = ing.name.trim();
      if (!name) continue;
      const unit = displayUnit(ing.unit);
      const key = `${name.toLowerCase()}|${(unit ?? "").toLowerCase()}`;

      let item = map.get(key);
      if (!item) {
        item = { key, name, unit, qty: null, optional: !!ing.optional, recipeNames: [] };
        map.set(key, item);
      }
      item.optional = item.optional && !!ing.optional;
      if (ing.qty != null) {
        item.qty = Math.round(((item.qty ?? 0) + ing.qty) * 100) / 100;
      }
      if (!item.recipeNames.includes(recipe.name)) item.recipeNames.push(recipe.name);
    }
  }

  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, "it"));
}

/**
 * Spunte «comprato» della lista spesa di un menù (localStorage). Chiave, lettura e scrittura
 * condivise fra `MenuShoppingList` e la scheda del prossimo servizio: `useLocalStore` tiene un
 * valore per chiave, quindi chi legge la stessa chiave deve usare lo **stesso** formato (un Set).
 */
export const shoppingCheckedKey = (menuId: number) => `ricettario:shopping-list:${menuId}`;
export const EMPTY_SHOPPING_CHECKED: ReadonlySet<string> = new Set();
export function parseShoppingChecked(raw: string): ReadonlySet<string> {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return new Set();
  return new Set(parsed.filter((x): x is string => typeof x === "string"));
}
export const serializeShoppingChecked = (value: ReadonlySet<string>) => JSON.stringify([...value]);
