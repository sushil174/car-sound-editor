export function sliders(element, list, onChange = () => {}) {
    element.replaceChildren();
    for (const s of list) {
        if (typeof s === 'string') {
            const heading = document.createElement('h3');
            heading.textContent = s;
            element.append(heading);
            continue;
        }
        const row = document.createElement('label');
        row.className = 'slider';
        const name = document.createElement('span');
        name.textContent = s.label;
        const value = document.createElement('output');
        const input = document.createElement('input');
        Object.assign(input, { type: 'range', min: s.min, max: s.max, step: s.step });
        input.value = s.target[s.key];
        value.textContent = input.value;
        input.addEventListener('input', () => {
            s.target[s.key] = Number(input.value);
            value.textContent = input.value;
            onChange(s);
        });
        row.append(name, value, input);
        element.append(row);
    }
}
