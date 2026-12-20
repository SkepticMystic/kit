// form-utils.js: set_nested_value / convert_formdata / create_field_proxy reads. WL_MODE selects
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const mode = process.env.WL_MODE;
export async function setup(mod, exp, ctx) {
	if (mode === 'set_nested') return (o, f, v) => mod.set_nested_value(o, f, v);
	if (mode === 'convert') return mod.convert_formdata;
	if (mode === 'field_name' || mode === 'field_items') {
		const input = { name: 'a', items: [{ x: 1 }, { x: 2 }] };
		const context = { form_id: 'f', get: () => input, set() {}, get_issues: () => [], get_touched: () => ({}), get_dirty: () => ({}) };
		return (key) => { const p = mod.create_field_proxy(context); return mode === 'field_name' ? typeof p.name : typeof p.items[0]; };
	}
	return mod[exp];
}
function fd() {
	const d = new FormData();
	for (const [k, v] of [['name', 'Ada'], ['email', 'a@b.c'], ['contact.addresses[0].street', 'Main'], ['contact.addresses[0].city', 'X'], ['contact.addresses[1].street', 'Side'], ['tags[]', 'a'], ['tags[]', 'b'], ['n:age', '5']]) d.append(k + '/f', v);
	return d;
}
export function cases() {
	if (mode === 'set_nested') return [[{}, { name: 'contact.addresses[0].street', type: null }, 'Main St']];
	if (mode === 'convert') return [['f', fd()]];
	if (mode === 'field_name' || mode === 'field_items') return [['x']];
	return [];
}
