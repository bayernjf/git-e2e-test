# Web Calculator

A self-contained calculator built with plain HTML, CSS, and JavaScript. It has no build step, dependencies, external fonts, or network requests.

## Open

Open `index.html` directly in a modern browser. Alternatively, from this directory run:

```sh
python3 -m http.server 8000
```

Then visit <http://localhost:8000>.

## Controls

- Click or tap the buttons, or use the keyboard.
- Digits `0`–`9`, `.`, `+`, `-`, `*`, and `/` enter values and operators.
- `Enter` or `=` calculates; `Backspace` deletes a digit.
- `Escape` or `C` performs all clear (AC); `%` converts the current value to a percentage.
- The +/- button toggles the current number's sign.

Division by zero and non-finite results show an error; press AC (or any digit) to start again.
