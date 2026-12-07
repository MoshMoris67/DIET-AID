import { Alert } from '@/components/ui';
export function AdminBanner({ saved, error }: { saved?: string; error?: string }) {
  if (error) return <div className="mb-4"><Alert tone="error">{error}</Alert></div>;
  if (saved) return <div className="mb-4"><Alert tone="success">Saved.</Alert></div>;
  return null;
}
