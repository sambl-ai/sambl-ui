import {
  compositionExamples,
  sliderSettings,
  supportsExampleParts,
  type UiCodeComponentReference,
} from '@sambl/token-contract/ui-code';
import { Flex, Typography } from '@sambl/ui';
import { useHydrated } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import { CodeBlock } from './code-block';
import { CompareControls, comparisonRows, visualAxes } from './comparison';
import { CopyPage } from './copy-page';
import { DimensionControls } from './dimension-controls';
import { FieldParts } from './field-parts';
import { PreviewFrame } from './preview-frame';
import { playgroundPreview } from './preview-selection';
import { PreviewToolbar } from './preview-toolbar';
import { PropControls } from './prop-controls';
import { referenceCommand } from './reference-command';
import { MediaControl, OptionalParts, OptionControl } from './reference-controls';
import { useReferenceGeneration } from './reference-generation';
import {
  availablePartProps,
  dataFor,
  exampleInputs,
  exampleSelector,
  hasPlaygroundControls,
  imageInputRequired,
  initialBuilderInputs,
  initialExample,
  initialProps,
  partPropsForExample,
  partPropsForSelection,
  partsFor,
  propsForExample,
  updateOption,
  updatePartProp,
  validDimensions,
} from './reference-options';
import type { Source } from './reference-source';
import { SectionHeading } from './section-heading';
import { resetThumbs, SliderControls } from './slider-controls';
import { IntlControls } from './unit-controls';

