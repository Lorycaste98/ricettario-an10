"use client";

import { SuggestCombobox } from "@/components/ui/SuggestCombobox";

// Elemento 11.6 · cerca e crea (ingrediente): suggerimenti dal catalogo IngredientMaster
interface Props {
  value: string;
  onChange: (v: string) => void;
  allIngredients: string[];
  onNewIngredient: (name: string) => void;
  placeholder?: string;
  className?: string;
}

export function IngredientCombobox({
  value,
  onChange,
  allIngredients,
  onNewIngredient,
  placeholder = "Ingrediente",
  className = "",
}: Props) {
  return (
    <SuggestCombobox
      value={value}
      onChange={onChange}
      options={allIngredients}
      onCreate={async (name) => {
        await fetch("/api/ingredients", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        });
        onNewIngredient(name);
      }}
      placeholder={placeholder}
      className={className}
    />
  );
}
