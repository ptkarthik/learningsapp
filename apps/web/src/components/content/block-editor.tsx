'use client';
import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button, Field, Input, Select, Textarea } from '@devskill/ui';
import { BLOCK_TYPES, type Block, type BlockType, type ProgrammingLanguageDto } from '@devskill/shared';

/** A fresh, minimal block of the given type for the editor. */
export function emptyBlock(type: BlockType): Block {
  switch (type) {
    case 'paragraph':
      return { type, text: '' };
    case 'heading':
      return { type, text: '' };
    case 'list':
      return { type, ordered: false, items: [''] };
    case 'callout':
      return { type, tone: 'note', text: '' };
    case 'code':
      return { type, language: 'text', code: '' };
    case 'code_variants':
      return { type, variants: {} };
    case 'code_ref':
      return { type, role: 'reference' };
    case 'table':
      return { type, headers: ['', ''], rows: [['', '']] };
    case 'steps':
      return { type, items: [{ title: '', text: '' }] };
    case 'exercise':
      return { type, prompt: '' };
    case 'qa':
      return { type, items: [{ q: '', a: '' }] };
  }
}

const opt = (s: string) => (s.trim() ? s : undefined);
const cells = (line: string) => line.split('|').map((c) => c.trim());

function BlockFields({
  block,
  onChange,
  languages,
  errors,
}: {
  block: Block;
  onChange: (b: Block) => void;
  languages: ProgrammingLanguageDto[];
  errors: Record<string, string>;
}) {
  const e = (k: string) => errors[k];
  switch (block.type) {
    case 'paragraph':
      return (
        <Field
          label="Text"
          hint="Supports `code`, **bold**, *italic* and [links](https://…)."
          error={e('text')}
        >
          <Textarea
            value={block.text}
            onChange={(ev) => onChange({ ...block, text: ev.target.value })}
            rows={4}
          />
        </Field>
      );
    case 'heading':
      return (
        <Field label="Heading" error={e('text')}>
          <Input value={block.text} onChange={(ev) => onChange({ ...block, text: ev.target.value })} />
        </Field>
      );
    case 'list':
      return (
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={block.ordered}
              onChange={(ev) => onChange({ ...block, ordered: ev.target.checked })}
            />{' '}
            Numbered
          </label>
          <Field label="Items (one per line)" error={e('items')}>
            <Textarea
              value={block.items.join('\n')}
              onChange={(ev) => onChange({ ...block, items: ev.target.value.split('\n') })}
              rows={4}
            />
          </Field>
        </div>
      );
    case 'callout':
      return (
        <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
          <Field label="Tone">
            <Select
              value={block.tone}
              onChange={(ev) => onChange({ ...block, tone: ev.target.value as typeof block.tone })}
            >
              <option value="note">Note</option>
              <option value="tip">Tip</option>
              <option value="warning">Warning</option>
              <option value="danger">Important</option>
            </Select>
          </Field>
          <Field label="Title (optional)">
            <Input
              value={block.title ?? ''}
              onChange={(ev) => onChange({ ...block, title: opt(ev.target.value) })}
            />
          </Field>
          <Field label="Text" className="sm:col-span-2" error={e('text')}>
            <Textarea
              value={block.text}
              onChange={(ev) => onChange({ ...block, text: ev.target.value })}
              rows={3}
            />
          </Field>
        </div>
      );
    case 'code':
      return (
        <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
          <Field label="Language label" hint="e.g. http, bash, json" error={e('language')}>
            <Input
              value={block.language}
              onChange={(ev) => onChange({ ...block, language: ev.target.value })}
              className="font-mono"
            />
          </Field>
          <Field label="Caption (optional)">
            <Input
              value={block.caption ?? ''}
              onChange={(ev) => onChange({ ...block, caption: opt(ev.target.value) })}
            />
          </Field>
          <Field label="Code" className="sm:col-span-2" error={e('code')}>
            <Textarea
              value={block.code}
              onChange={(ev) => onChange({ ...block, code: ev.target.value })}
              rows={6}
              className="font-mono text-xs"
              spellCheck={false}
            />
          </Field>
        </div>
      );
    case 'code_variants':
      return (
        <div className="space-y-3">
          <Field label="Caption (optional)">
            <Input
              value={block.caption ?? ''}
              onChange={(ev) => onChange({ ...block, caption: opt(ev.target.value) })}
            />
          </Field>
          <p className="text-xs text-fg-muted">
            Fill in the languages you have; learners see their selected language. {e('variants')}
          </p>
          {languages.map((l) => (
            <Field key={l.slug} label={l.name}>
              <Textarea
                value={block.variants[l.slug] ?? ''}
                onChange={(ev) => {
                  const variants = { ...block.variants };
                  if (ev.target.value) variants[l.slug] = ev.target.value;
                  else delete variants[l.slug];
                  onChange({ ...block, variants });
                }}
                rows={block.variants[l.slug] ? 6 : 2}
                className="font-mono text-xs"
                spellCheck={false}
              />
            </Field>
          ))}
        </div>
      );
    case 'code_ref':
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label="Implementation role"
            hint="Matches an implementation on this concept"
            error={e('role')}
          >
            <Input
              value={block.role}
              onChange={(ev) => onChange({ ...block, role: ev.target.value })}
              className="font-mono"
            />
          </Field>
          <Field label="Caption (optional)">
            <Input
              value={block.caption ?? ''}
              onChange={(ev) => onChange({ ...block, caption: opt(ev.target.value) })}
            />
          </Field>
        </div>
      );
    case 'table':
      return (
        <div className="space-y-3">
          <Field label="Caption (optional)">
            <Input
              value={block.caption ?? ''}
              onChange={(ev) => onChange({ ...block, caption: opt(ev.target.value) })}
            />
          </Field>
          <Field label="Header cells" hint="Separate cells with |" error={e('headers')}>
            <Input
              value={block.headers.join(' | ')}
              onChange={(ev) => onChange({ ...block, headers: cells(ev.target.value) })}
            />
          </Field>
          <Field label="Rows (one per line, cells separated by |)" error={e('rows')}>
            <Textarea
              value={block.rows.map((r) => r.join(' | ')).join('\n')}
              onChange={(ev) => onChange({ ...block, rows: ev.target.value.split('\n').map(cells) })}
              rows={4}
            />
          </Field>
        </div>
      );
    case 'steps':
    case 'qa': {
      const isSteps = block.type === 'steps';
      const items = isSteps ? block.items.map((s) => [s.title, s.text]) : block.items.map((s) => [s.q, s.a]);
      const update = (rows: string[][]) =>
        onChange(
          isSteps
            ? { type: 'steps', items: rows.map(([title, text]) => ({ title: title!, text: text! })) }
            : { type: 'qa', items: rows.map(([q, a]) => ({ q: q!, a: a! })) },
        );
      return (
        <div className="space-y-3">
          {items.map(([a, b], i) => (
            <div
              key={i}
              className="grid gap-2 rounded-md border border-border p-2 sm:grid-cols-[1fr_2fr_auto]"
            >
              <Field label={isSteps ? `Step ${i + 1} title` : `Question ${i + 1}`}>
                <Input
                  value={a}
                  onChange={(ev) => update(items.map((r, j) => (j === i ? [ev.target.value, r[1]!] : r)))}
                />
              </Field>
              <Field label={isSteps ? 'Text' : 'Answer'}>
                <Textarea
                  value={b}
                  onChange={(ev) => update(items.map((r, j) => (j === i ? [r[0]!, ev.target.value] : r)))}
                  rows={2}
                />
              </Field>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="self-end"
                disabled={items.length === 1}
                onClick={() => update(items.filter((_, j) => j !== i))}
              >
                <Trash2 aria-hidden="true" />
                <span className="sr-only">Remove item {i + 1}</span>
              </Button>
            </div>
          ))}
          {e('items') && <p className="text-xs text-danger">{e('items')}</p>}
          <Button type="button" variant="secondary" size="sm" onClick={() => update([...items, ['', '']])}>
            <Plus aria-hidden="true" /> Add {isSteps ? 'step' : 'question'}
          </Button>
        </div>
      );
    }
    case 'exercise':
      return (
        <div className="space-y-3">
          <Field label="Prompt" error={e('prompt')}>
            <Textarea
              value={block.prompt}
              onChange={(ev) => onChange({ ...block, prompt: ev.target.value })}
              rows={2}
            />
          </Field>
          <Field label="Hint (optional)">
            <Textarea
              value={block.hint ?? ''}
              onChange={(ev) => onChange({ ...block, hint: opt(ev.target.value) })}
              rows={2}
            />
          </Field>
          <Field label="Solution (optional)">
            <Textarea
              value={block.solution ?? ''}
              onChange={(ev) => onChange({ ...block, solution: opt(ev.target.value) })}
              rows={3}
            />
          </Field>
        </div>
      );
  }
}

