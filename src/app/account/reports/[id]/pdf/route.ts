import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createPdf } from '@/lib/pdf';
import { formatDateTime } from '@/lib/format';
import { MEAL_TYPES, REPORT_FIELDS, type ReportContent } from '@/lib/clinical';

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const supabase = await createClient();
  const { data: r } = await supabase.from('consultation_reports').select('id,status,content,customer_id,nutritionist_id,appointment_id,approved_at').eq('id', id).maybeSingle();   // RLS: customers only get approved reports
  if (!r || r.status !== 'approved') return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const [{ data: cust }, { data: nut }, { data: appt }] = await Promise.all([supabase.from('user_profiles').select('full_name,email,phone,date_of_birth').eq('id', r.customer_id).maybeSingle(), supabase.from('public_nutritionists').select('full_name,qualifications,category_name').eq('id', r.nutritionist_id).maybeSingle(), supabase.from('appointments').select('starts_at,reference,mode').eq('id', r.appointment_id).maybeSingle()]);
  const c = r.content as ReportContent;
  const pdf = await createPdf('Consultation report', `Approved ${formatDateTime(r.approved_at)}`); pdf.subtitle();
  pdf.heading('1. Customer details').kv('Name', cust?.full_name ?? '-').kv('Email', cust?.email ?? '-').kv('Phone', cust?.phone ?? '-').kv('Date of birth', cust?.date_of_birth ?? '-');
  pdf.heading('2. Consultation').kv('Date', appt ? formatDateTime(appt.starts_at) : '-').kv('Reference', appt?.reference ?? '-').kv('Nutritionist', nut?.full_name ?? '-').kv('Qualifications', nut?.qualifications ?? '-');
  REPORT_FIELDS.forEach(([k, label], i) => { pdf.heading(`${i + 3}. ${label}`).para(c[k]); });
  if (c.meal_plan_id) {
    const { data: plan } = await supabase.from('meal_plans').select('id,title,goals,dietary_instructions,status').eq('id', c.meal_plan_id).maybeSingle();
    if (plan) {
      const { data: items } = await supabase.from('meal_plan_items').select('day_index,meal_type,food_items,portion').eq('meal_plan_id', plan.id).order('day_index');
      pdf.heading(`8. Personalised meal plan: ${plan.title}`); if (plan.goals) pdf.para(`Goals: ${plan.goals}`); if (plan.dietary_instructions) pdf.para(plan.dietary_instructions);
      const label = Object.fromEntries(MEAL_TYPES); const order = MEAL_TYPES.map(([k]) => k); let day = 0;
      for (const i of [...(items ?? [])].sort((a, b) => a.day_index - b.day_index || order.indexOf(a.meal_type) - order.indexOf(b.meal_type))) { if (i.day_index !== day) { day = i.day_index; pdf.para(`Day ${day}`, { bold: true, size: 10.5 }); } pdf.para(`${label[i.meal_type]}: ${i.food_items}${i.portion ? ` (${i.portion})` : ''}`, { size: 10 }); }
    }
  }
  const bytes = await pdf.finish();
  return new NextResponse(Buffer.from(bytes), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="consultation-report.pdf"', 'Cache-Control': 'private, no-store' } });
}
