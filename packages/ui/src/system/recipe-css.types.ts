export type RecipeCssTemplates = {
  className: string;
  defaults: Record<string, string>;
  base: Record<string, string>;
  variants: Record<string, Record<string, Record<string, string>>>;
  /** Slots required by a recipe whose responsive CSS has been omitted at build time. */
  staticSlots?: readonly string[];
  compounds: readonly {
    when: Record<string, string>;
    css: Record<string, string>;
    /** Slots styled by this compound when its CSS has been emitted separately. */
    slots?: readonly string[];
  }[];
};
