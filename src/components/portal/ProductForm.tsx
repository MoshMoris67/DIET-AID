import { Button, Field } from '@/components/ui';
import { saveProductAction } from '@/app/admin/commerce-actions';
type P = { id?: string; name?: string; slug?: string; sku?: string | null; category_id?: string; price?: number; short_description?: string | null; description?: string | null; ingredients?: string | null; nutritional_info?: string | null; low_stock_threshold?: number; status?: string };
export function ProductForm({ p = {}, categories }: { p?: P; categories: { id: string; name: string }[] }) {
  return (<form action={saveProductAction} className="grid max-w-3xl gap-4 sm:grid-cols-2">{p.id && <input type="hidden" name="id" value={p.id} />}
    <div className="sm:col-span-2"><Field label="Product name" htmlFor="name"><input id="name" name="name" defaultValue={p.name} className="input" required /></Field></div>
    <Field label="Category" htmlFor="category_id"><select id="category_id" name="category_id" defaultValue={p.category_id ?? ''} className="input" required><option value="" disabled>Select…</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
    <Field label="Price (UGX)" htmlFor="price"><input id="price" name="price" type="number" min={0} step={500} defaultValue={p.price ?? ''} className="input" required /></Field>
    <Field label="SKU" htmlFor="sku"><input id="sku" name="sku" defaultValue={p.sku ?? ''} className="input" /></Field>
    <Field label="URL slug" htmlFor="slug" hint="Leave blank to generate from the name"><input id="slug" name="slug" defaultValue={p.slug} className="input" /></Field>
    <div className="sm:col-span-2"><Field label="Short description" htmlFor="short_description"><input id="short_description" name="short_description" defaultValue={p.short_description ?? ''} className="input" /></Field></div>
    <div className="sm:col-span-2"><Field label="Description" htmlFor="description" hint="Describe what the product is. Do not make medical or therapeutic claims."><textarea id="description" name="description" rows={4} defaultValue={p.description ?? ''} className="input" /></Field></div>
    <Field label="Ingredients" htmlFor="ingredients"><textarea id="ingredients" name="ingredients" rows={3} defaultValue={p.ingredients ?? ''} className="input" /></Field>
    <Field label="Nutritional information" htmlFor="nutritional_info"><textarea id="nutritional_info" name="nutritional_info" rows={3} defaultValue={p.nutritional_info ?? ''} className="input" /></Field>
    <Field label="Low-stock alert at" htmlFor="low_stock_threshold"><input id="low_stock_threshold" name="low_stock_threshold" type="number" min={0} defaultValue={p.low_stock_threshold ?? 5} className="input" /></Field>
    <Field label="Status" htmlFor="status"><select id="status" name="status" defaultValue={p.status ?? 'draft'} className="input"><option value="draft">Draft (hidden)</option><option value="active">Active (visible in shop)</option><option value="inactive">Inactive (hidden)</option></select></Field>
    <div className="sm:col-span-2"><Button type="submit">{p.id ? 'Save changes' : 'Create product'}</Button></div></form>);
}
