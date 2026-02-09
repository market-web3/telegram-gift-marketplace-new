import { format, formatDistanceToNow } from 'date-fns';

export function formatDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const daysDiff = diff / (1000 * 60 * 60 * 24);

  if (daysDiff < 1) {
    return formatDistanceToNow(d, { addSuffix: true });
  }

  if (daysDiff < 7) {
    return format(d, 'MMM d, h:mm a');
  }

  return format(d, 'MMM d, yyyy');
}

export function formatNumber(num: number | string, decimals = 2): string {
  const n = typeof num === 'string' ? parseFloat(num) : num;
  return n.toFixed(decimals);
}
