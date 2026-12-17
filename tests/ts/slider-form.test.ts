/**
 * bfields — a slider's typed value box must never block the host form's submit.
 * Older versions could store values outside min/max or off the step (3D Viewer
 * exposure 6 or 1.25); the browser's validation of the box stopped Update.
 */

import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import NumberField from '../../ui/fields/Number';
import type { Field } from '../../ui/core/types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const slider: Field = {
	id: 'exposure',
	type: 'slider',
	core: 'number',
	title: 'Exposure',
	subtitle: '',
	desc: '',
	before: '',
	after: '',
	class: '',
	display: false,
	layout: '',
	icon: '',
	props: { presentation: 'slider', min: 0.1, max: 5, step: 0.1 },
};

function mountInForm(value: string): HTMLFormElement {
	const form = document.createElement('form');
	const container = document.createElement('div');
	form.appendChild(container);
	document.body.appendChild(form);
	act(() =>
		createRoot(container).render(
			createElement(NumberField, { unique: 'u', id: 'bf-exposure', field: slider, value, values: {}, onChange: () => {} })
		)
	);
	return form;
}

describe('slider value box and the host form', () => {
	it.each(['6', '0.05', '1.25', '2.5'])('stored %s leaves the form submittable', (stored) => {
		const form = mountInForm(stored);
		const box = form.querySelector<HTMLInputElement>('.bfields-slider__value')!;

		expect(box.value).toBe(stored);
		// Browsers snap a range input to its step; jsdom does not, so ranges are left out here.
		const invalid = Array.from(form.elements).filter((el) => (el as HTMLInputElement).type !== 'range' && !(el as HTMLInputElement).checkValidity());
		expect(invalid).toHaveLength(0);
		expect(box.form).toBeNull();
	});
});
