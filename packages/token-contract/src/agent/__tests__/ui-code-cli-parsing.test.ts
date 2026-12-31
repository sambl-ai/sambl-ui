import { expect, it } from 'vitest';
import { createDefaultTokenContract } from '../../defaults';
import { InvalidContractError, parseArgs, parseContract } from '../ui-code-cli-parsing';

it('keeps currency settings, dimensions and part properties separate for code generation', () => {
  const options = parseArgs([
    'code',
    'inline-input',
    '--input',
    'example=currency-render-props',
    '--input',
    'currency=EUR',
    '--input',
    'currencyDisplay=name',
    '--part',
    'AddonStart',
    '--part',
    'AddonEnd',
    '--part-prop',
    'AddonStart.aria-label=Amount=EUR',
    '--part-prop',
    'AddonEnd.title=Euro',
    '--prop',
    'required=true',
    '--size',
    '400',
    '--json',
  ]);
  expect(options).toMatchObject({
    command: 'code',
    name: 'inline-input',
    json: true,
    size: '400',
    parts: ['AddonStart', 'AddonEnd'],
    inputs: { example: 'currency-render-props', currency: 'EUR', currencyDisplay: 'name' },
    partProps: { AddonStart: { 'aria-label': 'Amount=EUR' }, AddonEnd: { title: 'Euro' } },
    dimensions: {},
    props: { required: 'true' },
  });
});

it('accepts compound units and harmless duplicates but rejects ambiguous settings', () => {
  const args = ['code', 'textarea', '--input', 'example=unit', '--input', 'unit=meter-per-second'];
  expect(parseArgs([...args, '--input', 'unit=meter-per-second']).inputs.unit).toBe(
    'meter-per-second',
  );
  expect(() => parseArgs([...args, '--input', 'unit=kilogram'])).toThrow(
    'Conflicting values for --input unit',
  );
  const button = parseArgs([
    'code',
    'button',
    '--set',
    'intent=brand',
    '--set',
    'variant=secondary',
  ]);
  expect(button.dimensions).toEqual({ intent: 'brand', variant: 'secondary' });
});

it('preserves an empty alt and an image URL containing equals signs', () => {
  expect(
    parseArgs(['code', 'image', '--input', 'alt=', '--input', 'src=/banner.jpg?w=800']).inputs,
  ).toEqual({ alt: '', src: '/banner.jpg?w=800' });
});

it.each([
  ['--part-prop', 'size=200', 'Invalid --part-prop'],
  ['--input', 'currency=', 'Invalid --input'],
  ['--section', 'other', 'Invalid section'],
  ['--size', '--json', 'requires a value'],
  ['--unknown', 'value', 'Unknown option'],
])('rejects invalid CLI arguments %s %s', (flag, value, message) => {
  expect(() => parseArgs(['code', 'input', flag, value])).toThrow(message);
});

it('requires one unambiguous source and a complete contract', () => {
  expect(() =>
    parseArgs(['list', '--contract', 'contract.json', '--reference', 'reference.json']),
  ).toThrow('Choose either');
  const contract = createDefaultTokenContract();
  expect(parseContract({ contract })).toEqual(parseContract(contract));
  expect(() => parseContract({ schemaVersion: 1, components: {} })).toThrow(InvalidContractError);
});
