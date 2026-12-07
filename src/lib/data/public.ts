import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';

export type Category = { id: string; key: string; name: string; description: string | null; consultation_fee: number; currency: string; sort_order: number };
export type PublicNutritionist = {
  id: string; user_id: string; full_name: string; photo_path: string | null; qualifications: string; years_experience: number;
  specializations: string[]; bio: string | null; consultation_modes: string[]; category_id: string; category_key: string; category_name: string;
  consultation_fee: number; currency: string;
};
export type Product = { id: string; slug: string; name: string; short_description: string | null; price: number; currency: string; stock_on_hand: number; product_categories: { name: string; slug: string } | null; product_images: { storage_path: string; alt: string | null }[] };

export async function getCategories(): Promise<Category[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data } = await supabase.from('nutritionist_categories').select('id,key,name,description,consultation_fee,currency,sort_order').eq('active', true).order('sort_order');
  return (data ?? []) as Category[];
}

export async function getNutritionists(opts: { category?: string; specialization?: string; limit?: number } = {}): Promise<PublicNutritionist[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  let q = supabase.from('public_nutritionists').select('*').order('consultation_fee', { ascending: false }).order('full_name');
  if (opts.category) q = q.eq('category_key', opts.category);
  if (opts.specialization) q = q.contains('specializations', [opts.specialization]);
  if (opts.limit) q = q.limit(opts.limit);
  const { data } = await q;
  return (data ?? []) as PublicNutritionist[];
}

export async function getNutritionist(id: string): Promise<PublicNutritionist | null> {
  if (!isSupabaseConfigured || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from('public_nutritionists').select('*').eq('id', id).maybeSingle();
  return (data as PublicNutritionist) ?? null;
}

export async function getPublicSettings(): Promise<Record<string, unknown>> {
  if (!isSupabaseConfigured) return {};
  const supabase = await createClient();
  const { data } = await supabase.from('business_settings').select('key,value').eq('is_public', true);
  return Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
}

export async function getProducts(opts: { category?: string; q?: string; limit?: number } = {}): Promise<Product[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  let q = supabase.from('products').select('id,slug,name,short_description,price,currency,stock_on_hand,product_categories(name,slug),product_images(storage_path,alt)').eq('status', 'active').order('name');
  if (opts.q) q = q.ilike('name', `%${opts.q.replace(/[%_]/g, '')}%`);
  if (opts.limit) q = q.limit(opts.limit);
  const { data } = await q;
  let rows = (data ?? []) as unknown as Product[];
  if (opts.category) rows = rows.filter((p) => p.product_categories?.slug === opts.category);
  return rows;
}
export async function getProductCategories() {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data } = await supabase.from('product_categories').select('slug,name').eq('active', true).order('sort_order');
  return data ?? [];
}
export const MODE_LABEL: Record<string, string> = { online_video: 'Online video', telephone: 'Telephone', physical: 'Physical' };
