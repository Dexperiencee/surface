import { useState, type FormEvent } from 'react';
import Button from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Field';
import { useT } from '@/i18n';
import {
  useSaveSettlementConfig,
  useSendSettlementReport,
  useSettlementConfig,
} from '@/hooks/useSettlementReport';

// A representative list of IANA timezone identifiers grouped by region.
const TIMEZONES = [
  'UTC',
  'Africa/Lagos',
  'Africa/Nairobi',
  'Africa/Johannesburg',
  'Africa/Accra',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Sao_Paulo',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
  'Pacific/Auckland',
];

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function SettlementReportSettings() {
  const t = useT();
  const { data: config, isLoading } = useSettlementConfig();
  const save = useSaveSettlementConfig();
  const send = useSendSettlementReport();

  const [enabled, setEnabled] = useState(config?.enabled ?? false);
  const [timezone, setTimezone] = useState(config?.timezone ?? 'UTC');
  const [recipientEmail, setRecipientEmail] = useState(config?.recipientEmail ?? '');
  const [manualDate, setManualDate] = useState(todayISO());

  // Sync local state when remote config loads
  if (config && !isLoading) {
    if (config.enabled !== enabled && recipientEmail === '' && timezone === 'UTC') {
      setEnabled(config.enabled);
      setTimezone(config.timezone);
      setRecipientEmail(config.recipientEmail);
    }
  }

  function handleSave(e: FormEvent) {
    e.preventDefault();
    save.mutate({ enabled, timezone, recipientEmail });
  }

  function handleSendNow() {
    send.mutate(manualDate);
  }

  if (isLoading) return null;

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="flex items-center gap-3">
        <input
          id="settlement-enabled"
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          className="accent-brand h-4 w-4 rounded border-ink-line"
        />
        <label htmlFor="settlement-enabled" className="text-sm font-medium">
          {t('settlement.enableLabel')}
        </label>
      </div>

      <Select
        label={t('settlement.timezoneLabel')}
        value={timezone}
        onChange={(e) => setTimezone(e.target.value)}
        disabled={!enabled}
      >
        {TIMEZONES.map((tz) => (
          <option key={tz} value={tz}>
            {tz}
          </option>
        ))}
      </Select>

      <Input
        label={t('settlement.recipientLabel')}
        type="email"
        value={recipientEmail}
        onChange={(e) => setRecipientEmail(e.target.value)}
        placeholder={t('settlement.recipientPlaceholder')}
        required={enabled}
        disabled={!enabled}
      />

      <Button type="submit" disabled={save.isPending}>
        {save.isPending ? t('settlement.saving') : t('settlement.save')}
      </Button>

      <hr className="border-ink-line" />

      <div className="space-y-2">
        <p className="text-sm font-medium text-ink-2">{t('settlement.sendNowHeading')}</p>
        <div className="flex items-end gap-3">
          <Input
            label={t('settlement.dateLabel')}
            type="date"
            value={manualDate}
            onChange={(e) => setManualDate(e.target.value)}
            className="w-44"
          />
          <Button
            type="button"
            variant="secondary"
            onClick={handleSendNow}
            disabled={send.isPending}
          >
            {send.isPending ? t('settlement.sending') : t('settlement.sendButton')}
          </Button>
        </div>
        <p className="text-xs text-ink-3">{t('settlement.sendHint')}</p>
      </div>
    </form>
  );
}
