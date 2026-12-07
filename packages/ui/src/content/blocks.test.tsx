// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Block } from '@devskill/shared';
import { ContentBlocks, LessonProvider, resolveLanguage, type LessonImplementation } from './index';

const languages = [
  { slug: 'java', name: 'Java' },
  { slug: 'python', name: 'Python' },
  { slug: 'javascript', name: 'JavaScript' },
];
const implementations: LessonImplementation[] = [
  {
    language: 'java',
    role: 'reference',
    body: {
      code: 'class Main {}\n',
      lineNotes: [{ from: 1, to: 1, note: 'The `Main` class' }],
      timeComplexity: 'O(log n)',
    },
  },
  { language: 'python', role: 'reference', body: { code: 'print(42)\n', lineNotes: [] } },
];
const blocks: Block[] = [
  {
    type: 'paragraph',
    text: 'Binary search needs **sorted** input. See [docs](https://docs.python.org/3/).',
  },
  { type: 'callout', tone: 'warning', title: 'Sorted only', text: 'Unsorted input gives wrong answers.' },
  { type: 'code', language: 'http', code: 'GET / HTTP/1.1' },
  { type: 'code_variants', variants: { java: 'int x = 1;', python: 'x = 1' } },
  { type: 'code_ref', role: 'reference' },
  { type: 'table', headers: ['', 'Java'], rows: [['Typing', 'static']] },
  { type: 'qa', items: [{ q: 'What is `O(log n)`?', a: 'Logarithmic time.' }] },
  { type: 'exercise', prompt: 'Trace it', hint: 'Start in the middle', solution: 'Index 4' },
];

function renderIn(language: string) {
  return render(
    <LessonProvider value={{ language, languages, implementations }}>
      <ContentBlocks blocks={blocks} />
    </LessonProvider>,
  );
}

afterEach(cleanup);

describe('lesson block renderer', () => {
  it('matches the snapshot for Java', () => {
    const { container } = renderIn('java');
    expect(container.innerHTML).toMatchSnapshot();
  });

  it('changes only language-dependent blocks when the language switches', () => {
    const java = renderIn('java').container;
    const javaChildren = [...java.firstElementChild!.children].map((c) => c.outerHTML);
    const python = renderIn('python').container;
    const pythonChildren = [...python.firstElementChild!.children].map((c) => c.outerHTML);
    expect(javaChildren).toHaveLength(blocks.length);
    blocks.forEach((b, i) => {
      const changed = javaChildren[i] !== pythonChildren[i];
      expect(changed, `${b.type} changed=${changed}`).toBe(
        b.type === 'code_variants' || b.type === 'code_ref',
      );
    });
  });

  it('falls back to an available language with a visible notice', () => {
    renderIn('javascript');
    expect(screen.getAllByRole('note')[0]!.textContent).toBe(
      'Not available in JavaScript yet — showing Java.',
    );
  });

  it('renders safe external links, reveals answers on demand and highlights noted lines', () => {
    const { container } = renderIn('java');
    const link = screen.getByRole('link', { name: 'docs' });
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    expect(container.querySelector('details')!.open).toBe(false);
    const note = screen.getByRole('button', { name: /L1/ });
    fireEvent.click(note);
    expect(note.getAttribute('aria-pressed')).toBe('true');
    expect(note.closest('figure')!.querySelector('[data-line="1"]')!.className).toContain('bg-accent-soft');
    expect(screen.getByText('Not yet run by the platform')).toBeTruthy();
  });

  it('never renders raw HTML from content', () => {
    const { container } = render(
      <ContentBlocks blocks={[{ type: 'paragraph', text: '<img src=x onerror=alert(1)>' }]} />,
    );
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('resolves languages in lesson order', () => {
    expect(resolveLanguage(['python', 'java'], 'csharp', languages)).toBe('java');
    expect(resolveLanguage(['python'], 'python', languages)).toBe('python');
  });
});
