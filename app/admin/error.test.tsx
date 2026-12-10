import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import AdminError from './error';

describe('AdminError boundary', () => {
  it('renders the admin error shell with the message', () => {
    render(<AdminError error={new Error('Invalid src prop on `next/image`')} reset={vi.fn()} />);

    expect(screen.getByTestId('admin-error-boundary')).toBeInTheDocument();
    expect(screen.getByTestId('admin-error-message')).toHaveTextContent('Invalid src prop');
  });

  it('surfaces the digest that a minified server error otherwise hides', () => {
    const error = Object.assign(new Error('An error occurred in the Server Components render.'), {
      digest: '3894521311',
    });

    render(<AdminError error={error} reset={vi.fn()} />);

    expect(screen.getByTestId('admin-error-digest')).toHaveTextContent('3894521311');
  });

  it('omits the digest line when there is no digest', () => {
    render(<AdminError error={new Error('boom')} reset={vi.fn()} />);

    expect(screen.queryByTestId('admin-error-digest')).not.toBeInTheDocument();
  });

  it('calls reset when Reintentar is clicked', () => {
    const reset = vi.fn();

    render(<AdminError error={new Error('boom')} reset={reset} />);
    fireEvent.click(screen.getByTestId('admin-error-reset-btn'));

    expect(reset).toHaveBeenCalledTimes(1);
  });
});
