(() => {
  "use strict";

  const MAX_DIGITS = 15;
  const OPERATOR_SYMBOLS = { "+": "+", "-": "−", "*": "×", "/": "÷" };

  const resultDisplay = document.getElementById("result");
  const expressionDisplay = document.getElementById("expression");
  const statusDisplay = document.getElementById("status");
  const keypad = document.querySelector(".keypad");

  let currentValue = "0";
  let firstOperand = null;
  let pendingOperator = null;
  let waitingForOperand = false;
  let justEvaluated = false;
  let hasError = false;

  function setStatus(message) {
    statusDisplay.textContent = message;
  }

  function updateDisplay() {
    resultDisplay.textContent = currentValue;
    expressionDisplay.textContent = buildExpression();
  }

  function buildExpression() {
    if (firstOperand === null || pendingOperator === null) {
      return justEvaluated ? expressionDisplay.textContent : "\u00a0";
    }

    return `${formatNumber(firstOperand)} ${OPERATOR_SYMBOLS[pendingOperator]}`;
  }

  function clearAll() {
    currentValue = "0";
    firstOperand = null;
    pendingOperator = null;
    waitingForOperand = false;
    justEvaluated = false;
    hasError = false;
    expressionDisplay.textContent = "\u00a0";
    setStatus("");
    updateDisplay();
  }

  function clearForNewEntry() {
    if (justEvaluated) {
      firstOperand = null;
      pendingOperator = null;
      expressionDisplay.textContent = "\u00a0";
    }
    justEvaluated = false;
    setStatus("");
  }

  function inputDigit(digit) {
    if (hasError) {
      clearAll();
    }
    const replaceCurrentValue = waitingForOperand || justEvaluated;
    clearForNewEntry();

    const digitCount = currentValue.replace(/[^0-9]/g, "").length;
    if (!replaceCurrentValue && digitCount >= MAX_DIGITS) {
      setStatus(`Up to ${MAX_DIGITS} digits per number.`);
      return;
    }

    if (replaceCurrentValue) {
      currentValue = digit;
      waitingForOperand = false;
    } else if (currentValue === "0") {
      currentValue = digit;
    } else if (currentValue === "-0") {
      currentValue = `-${digit}`;
    } else {
      currentValue += digit;
    }

    updateDisplay();
  }

  function inputDecimal() {
    if (hasError) {
      clearAll();
    }
    const startNewNumber = waitingForOperand || justEvaluated;
    clearForNewEntry();

    if (startNewNumber) {
      currentValue = "0.";
      waitingForOperand = false;
    } else if (!currentValue.includes(".")) {
      currentValue += ".";
    }

    updateDisplay();
  }

  function toggleSign() {
    if (hasError) {
      return;
    }
    clearForNewEntry();

    if (waitingForOperand) {
      currentValue = "-0";
      // Keep operator mode, but accept following digits as this negative operand.
      waitingForOperand = false;
    } else if (currentValue.startsWith("-")) {
      currentValue = currentValue.slice(1);
    } else if (currentValue !== "0") {
      currentValue = `-${currentValue}`;
    }

    updateDisplay();
  }

  function percent() {
    if (hasError) {
      return;
    }

    const value = Number(currentValue);
    if (!Number.isFinite(value)) {
      showError("Invalid number. Press AC to reset.");
      return;
    }

    currentValue = formatNumber(value / 100);
    waitingForOperand = false;
    justEvaluated = false;
    setStatus("");
    updateDisplay();
  }

  function backspace() {
    if (hasError) {
      clearAll();
      return;
    }

    if (waitingForOperand) {
      return;
    }

    if (justEvaluated) {
      firstOperand = null;
      pendingOperator = null;
      justEvaluated = false;
      expressionDisplay.textContent = "\u00a0";
    }

    if (currentValue.length <= 1 || (currentValue.length === 2 && currentValue.startsWith("-"))) {
      currentValue = "0";
    } else {
      currentValue = currentValue.slice(0, -1);
    }

    setStatus("");
    updateDisplay();
  }

  function calculate(left, right, operator) {
    switch (operator) {
      case "+":
        return left + right;
      case "-":
        return left - right;
      case "*":
        return left * right;
      case "/":
        if (right === 0) {
          throw new Error("Cannot divide by zero.");
        }
        return left / right;
      default:
        throw new Error("Invalid expression.");
    }
  }

  function formatNumber(value) {
    if (!Number.isFinite(value)) {
      throw new Error("Result is not a finite number.");
    }
    if (Object.is(value, -0) || value === 0) {
      return "0";
    }

    const rounded = Number.parseFloat(value.toPrecision(12));
    return String(rounded);
  }

  function showError(message) {
    hasError = true;
    currentValue = "Error";
    firstOperand = null;
    pendingOperator = null;
    waitingForOperand = false;
    justEvaluated = false;
    resultDisplay.textContent = currentValue;
    setStatus(`${message} Press AC to reset.`);
  }

  function chooseOperator(nextOperator) {
    if (hasError) {
      return;
    }

    const inputValue = Number(currentValue);
    if (!Number.isFinite(inputValue)) {
      showError("Invalid number.");
      return;
    }

    if (pendingOperator !== null && waitingForOperand) {
      pendingOperator = nextOperator;
      updateDisplay();
      return;
    }

    try {
      if (firstOperand === null || pendingOperator === null) {
        firstOperand = inputValue;
      } else {
        const result = calculate(firstOperand, inputValue, pendingOperator);
        firstOperand = result;
        currentValue = formatNumber(result);
      }

      pendingOperator = nextOperator;
      waitingForOperand = true;
      justEvaluated = false;
      setStatus("");
      updateDisplay();
    } catch (error) {
      showError(error.message === "Cannot divide by zero."
        ? error.message
        : "Invalid expression.");
    }
  }

  function equals() {
    if (hasError || pendingOperator === null || firstOperand === null) {
      return;
    }

    const rightOperand = Number(currentValue);
    if (!Number.isFinite(rightOperand)) {
      showError("Invalid expression.");
      return;
    }

    const leftOperand = firstOperand;
    const operator = pendingOperator;

    try {
      const result = calculate(leftOperand, rightOperand, operator);
      const formattedResult = formatNumber(result);
      expressionDisplay.textContent =
        `${formatNumber(leftOperand)} ${OPERATOR_SYMBOLS[operator]} ` +
        `${formatNumber(rightOperand)} =`;
      currentValue = formattedResult;
      resultDisplay.textContent = formattedResult;
      firstOperand = null;
      pendingOperator = null;
      waitingForOperand = false;
      justEvaluated = true;
      hasError = false;
      setStatus("");
    } catch (error) {
      showError(error.message === "Cannot divide by zero."
        ? error.message
        : "Invalid expression.");
    }
  }

  function activateButton(button) {
    if (!button) {
      return;
    }

    const action = button.dataset.action;
    switch (action) {
      case "digit":
        inputDigit(button.dataset.digit);
        break;
      case "decimal":
        inputDecimal();
        break;
      case "operator":
        chooseOperator(button.dataset.operator);
        break;
      case "sign":
        toggleSign();
        break;
      case "percent":
        percent();
        break;
      case "clear":
        clearAll();
        break;
      case "backspace":
        backspace();
        break;
      case "equals":
        equals();
        break;
      default:
        break;
    }
  }

  function flashButton(button) {
    if (!button) {
      return;
    }
    button.classList.add("is-pressed");
    window.setTimeout(() => button.classList.remove("is-pressed"), 120);
  }

  keypad.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button || !keypad.contains(button)) {
      return;
    }
    activateButton(button);
  });

  document.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }

    let selector = null;
    const key = event.key;

    if (/^[0-9]$/.test(key)) {
      selector = `button[data-action="digit"][data-digit="${key}"]`;
    } else if (key === "." || key === ",") {
      selector = 'button[data-action="decimal"]';
    } else if (["+", "-", "*", "/"].includes(key)) {
      selector = `button[data-action="operator"][data-operator="${key}"]`;
    } else if (key === "Enter" || key === "=") {
      selector = 'button[data-action="equals"]';
    } else if (key === "Backspace") {
      selector = 'button[data-action="backspace"]';
    } else if (key === "Escape" || key.toLowerCase() === "c") {
      selector = 'button[data-action="clear"]';
    } else if (key === "%") {
      selector = 'button[data-action="percent"]';
    } else {
      return;
    }

    event.preventDefault();
    const button = document.querySelector(selector);
    flashButton(button);
    activateButton(button);
  });

  clearAll();
})();
