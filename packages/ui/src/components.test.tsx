// @vitest-environment jsdom
import { describe, expect, it, afterEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Button, Field, Input, Progress, Avatar, ChoiceGroup } from './index';

afterEach(cleanup);

describe('design system components', () => {
  it('Button disables itself and announces busy state while loading', () => {
    render(<Button loading>Save</Button>);
    const btn = screen.getByRole('button', { name: 'Save' });
    expect(btn).toHaveProperty('disabled', true);
    expect(btn.getAttribute('aria-busy')).toBe('true');
  });

  it('Field wires label, hint and error to the control', () => {
    render(
      <Field label="Email" hint="We never share it" error="Required">
        <Input />
      </Field>,
    );
    const input = screen.getByLabelText('Email');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const describedBy = input.getAttribute('aria-describedby')!;
    expect(document.getElementById(describedBy)?.textContent).toBe('Required');
  });

  it('Progress clamps and exposes ARIA values', () => {
    render(<Progress value={150} max={100} label="Weekly goal" />);
    const bar = screen.getByRole('progressbar', { name: 'Weekly goal' });
    expect(bar.getAttribute('aria-valuenow')).toBe('150');
    expect((bar.firstChild as HTMLElement).style.width).toBe('100%');
  });

  it('Avatar falls back to initials', () => {
    render(<Avatar name="Asha Rao Kumar" />);
    expect(screen.getByText('AR')).toBeTruthy();
  });

  it('ChoiceGroup is a native radio group', () => {
    render(
      <ChoiceGroup
        name="lvl"
        legend="Level"
        value="b"
        onChange={() => {}}
        options={[
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B' },
        ]}
      />,
    );
    expect((screen.getByRole('radio', { name: 'B' }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getByRole('group', { name: 'Level' })).toBeTruthy();
  });
});
