// One-off: create the first Super Admin. Usage:
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/bootstrap-super-admin.mjs owner@example.com "Full Name" "a-long-password"
import { createClient } from '@supabase/supabase-js';
const [email, name, password] = process.argv.slice(2);
if (!email || !name || !password) { console.error('usage: <email> <full name> <password>'); process.exit(1); }
const s = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { data, error } = await s.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { provisioned: true }, user_metadata: { full_name: name } });
if (error) throw error;
const { error: e2 } = await s.from('user_roles').insert({ user_id: data.user.id, role_key: 'super_admin' });
if (e2) throw e2;
await s.rpc('write_audit', { p_actor: data.user.id, p_action: 'bootstrap_super_admin', p_entity: 'user_profiles', p_entity_id: data.user.id });
console.log('Super Admin created:', data.user.id);
