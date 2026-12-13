import type { SeverityLevel } from '../core/rules/types.ts';
import { el } from './dom.ts';
import { icon, type IconName } from './icons.ts';

export const severityLevels: Record<SeverityLevel, { label: string; icon: IconName }> = {
  safe: { label: 'No warning signs', icon: 'circle-check' },
  info: { label: 'Information', icon: 'info' },
  caution: { label: 'Be careful', icon: 'triangle-alert' },
  danger: { label: 'Likely dangerous', icon: 'octagon-alert' },
};

/** Icon + label, because colour is never the only signal. */
export function severityBadge(level: SeverityLevel): HTMLSpanElement {
  const { label, icon: iconName } = severityLevels[level];
  return el('span', `badge badge-${level}`, icon(iconName, 16), label);
}
