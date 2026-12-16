import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import EmptyState from './EmptyState';

describe('EmptyState', () => {
  it('renders title', () => {
    render(<EmptyState title="No products yet" />);
    expect(screen.getByText('No products yet')).toBeInTheDocument();
  });

  it('renders children as a subtitle', () => {
    render(<EmptyState title="No products yet">Add your first product to get started.</EmptyState>);
    expect(screen.getByText('Add your first product to get started.')).toBeInTheDocument();
  });

  it('renders a button when action is { label, onClick } (#426)', async () => {
    const onClick = vi.fn();
    render(
      <EmptyState title="No products yet" action={{ label: 'Add the first product', onClick }} />,
    );
    const button = screen.getByRole('button', { name: 'Add the first product' });
    expect(button).toBeInTheDocument();
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('renders a custom ReactNode action unchanged', () => {
    render(
      <EmptyState title="No products yet" action={<a href="/new">Create one</a>} />,
    );
    expect(screen.getByRole('link', { name: 'Create one' })).toBeInTheDocument();
  });

  it('renders nothing for the action slot when action is undefined', () => {
    render(<EmptyState title="No products yet" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