/**
 * Structured editor for a list of lesson blocks. `errors` maps "<blockIndex>.<field>" to messages
 * (from client-side Zod validation or the API's 422 response).
 */
export function BlockEditor({
  blocks,
  onChange,
  languages,
  errors = {},
}: {
  blocks: Block[];
  onChange: (b: Block[]) => void;
  languages: ProgrammingLanguageDto[];
  errors?: Record<string, string>;
}) {
  const [newType, setNewType] = useState<BlockType>('paragraph');
  const move = (i: number, d: -1 | 1) => {
    const next = [...blocks];
    [next[i], next[i + d]] = [next[i + d]!, next[i]!];
    onChange(next);
  };
  return (
    <div className="space-y-3">
      {blocks.map((b, i) => {
        const blockErrors = Object.fromEntries(
          Object.entries(errors)
            .filter(([k]) => k.startsWith(`${i}.`))
            .map(([k, v]) => [k.slice(`${i}.`.length).split('.')[0]!, v]),
        );
        const label = BLOCK_TYPES.find((t) => t.value === b.type)?.label ?? b.type;
        return (
          <section
            key={i}
            aria-label={`Block ${i + 1}: ${label}`}
            className="rounded-lg border border-border bg-surface p-3"
          >
            <div className="mb-3 flex items-center gap-1">
              <span className="text-xs font-semibold tracking-wide text-fg-muted uppercase">
                {i + 1}. {label}
              </span>
              <span className="ml-auto" />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={i === 0}
                onClick={() => move(i, -1)}
              >
                <ArrowUp aria-hidden="true" />
                <span className="sr-only">Move block {i + 1} up</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={i === blocks.length - 1}
                onClick={() => move(i, 1)}
              >
                <ArrowDown aria-hidden="true" />
                <span className="sr-only">Move block {i + 1} down</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => onChange(blocks.filter((_, j) => j !== i))}
              >
                <Trash2 aria-hidden="true" />
                <span className="sr-only">Delete block {i + 1}</span>
              </Button>
            </div>
            <BlockFields
              block={b}
              onChange={(nb) => onChange(blocks.map((x, j) => (j === i ? nb : x)))}
              languages={languages}
              errors={blockErrors}
            />
          </section>
        );
      })}
      <div className="flex flex-wrap items-end gap-2 rounded-lg border border-dashed border-border p-3">
        <Field label="Block type">
          <Select value={newType} onChange={(e) => setNewType(e.target.value as BlockType)} className="w-56">
            {BLOCK_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
        </Field>
        <Button type="button" variant="secondary" onClick={() => onChange([...blocks, emptyBlock(newType)])}>
          <Plus aria-hidden="true" /> Add block
        </Button>
      </div>
    </div>
  );
}
