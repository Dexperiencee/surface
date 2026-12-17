import type { Meta, StoryObj } from '@storybook/react';
import { MethodBadge } from './Badge';

const meta = {
  title: 'UI/MethodBadge',
  component: MethodBadge,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
  argTypes: {
    method: {
      control: 'select',
      options: ['cash', 'card', 'stellar'],
    },
  },
} satisfies Meta<typeof MethodBadge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Cash: Story = {
  args: { method: 'cash' },
};

export const Card: Story = {
  args: { method: 'card' },
};

export const Stellar: Story = {
  args: { method: 'stellar' },
};

export const AllMethods: Story = {
  args: { method: 'cash' },
  render: () => (
    <div className="flex gap-2">
      <MethodBadge method="cash" />
      <MethodBadge method="card" />
      <MethodBadge method="stellar" />
    </div>
  ),
};
