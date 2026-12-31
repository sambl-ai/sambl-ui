import { describe, expect, it } from 'vitest';
import { sliderSettings, sliderTemplate } from '../ui-code-slider';

describe('slider generation', () => {
  it('supports multiple controlled thumbs, decimal steps and negative limits', () => {
    const options = { value: '-2, 0, 1.5', min: '-3', max: '3', step: '0.5' };
    expect(sliderSettings(options)).toMatchObject({
      controlled: true,
      values: [-2, 0, 1.5],
      markers: [-3, 0, 3],
    });
    const code = sliderTemplate('', options, ['ValueText', 'Label']);
    expect(code).toContain('onValueChange');
    expect(code).not.toContain('defaultValue=');
  });
  it('chooses step-aligned defaults in a custom range', () => {
    expect(sliderSettings({ example: 'range', max: '40', min: '20', step: '5' }).values).toEqual([
      25, 35,
    ]);
  });
  it('checks the step relative to min and tolerates floating-point rounding', () => {
    expect(sliderSettings({ min: '0.1', step: '0.2', value: '0.3,0.7' }).values).toEqual([
      0.3, 0.7,
    ]);
    expect(sliderSettings({ example: 'range', max: '100', step: '60' }).values).toEqual([0, 60]);
    expect(() => sliderSettings({ step: '5', defaultValue: '33' })).toThrow(
      /whole number of steps/,
    );
    expect(() => sliderSettings({ min: '1', step: '5', value: '6,10' })).toThrow(
      /whole number of steps/,
    );
  });
  const invalidInputs: Record<string, string>[] = [
    { min: '1', max: '0' },
    { step: '0' },
    { step: 'NaN' },
    { value: '30,20' },
    { value: '30,,50' },
    { value: '1', defaultValue: '2' },
    { example: 'range', defaultValue: '10' },
    { value: '0,101' },
    { value: '10;console.log()' },
  ];
  it.each(invalidInputs)('rejects invalid inputs %j', (inputs) => {
    expect(() => sliderSettings(inputs)).toThrow();
  });
});
