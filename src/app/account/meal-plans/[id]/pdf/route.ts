import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createPdf } from '@/lib/pdf';
import { MEAL_TYPES } from '@/lib/clinical';
export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const supabase = await createClient();
  const { data: p } = await supabase.from('meal_plans').select('*').eq('id', id).maybeSingle();     // RLS: customer sees only active/completed
  if (!p) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const [{ data: items }, { data: cust }] = await Promise.all([supabase.from('meal_plan_items').select('*').eq('meal_plan_id', id).order('day_index'), supabase.from('user_profiles').select('full_name').eq('id', p.customer_id).maybeSingle()]);
  const pdf = await createPdf('Personalised meal plan', `${p.title} - ${cust?.full_name ?? ''}`); pdf.subtitle();
  if (p.start_date || p.end_date) pdf.kv('Period', `${p.start_date ?? ''} to ${p.end_date ?? ''}`);
  if (p.goals) pdf.heading('Goals').para(p.goals); if (p.dietary_instructions) pdf.heading('Dietary instructions').para(p.dietary_instructions);
  const label = Object.fromEntries(MEAL_TYPES); const order = MEAL_TYPES.map(([k]) => k); let day = 0;
  pdf.heading('Meal schedule');
  for (const i of [...(items ?? [])].sort((a, b) => a.day_index - b.day_index || order.indexOf(a.meal_type) - order.indexOf(b.meal_type))) { if (i.day_index !== day) { day = i.day_index; pdf.gap(4).para(`Day ${day}`, { bold: true }); } pdf.para(`${label[i.meal_type]}: ${i.food_items}${i.portion ? ` (${i.portion})` : ''}${i.notes ? ` - ${i.notes}` : ''}`, { size: 10 }); }
  if (p.recommendations) pdf.heading('Additional recommendations').para(p.recommendations);
  return new NextResponse(Buffer.from(await pdf.finish()), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="meal-plan.pdf"', 'Cache-Control': 'private, no-store' } });
}
