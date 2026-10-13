/**
 * bfields — a toggle switched on and back off leaves the screen pristine.
 *
 * Codestar saved an untouched switcher as '' and a bare checkbox as '0'; the
 * Toggle writes '0' and '' respectively. The dirty check must not count that.
 */

import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import AdminShell from '../../ui/layout/AdminShell';
import Toggle from '../../ui/fields/Toggle';
import Text from '../../ui/fields/Text';
import { registerField } from '../../ui/core/registry';
import { createStore } from '../../ui/core/store';
import { fieldEquality, sameStored } from '../../ui/core/pristine';
import type { BootPayload, Field, Section, Values } from '../../ui/core/types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

registerField('toggle', Toggle);
registerField('text', Text);

const field = (id: string, extra: Partial<Field> = {}): Field => ({
	id,
	type: 'switcher',
	core: 'toggle',
	title: `Title ${id}`,
	subtitle: '',
	desc: '',
	before: '',
	after: '',
	class: '',
	pro: false,
	display: false,
	layout: '',
	icon: '',
	props: {},
	default: '',
	...extra,
});

const text = (id: string): Field => field(id, { type: 'text', core: 'text' });
const section = (fields: Field[]): Section => ({ id: 's', slug: 's', title: 'S', icon: '', layout: 'rows', fields });

describe('sameStored', () => {
	test('toggle off values are equivalent, on and off are not', () => {
		const toggle = field('t');
		expect(sameStored(toggle, '0', '')).toBe(true);
		expect(sameStored(toggle, '', 0)).toBe(true);
		expect(sameStored(toggle, false, '0')).toBe(true);
		expect(sameStored(toggle, '1', '1')).toBe(true);
		expect(sameStored(toggle, '1', '')).toBe(false);
		expect(sameStored(toggle, '0', '1')).toBe(false);
	});

	test('on values compare by bytes, since a strict reader takes only "1" as on', () => {
		const toggle = field('t');
		expect(sameStored(toggle, '1', true)).toBe(false);
		expect(sameStored(toggle, '1', 1)).toBe(false);
		expect(sameStored(toggle, '1', 'yes')).toBe(false);
	});

	test('a missing value still counts as a change', () => {
		expect(sameStored(field('t'), '0', undefined)).toBe(false);
		expect(sameStored(field('t'), '0', null)).toBe(false);
	});

	test('non-toggle fields keep byte comparison', () => {
		expect(sameStored(text('x'), '0', '')).toBe(false);
		expect(sameStored(undefined, '0', '')).toBe(false);
	});

	test('toggles inside group rows and fieldsets compare by meaning, other keys by bytes', () => {
		const rows = field('rows', { type: 'group', core: 'repeater', fields: [field('on'), text('label')] });
		expect(sameStored(rows, [{ on: '0', label: 'a' }], [{ on: '', label: 'a' }])).toBe(true);
		expect(sameStored(rows, [{ on: '0', label: 'a' }], [{ on: '', label: 'b' }])).toBe(false);
		expect(sameStored(rows, [{ label: 'a', on: '0' }], [{ on: '', label: 'a' }])).toBe(false);
		expect(sameStored(rows, [{ on: '0' }], [{ on: '' }, { on: '' }])).toBe(false);

		const set = field('set', { type: 'fieldset', core: 'fieldset', fields: [field('on')] });
		expect(sameStored(set, { on: '0' }, { on: '' })).toBe(true);
	});
});

describe('store dirty check', () => {
	const sections = [section([field('autoplay'), field('checkbox', { type: 'checkbox' }), text('label')])];
	const initial = (): Values => ({ autoplay: '', checkbox: '0', label: '' });

	test('on then off is pristine; the bytes the store holds are the Toggle\'s', () => {
		const store = createStore(initial(), fieldEquality(sections));
		store.setValue('autoplay', '1');
		expect(store.isDirty()).toBe(true);
		store.setValue('autoplay', '0');
		store.setValue('checkbox', '');
		expect(store.isDirty()).toBe(false);
		expect(store.dirtyIds()).toEqual([]);
		expect(store.get()).toEqual({ autoplay: '0', checkbox: '', label: '' });
	});

	test('a text field holding "0" instead of "" is still dirty', () => {
		const store = createStore(initial(), fieldEquality(sections));
		store.setValue('label', '0');
		expect(store.dirtyIds()).toEqual(['label']);
	});

	test('without a comparator the store compares bytes, as before', () => {
		const store = createStore(initial());
		store.setValue('autoplay', '0');
		expect(store.isDirty()).toBe(true);
	});
});

describe('options screen', () => {
	test('switching a toggle on and off clears the unsaved bar and disarms the leave guard', () => {
		const sections = [section([field('autoplay')])];
		const boot = {
			schema: {
				schema: 1,
				unique: 'pristine',
				kind: 'options',
				args: { title: 'Screen', showSearch: false, showResetAll: false, showResetSection: false, showFormWarning: true, brand: {} },
				sections,
			},
			values: { autoplay: '' },
			aliases: {},
			undeclared: [],
		} as unknown as BootPayload;

		const added = jest.spyOn(window, 'addEventListener');
		const removed = jest.spyOn(window, 'removeEventListener');
		const container = document.createElement('div');
		document.body.appendChild(container);
		act(() => createRoot(container).render(createElement(AdminShell, { boot, store: createStore(boot.values, fieldEquality(sections)) })));

		const toggle = container.querySelector<HTMLButtonElement>('.bfields-toggle') as HTMLButtonElement;
		const guards = () => added.mock.calls.filter(([type]) => type === 'beforeunload').map(([, handler]) => handler);

		act(() => toggle.click());
		expect(toggle.getAttribute('aria-checked')).toBe('true');
		expect(container.querySelector('.bfields-actions__status--dirty')).not.toBeNull();
		expect(guards()).toHaveLength(1);

		act(() => toggle.click());
		expect(toggle.getAttribute('aria-checked')).toBe('false');
		expect(container.querySelector('.bfields-actions__status--dirty')).toBeNull();
		expect(removed.mock.calls.some(([type, handler]) => type === 'beforeunload' && handler === guards()[0])).toBe(true);
		expect(guards()).toHaveLength(1);

		added.mockRestore();
		removed.mockRestore();
	});
});
