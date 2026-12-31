export class UiCodeSelectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UiCodeSelectionError';
  }
}

export class UiCodeNeedsInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UiCodeNeedsInputError';
  }
}
