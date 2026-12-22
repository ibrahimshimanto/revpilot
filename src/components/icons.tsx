// Icons come from Lucide (lucide.dev), the same set used in the Figma design system.
// Keep the short names below so screens don't depend on Lucide's naming.
import {
  ArrowUp, Bell, Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, Columns3, Ellipsis,
  FileText, Folder, Sparkles, House, Link, ListFilter, Mail, Plus, RefreshCw, Search, SlidersHorizontal, Table,
  TriangleAlert, Undo2, Upload, Users, Wallet, X, type LucideIcon,
} from 'lucide-react';

const ICONS = {
  home: House, folder: Folder, users: Users, wallet: Wallet, settings: SlidersHorizontal, search: Search,
  bell: Bell, plus: Plus, down: ChevronDown, right: ChevronRight, left: ChevronLeft, check: Check,
  clock: Clock, alert: TriangleAlert, mail: Mail, calendar: Calendar, file: FileText, more: Ellipsis,
  x: X, undo: Undo2, again: RefreshCw, up: ArrowUp, upload: Upload, filter: ListFilter, table: Table,
  link: Link, columns: Columns3, ai: Sparkles,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

export const Icon = ({ name, size = 17, className }: { name: IconName; size?: number; className?: string }) => {
  const Svg = ICONS[name];
  return <Svg size={size} strokeWidth={2} className={className} aria-hidden="true" />;
};

// The RevPilot logo mark stays our own drawing.
export const Plane = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 21l21-9L2 3v7l15 2-15 2v7z" fill="currentColor" /></svg>
);
