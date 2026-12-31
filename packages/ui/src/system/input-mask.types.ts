export type IntlUnit =
  | 'acre'
  | 'bit'
  | 'byte'
  | 'celsius'
  | 'centimeter'
  | 'day'
  | 'degree'
  | 'fahrenheit'
  | 'fluid-ounce'
  | 'foot'
  | 'gallon'
  | 'gigabit'
  | 'gigabyte'
  | 'gram'
  | 'hectare'
  | 'hour'
  | 'inch'
  | 'kilobit'
  | 'kilobyte'
  | 'kilogram'
  | 'kilometer'
  | 'liter'
  | 'megabit'
  | 'megabyte'
  | 'meter'
  | 'microsecond'
  | 'mile'
  | 'mile-scandinavian'
  | 'milliliter'
  | 'millimeter'
  | 'millisecond'
  | 'minute'
  | 'month'
  | 'nanosecond'
  | 'ounce'
  | 'percent'
  | 'petabyte'
  | 'pound'
  | 'second'
  | 'stone'
  | 'terabit'
  | 'terabyte'
  | 'week'
  | 'yard'
  | 'year';

type NumberOptions = Omit<Intl.NumberFormatOptions, 'style' | 'currency' | 'unit'>;

/** The unit list follows ECMA-402 sanctioned unit identifiers. */
export type MaskedNumberFormat =
  | (NumberOptions & { style: 'unit'; unit: IntlUnit | `${IntlUnit}-per-${IntlUnit}` })
  | (NumberOptions & { style: 'currency'; currency: string })
  | (NumberOptions & { style?: 'decimal' | 'percent' });

export type InputMaskOptions = {
  /** 9 = digit, A = letter, * = alphanumeric. An Intl format object enables numeric formatting. */
  mask?: string | MaskedNumberFormat;
  /** Show unfilled A, 9 and * pattern slots without adding them to the editor value. */
  showMask?: boolean;
  locale?: string;
  symbolPlacement?: 'inline' | 'start' | 'end';
  onValueChange?: (formatted: string) => void;
  onNumberChange?: (value: number | null) => void;
};