export function CodeBuilder({
  component,
  defaults,
  source,
  modes,
}: {
  source: Source;
  modes: Record<string, string>;
  component: UiCodeComponentReference;
  defaults: Record<string, string>;
}) {
  const hydrated = useHydrated();
  const { reference } = source;
  const { media } = source;
  const [viewport, setViewport] = useState('');
  const [example, setExample] = useState(initialExample(component.name));
  const examples = compositionExamples[component.name];
  const [size, setSize] = useState('');
  const [dimensions, setDimensions] = useState<Record<string, string>>({});
  const [props, setProps] = useState(() => initialProps(component));
  const [partProps, setPartProps] = useState<Record<string, Record<string, string>>>({});
  const [parts, setParts] = useState<string[]>([]);
  const [slider, setSlider] = useState<Record<string, string>>({});
  const [field, setField] = useState<Record<string, string>>({});
  const [inputs, setInputs] = useState<{ src: string; alt: string } & Record<string, string>>(
    initialBuilderInputs,
  );
  const [view, setView] = useState<'preview' | 'code' | 'compare'>('preview');
  const axes = visualAxes(component);
  const [comparison, setComparison] = useState<string[]>([]);
  const compared = view === 'compare' ? comparison : [];
  useEffect(() => {
    setComparison([]);
    setViewport('');
    setSize('');
    setExample(initialExample(component.name));
    setDimensions({});
    setProps(initialProps(component));
    setPartProps({});
    setParts([]);
    setField({});
    setSlider({});
    setInputs(initialBuilderInputs());
    setView('preview');
  }, [component.name, component.section, reference]);
  const selectedDimensions = validDimensions(component, dimensions, defaults);
  const selector = exampleSelector(component.name);
  const needsImage = imageInputRequired(component, selectedDimensions);
  const exampleOptions = useMemo(
    () => ({ ...exampleInputs(component.name, needsImage, inputs, example), ...field, ...slider }),
    [component.name, needsImage, inputs, example, field, slider],
  );
  const result = useReferenceGeneration({
    component,
    reference,
    size,
    dimensions: selectedDimensions,
    props,
    partProps,
    parts,
    inputs: exampleOptions,
  });
  const generation = dataFor(result);
  const api = reference.publicApi?.components[component.name];
  const selectableParts = partsFor(component.name, api?.parts, example);
  const selectablePartProps = availablePartProps(component);
  const setPublicProp = (key: string, value: string) =>
    setProps((current) => updateOption(current, key, value));
  const setPartProp = (part: string, key: string, value: string) =>
    setPartProps((current) => updatePartProp(current, part, key, value));
  const command = referenceCommand({
    component,
    size,
    dimensions: selectedDimensions,
    props,
    partProps,
    selectablePartProps,
    parts,
    inputs: exampleOptions,
  });
  const { previewSelection, moduleKey } = playgroundPreview({
    component,
    size,
    selectedDimensions,
    props,
    partProps,
    field,
    parts,
    needsImage,
    inputs,
    example,
  });
  if (component.name === 'slider' && generation)
    previewSelection.sliderOptions = sliderSettings(exampleOptions);
  const rows = comparisonRows({
    component,
    reference,
    axes,
    selected: compared,
    base: previewSelection,
    moduleKey,
    defaults,
    images: inputs,
    settings: { props, partProps, parts, inputs: exampleOptions },
    accept: (values) => {
      for (const [key, value] of Object.entries(values)) {
        if (key === 'size') setSize(value);
        else if (component.dimensions.includes(key))
          setDimensions((current) => ({ ...current, [key]: value }));
        else setPublicProp(key, value);
      }
      setView('preview');
    },
  });
  const hasControls =
    examples || hasPlaygroundControls(component, selectablePartProps, selectableParts, needsImage);
  return (
    <section className="ui-panel ui-playground" id="usage" aria-labelledby="code-builder-heading">
      <Flex className="ui-playground-header">
        <SectionHeading id="usage" headingId="code-builder-heading" title="Playground" />
        {view !== 'compare' && (
          <CopyPage
            component={component}
            reference={reference}
            command={generation ? command : ''}
            code={generation?.code}
          />
        )}
      </Flex>
      <div
        inert={!hydrated}
        className={`ui-playground-grid${hasControls ? '' : ' ui-no-controls'}`}
      >
        <div className="ui-playground-output">
          <PreviewToolbar
            view={view}
            setView={setView}
            axes={axes}
            setComparison={setComparison}
            viewport={viewport}
            setViewport={setViewport}
            media={media}
          />
        </div>
        {hasControls ? (
          <div className="ui-playground-controls">
            <Typography as="h3" preset="semantic.ui-header-s.accent">
              Configure
            </Typography>
            <div className="ui-controls">
              {examples && (
                <OptionControl
                  {...selector}
                  labels={{
                    controlled: 'Controlled value',
                    unit: 'Unit',
                    'unit-render-props': 'Unit render props',
                    'currency-render-props': 'Currency render props',
                    'item-disabled': 'Item disabled',
                    ...selector.labels,
                  }}
                  value={example}
                  values={examples.filter((value) => value !== selector.hidden)}
                  onChange={(value) => {
                    if (
                      !supportsExampleParts(component.name) ||
                      ['field', 'input', 'inline-input', 'textarea'].includes(component.name)
                    )
                      setParts([]);
                    if (component.name === 'slider') setSlider(resetThumbs);
                    setProps((current) => propsForExample(component.name, value, current));
                    setPartProps((current) => partPropsForExample(component.name, current));
                    if (component.name === 'field')
                      setField((current) => updateOption(current, 'loading', ''));
                    setExample(value);
                  }}
                />
              )}
              <DimensionControls
                component={component}
                defaults={defaults}
                selectedDimensions={selectedDimensions}
                compared={compared}
                size={size}
                setSize={setSize}
                setDimensions={setDimensions}
              />
              <PropControls
                parts={parts}
                compared={compared}
                example={example}
                component={component}
                props={props}
                partProps={partProps}
                setPublicProp={setPublicProp}
                setPartProp={setPartProp}
              />
              <IntlControls
                name={component.name}
                example={example}
                inputs={inputs}
                change={(key, value) => setInputs((current) => ({ ...current, [key]: value }))}
              />
            </div>
            {component.name === 'slider' && (
              <SliderControls
                example={example}
                inputs={slider}
                values={previewSelection.sliderOptions?.values}
                change={(key, value) => setSlider((current) => updateOption(current, key, value))}
              />
            )}
            {needsImage && (
              <div className="ui-controls">
                <MediaControl
                  label="Image source"
                  value={inputs.src}
                  onChange={(src) => setInputs((current) => ({ ...current, src }))}
                />
                <MediaControl
                  label="Alternative text"
                  value={inputs.alt}
                  onChange={(alt) => setInputs((current) => ({ ...current, alt }))}
                />
              </div>
            )}
            {component.name === 'field' ? (
              <FieldParts
                example={example}
                parts={parts}
                setParts={setParts}
                options={field}
                error={props.error === 'true' || props.invalid === 'true'}
                setOption={(key, value) => setField((current) => updateOption(current, key, value))}
              />
            ) : (
              <OptionalParts
                selectableParts={selectableParts}
                parts={parts}
                setParts={(next) => {
                  setPartProps((current) =>
                    partPropsForSelection(component.name, current, parts, next),
                  );
                  setParts(next);
                }}
                name={component.name}
              />
            )}
          </div>
        ) : null}
        <div className="ui-view-panel">
          {view === 'compare' && (
            <CompareControls
              axes={axes}
              selected={compared}
              change={setComparison}
              count={rows.length}
            />
          )}
          {generation || view === 'compare' ? (
            view !== 'code' ? (
              <PreviewFrame
                size={media.find((m) => m.label === viewport)?.size}
                config={source.config}
                theme={modes.theme ?? ''}
                modes={modes}
                platform={source.config.platform}
                name={component.name}
                section={component.section}
                moduleKey={moduleKey}
                rows={view === 'compare' ? rows : undefined}
                selection={previewSelection}
              />
            ) : (
              <div className="ui-code-view">
                <CodeBlock title="CLI command" source={command} />
                <CodeBlock format title="Generated JSX" source={generation?.code ?? ''} />
              </div>
            )
          ) : (
            <div role="alert" className="ui-error">
              {result.diagnostics.map((diagnostic) => (
                <p key={diagnostic.message}>{diagnostic.message}</p>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
