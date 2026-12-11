document.addEventListener("DOMContentLoaded", function () {

    // ==========================================
    // 1. GRAPH PLOTTER PRO
    // ==========================================

    const equationList = document.getElementById("equation-list");
    const addButton = document.getElementById("add-equation");
    const plotButton = document.getElementById("plot-btn");
    const clearButton = document.getElementById("clear-btn");
    const resetButton = document.getElementById("reset-zoom");
    const downloadButton = document.getElementById("download-graph");

    const minInput = document.getElementById("x-min");
    const maxInput = document.getElementById("x-max");
    const graphElement = document.getElementById("math-graph");
    const messageElement = document.getElementById("graph-message");
    const rootResults = document.getElementById("root-results");

    let graphHasData = false;

    const graphColors = [
        "#2457d6", "#d4a72c", "#16a085",
        "#e05b5b", "#8854d0", "#e67e22"
    ];

    function showGraphMessage(message, error = false) {
        if (!messageElement) return;
        messageElement.textContent = message;
        messageElement.style.color = error ? "#dc2626" : "#64748b";
    }

    function getEquationInputs() {
        if (!equationList) return [];

        return Array.from(
            equationList.querySelectorAll(".equation-input")
        );
    }

    function addEquation(value = "") {
        if (!equationList) return;

        if (getEquationInputs().length >= 6) {
            showGraphMessage("Maximum of 6 equations allowed.", true);
            return;
        }

        const row = document.createElement("div");
        row.className = "equation-row";

        const input = document.createElement("input");
        input.type = "text";
        input.className = "equation-input";
        input.placeholder = "Example: sin(x)";
        input.value = value;

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "remove-equation";
        removeButton.textContent = "×";
        removeButton.setAttribute("aria-label", "Remove equation");

        removeButton.addEventListener("click", function () {
            if (getEquationInputs().length > 1) {
                row.remove();
                showGraphMessage("Equation removed. Plot again to update.");
            } else {
                input.value = "";
                showGraphMessage("At least one equation field is required.");
            }
        });

        row.append(input, removeButton);
        equationList.appendChild(row);
    }

    function evaluateEquation(compiled, x) {
        try {
            const result = compiled.evaluate({ x });

            if (typeof result === "number" && Number.isFinite(result)) {
                return result;
            }
        } catch (error) {
            return null;
        }

        return null;
    }

    function detectRoots(compiled, min, max) {
        const roots = [];
        const samples = 1500;
        const step = (max - min) / samples;

        let previousX = min;
        let previousY = evaluateEquation(compiled, previousX);

        for (let i = 1; i <= samples; i++) {
            const currentX = min + i * step;
            const currentY = evaluateEquation(compiled, currentX);

            if (previousY !== null && currentY !== null) {
                if (Math.abs(previousY) < 1e-8) {
                    roots.push(previousX);
                } else if (previousY * currentY < 0) {
                    let left = previousX;
                    let right = currentX;
                    let leftValue = previousY;

                    for (let j = 0; j < 45; j++) {
                        const middle = (left + right) / 2;
                        const middleValue = evaluateEquation(compiled, middle);

                        if (middleValue === null) break;

                        if (Math.abs(middleValue) < 1e-10) {
                            left = middle;
                            right = middle;
                            break;
                        }

                        if (leftValue * middleValue < 0) {
                            right = middle;
                        } else {
                            left = middle;
                            leftValue = middleValue;
                        }
                    }

                    roots.push((left + right) / 2);
                }
            }

            previousX = currentX;
            previousY = currentY;
        }

        if (previousY !== null && Math.abs(previousY) < 1e-8) {
            roots.push(previousX);
        }

        return roots.filter((root, index, array) =>
            array.findIndex(other => Math.abs(other - root) < 1e-5) === index
        );
    }

    function updateRootResults(results) {
        if (!rootResults) return;

        rootResults.innerHTML = "";

        if (!results.length) {
            rootResults.textContent = "No roots detected in the selected range.";
            return;
        }

        results.forEach(item => {
            const container = document.createElement("div");
            container.className = "root-item";

            const heading = document.createElement("strong");
            heading.textContent = item.equation;

            const value = document.createElement("div");
            value.textContent = item.roots.length
                ? item.roots.map(root => "x ≈ " + root.toFixed(5)).join(", ")
                : "No roots detected.";

            container.append(heading, value);
            rootResults.appendChild(container);
        });
    }

    function plotGraph() {
        if (!equationList || !graphElement) return;

        if (typeof math === "undefined" || typeof Plotly === "undefined") {
            showGraphMessage("Graph libraries did not load. Check your internet connection.", true);
            return;
        }

        const min = Number(minInput.value);
        const max = Number(maxInput.value);

        if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) {
            showGraphMessage("Enter a valid X minimum and X maximum.", true);
            return;
        }

        if (max - min > 10000) {
            showGraphMessage("Please choose an X range smaller than 10,000.", true);
            return;
        }

        const equations = getEquationInputs()
            .map(input => input.value.trim())
            .filter(Boolean);

        if (!equations.length) {
            showGraphMessage("Enter at least one equation.", true);
            return;
        }

        const traces = [];
        const rootData = [];
        const sampleCount = 700;

        for (let index = 0; index < equations.length; index++) {
            const equation = equations[index];

            try {
                const compiled = math.compile(equation);
                const xValues = [];
                const yValues = [];

                for (let i = 0; i < sampleCount; i++) {
                    const x = min + (i / (sampleCount - 1)) * (max - min);
                    xValues.push(x);
                    yValues.push(evaluateEquation(compiled, x));
                }

                const roots = detectRoots(compiled, min, max);

                traces.push({
                    x: xValues,
                    y: yValues,
                    type: "scatter",
                    mode: "lines",
                    name: "y = " + equation,
                    line: {
                        color: graphColors[index % graphColors.length],
                        width: 3
                    },
                    connectgaps: false
                });

                if (roots.length) {
                    traces.push({
                        x: roots,
                        y: roots.map(() => 0),
                        type: "scatter",
                        mode: "markers",
                        name: "Roots: " + equation,
                        marker: {
                            color: graphColors[index % graphColors.length],
                            size: 10
                        },
                        showlegend: false
                    });
                }

                rootData.push({ equation, roots });

            } catch (error) {
                showGraphMessage("Invalid equation: " + equation, true);
                return;
            }
        }

        const layout = {
            title: {
                text: "MathVision Graph Plotter",
                font: { size: 20, color: "#172554" }
            },
            paper_bgcolor: "#ffffff",
            plot_bgcolor: "#ffffff",
            margin: { l: 60, r: 25, t: 65, b: 65 },
            xaxis: {
                title: "X Axis",
                range: [min, max],
                zeroline: true,
                zerolinecolor: "#d4a72c",
                gridcolor: "#e8edf5"
            },
            yaxis: {
                title: "Y Axis",
                zeroline: true,
                zerolinecolor: "#d4a72c",
                gridcolor: "#e8edf5"
            },
            showlegend: true,
            legend: { orientation: "h", y: -0.2 },
            hovermode: "closest"
        };

        // Corrected Plotly promise chain
        Plotly.react(graphElement, traces, layout, {
            responsive: true,
            displaylogo: false,
            scrollZoom: true,
            modeBarButtonsToRemove: ["select2d", "lasso2d"]
        })
        .then(function () {
            graphHasData = true;
            updateRootResults(rootData);

            showGraphMessage(
                "Successfully plotted " + equations.length + " equation(s)."
            );

            // Save successful calculation to History
            window.MathVisionHistory?.add({
                module: "Graph Plotter",
                input: equations.join("; "),
                result: rootData.map(function (item) {
                    return item.equation + ": " +
                        (item.roots.length
                            ? item.roots.map(r => "x ≈ " + r.toFixed(5)).join(", ")
                            : "No roots detected");
                }).join(" | "),
                reuse: {
                    equations: equations,
                    min: min,
                    max: max
                }
            });
        })
        .catch(function (error) {
            console.error(error);
            showGraphMessage("Unable to display the graph.", true);
        });
    }

    function clearGraph() {
        if (typeof Plotly !== "undefined" && graphElement) {
            Plotly.purge(graphElement);
        }

        graphHasData = false;

        if (equationList) {
            equationList.innerHTML = "";
            addEquation();
        }

        if (rootResults) {
            rootResults.textContent = "Plot a graph to detect roots.";
        }

        showGraphMessage("Graph cleared.");
    }

    function resetZoom() {
        if (!graphHasData) {
            showGraphMessage("Plot a graph first.", true);
            return;
        }

        Plotly.relayout(graphElement, {
            "xaxis.autorange": true,
            "yaxis.autorange": true
        });

        showGraphMessage("Graph zoom reset.");
    }

    async function downloadGraph() {
        if (!graphHasData) {
            showGraphMessage("Plot a graph before downloading.", true);
            return;
        }

        try {
            await Plotly.downloadImage(graphElement, {
                format: "png",
                width: 1400,
                height: 900,
                filename: "MathVision-Graph"
            });

            showGraphMessage("Graph PNG downloaded successfully.");
        } catch (error) {
            console.error(error);
            showGraphMessage("Unable to download graph.", true);
        }
    }

    if (addButton) addButton.addEventListener("click", () => addEquation());
    if (plotButton) plotButton.addEventListener("click", plotGraph);
    if (clearButton) clearButton.addEventListener("click", clearGraph);
    if (resetButton) resetButton.addEventListener("click", resetZoom);
    if (downloadButton) downloadButton.addEventListener("click", downloadGraph);

    if (equationList) {
        equationList.addEventListener("keydown", function (event) {
            if (
                event.key === "Enter" &&
                event.target.classList.contains("equation-input")
            ) {
                plotGraph();
            }
        });
    }

    if (equationList && graphElement) {
        plotGraph();
    }


    // ==========================================
    // 2. EQUATION SOLVER
    // ==========================================

    const solverTabs = document.querySelectorAll(".solver-tab");
    const solveButton = document.getElementById("solve-equation");
    const resetSolverButton = document.getElementById("reset-equation");
    const solutionOutput = document.getElementById("solution-output");

    let currentType = "linear";

    const solverFields = {
        linear: document.getElementById("linear-fields"),
        quadratic: document.getElementById("quadratic-fields"),
        polynomial: document.getElementById("polynomial-fields")
    };

    function showSolverType(type) {
        currentType = type;

        Object.keys(solverFields).forEach(key => {
            if (solverFields[key]) {
                solverFields[key].hidden = key !== type;
            }
        });

        solverTabs.forEach(tab => {
            tab.classList.toggle("active", tab.dataset.type === type);
        });

        showEmptySolution();
    }

    function showEmptySolution() {
        if (!solutionOutput) return;

        solutionOutput.innerHTML = `
            <div class="empty-solution">
                <div class="empty-icon">∴</div>
                <h3>Ready to Solve</h3>
                <p>Enter your values and click Solve Equation.</p>
            </div>
        `;
    }

    function formatNumber(number) {
        if (Math.abs(number) < 1e-10) return "0";
        return Number(number.toFixed(8)).toString();
    }

    function showSolution(title, answer, steps) {
        if (!solutionOutput) return;

        solutionOutput.innerHTML = "";

        const result = document.createElement("div");
        result.className = "solution-result";

        const heading = document.createElement("h4");
        heading.textContent = title;

        const answerText = document.createElement("div");
        answerText.className = "answer";
        answerText.textContent = answer;

        result.append(heading, answerText);
        solutionOutput.appendChild(result);

        const stepsHeading = document.createElement("h4");
        stepsHeading.className = "steps-title";
        stepsHeading.textContent = "Step-by-Step Solution";

        solutionOutput.appendChild(stepsHeading);

        steps.forEach((step, index) => {
            const row = document.createElement("div");
            row.className = "solution-step";

            const number = document.createElement("div");
            number.className = "step-number";
            number.textContent = index + 1;

            const content = document.createElement("div");
            content.className = "step-content";
            content.textContent = step;

            row.append(number, content);
            solutionOutput.appendChild(row);
        });

        // Save successful solution to History
        let input = "";
        let reuse = { type: currentType };

        if (currentType === "linear") {
            const a = document.getElementById("linear-a").value;
            const b = document.getElementById("linear-b").value;

            input = `${a}x + (${b}) = 0`;
            reuse = { type: "linear", a, b };

        } else if (currentType === "quadratic") {
            const a = document.getElementById("quad-a").value;
            const b = document.getElementById("quad-b").value;
            const c = document.getElementById("quad-c").value;

            input = `${a}x² + (${b})x + (${c}) = 0`;
            reuse = { type: "quadratic", a, b, c };

        } else if (currentType === "polynomial") {
            const expression = document.getElementById("polynomial-equation").value;

            input = expression + " = 0";
            reuse = { type: "polynomial", expression };
        }

        window.MathVisionHistory?.add({
            module: "Equation Solver",
            input: input,
            result: answer,
            reuse: reuse
        });
    // Save calculation in MathVision History
let historyInput = "";
let historyReuse = {};

if (currentType === "linear") {
    historyInput =
        document.getElementById("linear-a").value +
        "x + " +
        document.getElementById("linear-b").value +
        " = 0";

    historyReuse = {
        type: "linear",
        a: document.getElementById("linear-a").value,
        b: document.getElementById("linear-b").value
    };

} else if (currentType === "quadratic") {
    historyInput = "Quadratic equation";

    historyReuse = {
        type: "quadratic",
        a: document.getElementById("quad-a").value,
        b: document.getElementById("quad-b").value,
        c: document.getElementById("quad-c").value
    };

} else {
    historyInput =
        document.getElementById("polynomial-equation").value;

    historyReuse = {
        type: "polynomial",
        expression: document.getElementById("polynomial-equation").value
    };
}

window.MathVisionHistory?.add({
    module: "Equation Solver",
    input: historyInput,
    result: answer,
    reuse: historyReuse
});}

    function showSolverError(message) {
        if (!solutionOutput) return;

        solutionOutput.innerHTML = "";

        const error = document.createElement("div");
        error.className = "solution-error";
        error.textContent = message;

        solutionOutput.appendChild(error);
    }

    function getNumber(id) {
        const input = document.getElementById(id);
        const value = Number(input.value);

        if (input.value.trim() === "" || !Number.isFinite(value)) {
            throw new Error("Please enter valid numerical values in all fields.");
        }

        return value;
    }

    // LINEAR EQUATION: ax + b = 0

    function solveLinear() {
        const a = getNumber("linear-a");
        const b = getNumber("linear-b");

        if (a === 0) {
            if (b === 0) {
                showSolution(
                    "Infinite Solutions",
                    "Every real number is a solution.",
                    [
                        "Given equation: 0x + 0 = 0.",
                        "This simplifies to 0 = 0.",
                        "The statement is true for every value of x."
                    ]
                );
            } else {
                showSolution(
                    "No Solution",
                    "The equation is inconsistent.",
                    [
                        `Given equation: 0x + ${formatNumber(b)} = 0.`,
                        `This simplifies to ${formatNumber(b)} = 0.`,
                        "Since b is non-zero, no value of x can satisfy it."
                    ]
                );
            }
            return;
        }

        const x = -b / a;

        showSolution(
            "Linear Equation Answer",
            "x = " + formatNumber(x),
            [
                `Given equation: ${formatNumber(a)}x + (${formatNumber(b)}) = 0.`,
                `Move the constant: ${formatNumber(a)}x = ${formatNumber(-b)}.`,
                `Divide both sides by ${formatNumber(a)}.`,
                `Therefore, x = ${formatNumber(-b)} / ${formatNumber(a)}.`,
                `Final answer: x = ${formatNumber(x)}.`
            ]
        );
    }

    // QUADRATIC EQUATION: ax² + bx + c = 0

    function solveQuadratic() {
        const a = getNumber("quad-a");
        const b = getNumber("quad-b");
        const c = getNumber("quad-c");

        if (a === 0) {
            showSolverError("Coefficient a cannot be zero for a quadratic equation. Use the Linear tab instead.");
            return;
        }

        const discriminant = b * b - 4 * a * c;

        const steps = [
            `Given equation: ${formatNumber(a)}x² + (${formatNumber(b)})x + (${formatNumber(c)}) = 0.`,
            `Identify a = ${formatNumber(a)}, b = ${formatNumber(b)}, c = ${formatNumber(c)}.`,
            `Discriminant D = b² - 4ac.`,
            `D = (${formatNumber(b)})² - 4(${formatNumber(a)})(${formatNumber(c)}).`,
            `D = ${formatNumber(discriminant)}.`
        ];

        let answer;

        if (discriminant > 1e-10) {
            const root1 = (-b + Math.sqrt(discriminant)) / (2 * a);
            const root2 = (-b - Math.sqrt(discriminant)) / (2 * a);

            answer = "x₁ = " + formatNumber(root1) +
                ", x₂ = " + formatNumber(root2);

            steps.push("Since D > 0, the equation has two distinct real roots.");
            steps.push("Apply the quadratic formula: x = (-b ± √D) / 2a.");
            steps.push("The two roots are " + formatNumber(root1) + " and " + formatNumber(root2) + ".");

        } else if (discriminant < -1e-10) {
            const realPart = -b / (2 * a);
            const imaginaryPart = Math.sqrt(-discriminant) / (2 * Math.abs(a));

            answer = "x₁ = " + formatNumber(realPart) + " + " +
                formatNumber(imaginaryPart) + "i, x₂ = " +
                formatNumber(realPart) + " - " +
                formatNumber(imaginaryPart) + "i";

            steps.push("Since D < 0, the equation has two complex conjugate roots.");
            steps.push("Real part = -b / 2a = " + formatNumber(realPart) + ".");
            steps.push("Imaginary magnitude = √(-D) / |2a| = " + formatNumber(imaginaryPart) + ".");

        } else {
            const root = -b / (2 * a);

            answer = "x₁ = x₂ = " + formatNumber(root);

            steps.push("Since D = 0, both roots are real and equal.");
            steps.push("x = -b / 2a.");
            steps.push("Repeated root = " + formatNumber(root) + ".");
        }

        showSolution("Quadratic Equation Answer", answer, steps);
    }

    // POLYNOMIAL EQUATION: numerical real roots

    function solvePolynomial() {
        if (typeof math === "undefined") {
            showSolverError("Math.js could not load. Check your internet connection.");
            return;
        }

        const expression = document.getElementById("polynomial-equation").value.trim();

        if (!expression) {
            showSolverError("Please enter a polynomial expression.");
            return;
        }

        let compiled;
        let derivative;

        try {
            const node = math.parse(expression);
            compiled = node.compile();
            derivative = math.derivative(node, "x").compile();
        } catch (error) {
            showSolverError("Invalid polynomial expression. Check your syntax.");
            return;
        }

        function f(x) {
            try {
                const value = compiled.evaluate({ x });
                return typeof value === "number" && Number.isFinite(value)
                    ? value : NaN;
            } catch (error) {
                return NaN;
            }
        }

        function df(x) {
            try {
                const value = derivative.evaluate({ x });
                return typeof value === "number" && Number.isFinite(value)
                    ? value : NaN;
            } catch (error) {
                return NaN;
            }
        }

        const roots = [];
        const min = -100;
        const max = 100;
        const samples = 4000;
        const step = (max - min) / samples;

        let previousX = min;
        let previousY = f(previousX);

        for (let i = 1; i <= samples; i++) {
            const currentX = min + i * step;
            const currentY = f(currentX);

            if (Number.isFinite(previousY) && Number.isFinite(currentY)) {
                if (Math.abs(previousY) < 1e-9) {
                    roots.push(previousX);

                } else if (previousY * currentY < 0) {
                    let left = previousX;
                    let right = currentX;
                    let leftValue = previousY;

                    for (let j = 0; j < 70; j++) {
                        const middle = (left + right) / 2;
                        const middleValue = f(middle);

                        if (!Number.isFinite(middleValue)) break;

                        if (Math.abs(middleValue) < 1e-12) {
                            left = middle;
                            right = middle;
                            break;
                        }

                        if (leftValue * middleValue < 0) {
                            right = middle;
                        } else {
                            left = middle;
                            leftValue = middleValue;
                        }
                    }

                    roots.push((left + right) / 2);
                }
            }

            previousX = currentX;
            previousY = currentY;
        }

        for (let start = -20; start <= 20; start += 1) {
            let x = start;

            for (let i = 0; i < 60; i++) {
                const y = f(x);
                const slope = df(x);

                if (!Number.isFinite(y) || !Number.isFinite(slope) ||
                    Math.abs(slope) < 1e-12) {
                    break;
                }

                const next = x - y / slope;

                if (!Number.isFinite(next) || Math.abs(next) > 100) break;

                if (Math.abs(next - x) < 1e-10) {
                    x = next;
                    break;
                }

                x = next;
            }

            if (Math.abs(f(x)) < 1e-7 && Math.abs(x) <= 100) {
                roots.push(x);
            }
        }

        const uniqueRoots = roots
            .filter(Number.isFinite)
            .sort((a, b) => a - b)
            .filter((root, index, array) =>
                index === 0 || Math.abs(root - array[index - 1]) > 1e-5
            );

        const steps = [
            `Given polynomial: ${expression} = 0.`,
            "The numerical method searches for real roots in the interval [-100, 100].",
            "Bisection refines sign-changing intervals; Newton's method also searches for possible repeated roots.",
            uniqueRoots.length
                ? "The following real roots were found: " + uniqueRoots.map(formatNumber).join(", ") + "."
                : "No real roots were detected in the search interval.",
            "Numerical results are approximations, not a proof that all roots have been found."
        ];

        const answer = uniqueRoots.length
            ? uniqueRoots.map((root, index) =>
                "x" + (index + 1) + " ≈ " + formatNumber(root)
            ).join("   |   ")
            : "No real roots detected";

        showSolution("Polynomial Equation Result", answer, steps);
    }

    function solveEquation() {
        try {
            if (currentType === "linear") {
                solveLinear();
            } else if (currentType === "quadratic") {
                solveQuadratic();
            } else if (currentType === "polynomial") {
                solvePolynomial();
            }
        } catch (error) {
            showSolverError(error.message || "Unable to solve this equation.");
        }
    }

    function resetSolver() {
        document.getElementById("linear-a").value = "2";
        document.getElementById("linear-b").value = "-10";

        document.getElementById("quad-a").value = "1";
        document.getElementById("quad-b").value = "-5";
        document.getElementById("quad-c").value = "6";

        document.getElementById("polynomial-equation").value =
            "x^3 - 6*x^2 + 11*x - 6";

        showEmptySolution();
    }

    solverTabs.forEach(tab => {
        tab.addEventListener("click", function () {
            showSolverType(tab.dataset.type);
        });
    });

    if (solveButton) {
        solveButton.addEventListener("click", solveEquation);
    }

    if (resetSolverButton) {
        resetSolverButton.addEventListener("click", resetSolver);
    }

    showSolverType("linear");


    // ==========================================
    // 3. CALCULUS LAB
    // ==========================================

    const calculusTabs = document.querySelectorAll(".calculus-tab");
    const calculusFormula = document.getElementById("calculus-formula");
    const calculusExpression = document.getElementById("calculus-expression");
    const calculateCalculusButton = document.getElementById("calculate-calculus");
    const resetCalculusButton = document.getElementById("reset-calculus");
    const calculusOutput = document.getElementById("calculus-output");
    const calculusExamples = document.querySelectorAll(".calculus-example");

    let calculusOperation = "differentiate";

    function showCalculusEmpty() {
        if (!calculusOutput) return;

        calculusOutput.innerHTML = `
            <div class="empty-solution">
                <div class="empty-icon">∫</div>
                <h3>Calculus Lab Ready</h3>
                <p>Enter a function of x and click Calculate.</p>
            </div>
        `;
    }

    function showCalculusError(message) {
        if (!calculusOutput) return;

        calculusOutput.innerHTML = "";

        const error = document.createElement("div");
        error.className = "solution-error";
        error.textContent = message;

        calculusOutput.appendChild(error);
    }

    function showCalculusResult(title, answer, steps, note = "") {
        if (!calculusOutput) return;

        calculusOutput.innerHTML = "";

        const result = document.createElement("div");
        result.className = "solution-result";

        const heading = document.createElement("h4");
        heading.textContent = title;

        const answerText = document.createElement("div");
        answerText.className = "calculus-result-line";
        answerText.textContent = answer;

        result.append(heading, answerText);
        calculusOutput.appendChild(result);

        const stepsHeading = document.createElement("h4");
        stepsHeading.className = "steps-title";
        stepsHeading.textContent = "Step-by-Step Explanation";

        calculusOutput.appendChild(stepsHeading);

        steps.forEach((step, index) => {
            const row = document.createElement("div");
            row.className = "solution-step";

            const number = document.createElement("div");
            number.className = "step-number";
            number.textContent = index + 1;

            const content = document.createElement("div");
            content.className = "step-content";
            content.textContent = step;

            row.append(number, content);
            calculusOutput.appendChild(row);
        });

        if (note) {
            const noteElement = document.createElement("p");
            noteElement.className = "calculus-note";
            noteElement.textContent = note;
            calculusOutput.appendChild(noteElement);
        }

        // Save successful calculus calculation to History
        const expression = calculusExpression.value.trim();

        window.MathVisionHistory?.add({
            module: "Calculus Lab",
            input: calculusOperation + ": " + expression,
            result: answer,
            reuse: {
                operation: calculusOperation,
                expression: expression
            }
        });
        // Save calculation in MathVision History
        window.MathVisionHistory?.add({
            module: "Calculus Lab",
            input: calculusOperation + ": " + calculusExpression.value.trim(),
            result: answer,
            reuse: {
                operation: calculusOperation,
                expression: calculusExpression.value.trim()
            }
        });
    }

    function setCalculusOperation(operation) {
        calculusOperation = operation;

        calculusTabs.forEach(tab => {
            tab.classList.toggle("active", tab.dataset.operation === operation);
        });

        if (calculusFormula) {
            calculusFormula.textContent = operation === "differentiate"
                ? "Find the derivative: dy/dx"
                : "Find the indefinite integral: ∫ f(x) dx";
        }

        showCalculusEmpty();
    }

    function integrateNode(node) {
        const type = node.type;

        if (type === "ConstantNode") {
            const value = Number(node.value);

            if (!Number.isFinite(value)) {
                throw new Error("Only finite numeric constants are supported.");
            }

            return value + " * x";
        }

        if (type === "SymbolNode") {
            if (node.name === "x") return "x^2 / 2";

            throw new Error("Integration currently supports x as the variable.");
        }

        if (type === "ParenthesisNode") {
            return integrateNode(node.content);
        }

        if (type === "OperatorNode") {
            const op = node.op;

            if ((op === "unary-" || op === "-") && node.args.length === 1) {
                return "-(" + integrateNode(node.args[0]) + ")";
            }

            if ((op === "+" || op === "-") && node.args.length === 2) {
                const left = integrateNode(node.args[0]);
                const right = integrateNode(node.args[1]);

                return "(" + left + ") " + op + " (" + right + ")";
            }

            if (op === "*" && node.args.length === 2) {
                const left = node.args[0];
                const right = node.args[1];

                if (left.type === "ConstantNode") {
                    return left.value + " * (" + integrateNode(right) + ")";
                }

                if (right.type === "ConstantNode") {
                    return right.value + " * (" + integrateNode(left) + ")";
                }
            }

            if (op === "/" && node.args.length === 2) {
                const numerator = node.args[0];
                const denominator = node.args[1];

                if (numerator.type === "ConstantNode" &&
                    denominator.type === "SymbolNode" &&
                    denominator.name === "x") {
                    return numerator.value + " * ln(abs(x))";
                }
            }

            if (op === "^" && node.args.length === 2 &&
                node.args[0].type === "SymbolNode" &&
                node.args[0].name === "x" &&
                node.args[1].type === "ConstantNode") {

                const power = Number(node.args[1].value);

                if (!Number.isFinite(power)) {
                    throw new Error("Unsupported power.");
                }

                if (Math.abs(power + 1) < 1e-12) {
                    return "ln(abs(x))";
                }

                return "x^(" + (power + 1) + ") / (" + (power + 1) + ")";
            }
        }

        if (type === "FunctionNode" && node.args.length === 1 &&
            node.args[0].type === "SymbolNode" &&
            node.args[0].name === "x") {

            const name = node.fn && node.fn.name ? node.fn.name : node.name;

            if (name === "sin") return "-cos(x)";
            if (name === "cos") return "sin(x)";
            if (name === "exp") return "exp(x)";

            if (name === "log" || name === "ln") {
                return "x * ln(x) - x";
            }
        }

        throw new Error(
            "This integration pattern is not supported yet. Try polynomials, sin(x), cos(x), exp(x), log(x), or 1/x."
        );
    }

    function calculateCalculus() {
        if (!calculusExpression || !calculusOutput) return;

        const expression = calculusExpression.value.trim();

        if (!expression) {
            showCalculusError("Please enter a mathematical expression first.");
            return;
        }

        if (typeof math === "undefined") {
            showCalculusError("Math.js could not load. Check your internet connection.");
            return;
        }

        try {
            const parsed = math.parse(expression);

            if (calculusOperation === "differentiate") {
                const derivative = math.derivative(parsed, "x");
                const answer = "dy/dx = " + derivative.toString();

                showCalculusResult(
                    "Differentiation Result",
                    answer,
                    [
                        "Given function: y = " + expression + ".",
                        "Apply the differentiation rules to each term of the function.",
                        "Differentiate the expression with respect to x.",
                        "Simplify the resulting expression.",
                        "Final derivative: " + derivative.toString() + "."
                    ],
                    "The derivative is calculated symbolically using Math.js."
                );

            } else {
                const integrated = integrateNode(parsed);

                showCalculusResult(
                    "Integration Result",
                    "∫ (" + expression + ") dx = " + integrated + " + C",
                    [
                        "Given function: f(x) = " + expression + ".",
                        "Identify the applicable integration rule for each part.",
                        "Integrate each supported term with respect to x.",
                        "Combine the integrated terms.",
                        "Add the constant of integration, C."
                    ],
                    "Integration support is rule-based and currently covers common introductory patterns. If a pattern is not supported, MathVision will show an error rather than guess."
                );
            }

        } catch (error) {
            showCalculusError(
                error.message || "Unable to calculate this expression. Check the mathematical syntax."
            );
        }
    }

    function resetCalculus() {
        if (calculusExpression) {
            calculusExpression.value = "";
        }

        setCalculusOperation("differentiate");
        showCalculusEmpty();
    }

    calculusTabs.forEach(tab => {
        tab.addEventListener("click", function () {
            setCalculusOperation(tab.dataset.operation);
        });
    });

    if (calculateCalculusButton) {
        calculateCalculusButton.addEventListener("click", calculateCalculus);
    }

    if (resetCalculusButton) {
        resetCalculusButton.addEventListener("click", resetCalculus);
    }

    calculusExamples.forEach(button => {
        button.addEventListener("click", function () {
            if (calculusExpression) {
                calculusExpression.value = button.dataset.expression || "";
                calculusExpression.focus();
            }
        });
    });

    if (calculusExpression) {
        calculusExpression.addEventListener("keydown", function (event) {
            if (event.key === "Enter") calculateCalculus();
        });
    }

    if (calculusOutput) {
        setCalculusOperation("differentiate");
    }

});
/* ==========================================
   MODULE 4 - NUMERICAL METHODS LAB
========================================== */

document.addEventListener("DOMContentLoaded", function () {

    const methodTabs = document.querySelectorAll(".numerical-tab");
    const functionInput = document.getElementById("numerical-function");
    const inputA = document.getElementById("numerical-a");
    const inputB = document.getElementById("numerical-b");
    const labelA = document.getElementById("numerical-a-label");
    const labelB = document.getElementById("numerical-b-label");
    const groupB = document.getElementById("numerical-b-group");
    const iterationsInput = document.getElementById("numerical-iterations");
    const calculateButton = document.getElementById("calculate-numerical");
    const resetButton = document.getElementById("reset-numerical");
    const output = document.getElementById("numerical-output");
    const methodTitle = document.getElementById("numerical-method-title");
    const methodDescription = document.getElementById("numerical-method-description");

    if (!methodTabs.length || !functionInput || !calculateButton || !output) {
        return;
    }

    let currentMethod = "bisection";

    const methodInformation = {
        bisection: {
            title: "Bisection Method",
            description: "Find a root by repeatedly dividing an interval into two halves. The function must have opposite signs at the endpoints.",
            aLabel: "Lower limit (a)",
            bLabel: "Upper limit (b)"
        },
        newton: {
            title: "Newton-Raphson Method",
            description: "Find a root using the function and its derivative. Enter an initial guess for x.",
            aLabel: "Initial guess (x₀)",
            bLabel: ""
        },
        secant: {
            title: "Secant Method",
            description: "Find a root using two initial guesses and the secant formula.",
            aLabel: "First guess (x₀)",
            bLabel: "Second guess (x₁)"
        }
    };

    function updateMethod(method) {
        if (!methodInformation[method]) return;

        currentMethod = method;
        const info = methodInformation[method];

        methodTabs.forEach(tab => {
            tab.classList.toggle("active", tab.dataset.method === method);
        });

        if (methodTitle) methodTitle.textContent = info.title;
        if (methodDescription) methodDescription.textContent = info.description;
        if (labelA) labelA.textContent = info.aLabel;

        if (method === "newton") {
            if (groupB) groupB.style.display = "none";
        } else {
            if (groupB) groupB.style.display = "";
            if (labelB) labelB.textContent = info.bLabel;
        }

        if (method === "bisection") {
            inputA.value = "1";
            inputB.value = "2";
        } else if (method === "newton") {
            inputA.value = "1.5";
        } else {
            inputA.value = "1";
            inputB.value = "2";
        }

        output.innerHTML = `
            <div class="empty-state">
                <h3>${info.title}</h3>
                <p>Enter your function and calculate its root.</p>
            </div>
        `;
    }

    methodTabs.forEach(tab => {
        tab.addEventListener("click", function () {
            updateMethod(this.dataset.method);
        });
    });

    function evaluateFunction(expression, x) {
        const value = math.evaluate(expression, { x: x });

        if (typeof value !== "number" || !Number.isFinite(value)) {
            throw new Error("The function produced an invalid value. Check your expression and input.");
        }

        return value;
    }

    function evaluateDerivative(expression, x) {
        const derivative = math.derivative(expression, "x");
        return evaluateFunction(derivative.toString(), x);
    }

    function formatNumber(value) {
        if (Math.abs(value) < 1e-12) return "0";
        return Number(value.toPrecision(10)).toString();
    }

    function escapeHTML(value) {
        return String(value).replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function showError(message) {
        output.innerHTML = `
            <div class="numerical-error">
                <strong>Unable to calculate:</strong>
                ${escapeHTML(message)}
            </div>
        `;
    }

    let headers = [];

    function showResults(title, root, rows, note) {
        const tableRows = rows.map(row => `
            <tr>
                ${row.map(value => `<td>${escapeHTML(value)}</td>`).join("")}
            </tr>
        `).join("");

        output.innerHTML = `
            <div class="numerical-result-card">
                <h3>${escapeHTML(title)} Result</h3>
                <p>Approximate root:</p>
                <div class="numerical-root">x ≈ ${formatNumber(root)}</div>
                <p>Function value: f(x) ≈ ${formatNumber(evaluateFunction(functionInput.value, root))}</p>
                <p class="numerical-note">${escapeHTML(note)}</p>
            </div>

            <div class="numerical-result-card">
                <h3>Step-by-Step Iterations</h3>
                <div class="numerical-table-wrapper">
                    <table class="numerical-table">
                        <thead>
                            <tr>
                                ${rows.length ? rows[0].map((_, index) =>
                                    `<th>${escapeHTML(headers[index])}</th>`
                                ).join("") : ""}
                            </tr>
                        </thead>
                        <tbody>${tableRows}</tbody>
                    </table>
                </div>
            </div>
        `;

        // Save successful calculation to History
        window.MathVisionHistory?.add({
            module: "Numerical Methods",
            input: `${currentMethod}: f(x)=${functionInput.value}; a=${inputA.value}; b=${inputB.value}`,
            result: `x ≈ ${formatNumber(root)}; ${note}`,
            reuse: {
                method: currentMethod,
                expression: functionInput.value,
                a: inputA.value,
                b: inputB.value,
                iterations: iterationsInput.value
            }
        });
    }

    function bisectionMethod(expression, a, b, maxIterations) {
        let fa = evaluateFunction(expression, a);
        let fb = evaluateFunction(expression, b);

        if (fa === 0) {
            headers = ["Iteration", "a", "b", "Midpoint", "f(midpoint)"];
            return {
                root: a,
                rows: [],
                note: "The lower endpoint is already a root."
            };
        }

        if (fb === 0) {
            headers = ["Iteration", "a", "b", "Midpoint", "f(midpoint)"];
            return {
                root: b,
                rows: [],
                note: "The upper endpoint is already a root."
            };
        }

        if (fa * fb > 0) {
            throw new Error("Bisection requires f(a) and f(b) to have opposite signs. Try another interval.");
        }

        headers = ["Iteration", "a", "b", "Midpoint", "f(midpoint)"];

        const rows = [];
        let midpoint = a;

        for (let i = 1; i <= maxIterations; i++) {
            midpoint = (a + b) / 2;
            const fm = evaluateFunction(expression, midpoint);

            rows.push([
                i,
                formatNumber(a),
                formatNumber(b),
                formatNumber(midpoint),
                formatNumber(fm)
            ]);

            if (Math.abs(fm) < 1e-10 || Math.abs(b - a) < 1e-10) {
                break;
            }

            if (fa * fm < 0) {
                b = midpoint;
                fb = fm;
            } else {
                a = midpoint;
                fa = fm;
            }
        }

        return {
            root: midpoint,
            rows,
            note: `The method completed ${rows.length} iteration(s).`
        };
    }

    function newtonMethod(expression, x, maxIterations) {
        headers = ["Iteration", "x", "f(x)", "f'(x)", "Next x"];

        const rows = [];
        let converged = false;

        for (let i = 1; i <= maxIterations; i++) {
            const fx = evaluateFunction(expression, x);
            const dfx = evaluateDerivative(expression, x);

            if (Math.abs(fx) < 1e-10) {
                converged = true;
                break;
            }

            if (Math.abs(dfx) < 1e-12) {
                throw new Error("The derivative is zero or too small. Try a different initial guess.");
            }

            const nextX = x - fx / dfx;

            if (!Number.isFinite(nextX)) {
                throw new Error("The method diverged. Try a different initial guess.");
            }

            rows.push([
                i,
                formatNumber(x),
                formatNumber(fx),
                formatNumber(dfx),
                formatNumber(nextX)
            ]);

            x = nextX;

            if (Math.abs(evaluateFunction(expression, x)) < 1e-10) {
                converged = true;
                break;
            }
        }

        return {
            root: x,
            rows,
            note: converged
                ? `The method converged after ${rows.length} iteration(s).`
                : "Maximum iterations reached. The result is an approximation."
        };
    }

    function secantMethod(expression, x0, x1, maxIterations) {
        headers = ["Iteration", "x₀", "x₁", "f(x₀)", "f(x₁)", "Next x"];

        const rows = [];
        let converged = false;

        for (let i = 1; i <= maxIterations; i++) {
            const f0 = evaluateFunction(expression, x0);
            const f1 = evaluateFunction(expression, x1);
            const denominator = f1 - f0;

            if (Math.abs(denominator) < 1e-12) {
                throw new Error("The denominator is zero or too small. Try different initial guesses.");
            }

            const nextX = x1 - f1 * (x1 - x0) / denominator;

            if (!Number.isFinite(nextX)) {
                throw new Error("The method diverged. Try different initial guesses.");
            }

            rows.push([
                i,
                formatNumber(x0),
                formatNumber(x1),
                formatNumber(f0),
                formatNumber(f1),
                formatNumber(nextX)
            ]);

            x0 = x1;
            x1 = nextX;

            if (Math.abs(evaluateFunction(expression, x1)) < 1e-10) {
                converged = true;
                break;
            }
        }

        return {
            root: x1,
            rows,
            note: converged
                ? `The method converged after ${rows.length} iteration(s).`
                : "Maximum iterations reached. The result is an approximation."
        };
    }

    calculateButton.addEventListener("click", function () {
        try {
            if (typeof math === "undefined") {
                throw new Error("Math.js could not be loaded. Check your internet connection.");
            }

            const expression = functionInput.value.trim();

            if (!expression) {
                throw new Error("Please enter a function.");
            }

            math.parse(expression);

            const maxIterations = Number(iterationsInput.value);
            const a = Number(inputA.value);
            const b = Number(inputB.value);

            if (!Number.isInteger(maxIterations) ||
                maxIterations < 1 || maxIterations > 200) {
                throw new Error("Maximum iterations must be between 1 and 200.");
            }

            let result;

            if (currentMethod === "bisection") {
                if (!Number.isFinite(a) || !Number.isFinite(b) || a >= b) {
                    throw new Error("Enter valid limits where a is less than b.");
                }

                result = bisectionMethod(expression, a, b, maxIterations);

            } else if (currentMethod === "newton") {
                if (!Number.isFinite(a)) {
                    throw new Error("Enter a valid initial guess.");
                }

                result = newtonMethod(expression, a, maxIterations);

            } else {
                if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) {
                    throw new Error("Enter two different valid initial guesses.");
                }

                result = secantMethod(expression, a, b, maxIterations);
            }

            showResults(
                methodInformation[currentMethod].title,
                result.root,
                result.rows,
                result.note
            );

        } catch (error) {
            showError(error.message || "An unexpected error occurred.");
        }
    });

    if (resetButton) {
        resetButton.addEventListener("click", function () {
            functionInput.value = "x^3 - x - 2";
            iterationsInput.value = "50";

            updateMethod("bisection");

            inputA.value = "1";
            inputB.value = "2";
        });
    }

    updateMethod("bisection");

});
/* ==========================================
   MODULE 5 - MATRIX CALCULATOR
========================================== */

document.addEventListener("DOMContentLoaded", function () {

    const operationSelect = document.getElementById("matrix-operation");
    const rowsSelect = document.getElementById("matrix-rows");
    const colsSelect = document.getElementById("matrix-cols");

    const gridA = document.getElementById("matrix-a-grid");
    const gridB = document.getElementById("matrix-b-grid");

    const boxB = document.getElementById("matrix-b-box");

    const calculateBtn = document.getElementById("calculate-matrix");
    const randomBtn = document.getElementById("random-matrix");
    const resetBtn = document.getElementById("reset-matrix");

    const output = document.getElementById("matrix-output");

    if (
        !operationSelect ||
        !rowsSelect ||
        !colsSelect ||
        !gridA ||
        !gridB ||
        !calculateBtn ||
        !output
    ) {
        return;
    }

    function createMatrixGrid(container, rows, cols, prefix) {
        container.innerHTML = "";
        container.style.gridTemplateColumns =
            `repeat(${cols}, minmax(0, 1fr))`;

        for (let i = 0; i < rows; i++) {
            for (let j = 0; j < cols; j++) {
                const input = document.createElement("input");

                input.type = "number";
                input.className = "matrix-cell";
                input.id = `${prefix}-${i}-${j}`;
                input.value = i === j ? "1" : "0";
                input.step = "any";
                input.setAttribute(
                    "aria-label",
                    `${prefix} row ${i + 1} column ${j + 1}`
                );

                container.appendChild(input);
            }
        }
    }

    function updateMatrixInterface() {
        const rows = Number(rowsSelect.value);
        const cols = Number(colsSelect.value);
        const operation = operationSelect.value;

        createMatrixGrid(gridA, rows, cols, "matrix-a");

        const needsB = ["add", "subtract", "multiply"].includes(operation);

        boxB.style.display = needsB ? "" : "none";

        if (needsB) {
            createMatrixGrid(gridB, rows, cols, "matrix-b");
        } else {
            gridB.innerHTML = "";
        }

        output.innerHTML = `
            <div class="empty-state">
                <h3>Ready to Calculate</h3>
                <p>Enter your matrix values and click Calculate.</p>
            </div>
        `;
    }

    function readMatrix(prefix, rows, cols) {
        const matrix = [];

        for (let i = 0; i < rows; i++) {
            const row = [];

            for (let j = 0; j < cols; j++) {
                const input = document.getElementById(`${prefix}-${i}-${j}`);
                const value = Number(input.value);

                if (input.value.trim() === "" || !Number.isFinite(value)) {
                    throw new Error("Please enter a valid number in every matrix cell.");
                }

                row.push(value);
            }

            matrix.push(row);
        }

        return matrix;
    }

    function addMatrices(A, B) {
        return A.map((row, i) =>
            row.map((value, j) => value + B[i][j])
        );
    }

    function subtractMatrices(A, B) {
        return A.map((row, i) =>
            row.map((value, j) => value - B[i][j])
        );
    }

    function multiplyMatrices(A, B) {
        const rowsA = A.length;
        const colsA = A[0].length;
        const colsB = B[0].length;

        const result = Array.from(
            { length: rowsA },
            () => Array(colsB).fill(0)
        );

        for (let i = 0; i < rowsA; i++) {
            for (let j = 0; j < colsB; j++) {
                for (let k = 0; k < colsA; k++) {
                    result[i][j] += A[i][k] * B[k][j];
                }
            }
        }

        return result;
    }

    function determinant(matrix) {
        const n = matrix.length;
        const A = matrix.map(row => [...row]);

        let det = 1;

        for (let i = 0; i < n; i++) {
            let pivot = i;

            for (let j = i + 1; j < n; j++) {
                if (Math.abs(A[j][i]) > Math.abs(A[pivot][i])) {
                    pivot = j;
                }
            }

            if (Math.abs(A[pivot][i]) < 1e-12) {
                return 0;
            }

            if (pivot !== i) {
                [A[i], A[pivot]] = [A[pivot], A[i]];
                det *= -1;
            }

            const pivotValue = A[i][i];
            det *= pivotValue;

            for (let j = i + 1; j < n; j++) {
                const factor = A[j][i] / pivotValue;

                for (let k = i + 1; k < n; k++) {
                    A[j][k] -= factor * A[i][k];
                }
            }
        }

        return det;
    }

    function transposeMatrix(matrix) {
        return matrix[0].map((_, col) =>
            matrix.map(row => row[col])
        );
    }

    function inverseMatrix(matrix) {
        const n = matrix.length;

        const A = matrix.map((row, i) => [
            ...row,
            ...Array.from(
                { length: n },
                (_, j) => i === j ? 1 : 0
            )
        ]);

        for (let i = 0; i < n; i++) {
            let pivot = i;

            for (let j = i + 1; j < n; j++) {
                if (Math.abs(A[j][i]) > Math.abs(A[pivot][i])) {
                    pivot = j;
                }
            }

            if (Math.abs(A[pivot][i]) < 1e-12) {
                throw new Error("This matrix has no inverse because its determinant is zero.");
            }

            [A[i], A[pivot]] = [A[pivot], A[i]];

            const divisor = A[i][i];

            for (let j = 0; j < 2 * n; j++) {
                A[i][j] /= divisor;
            }

            for (let k = 0; k < n; k++) {
                if (k === i) continue;

                const factor = A[k][i];

                for (let j = 0; j < 2 * n; j++) {
                    A[k][j] -= factor * A[i][j];
                }
            }
        }

        return A.map(row => row.slice(n));
    }

    function formatValue(value) {
        if (Math.abs(value) < 1e-10) {
            return "0";
        }

        return Number(value.toPrecision(8)).toString();
    }

    function displayMatrix(matrix) {
        const rows = matrix.map(row => `
            <div class="matrix-result-row">
                ${row.map(value => `
                    <div class="matrix-result-cell">
                        ${formatValue(value)}
                    </div>
                `).join("")}
            </div>
        `).join("");

        return `
            <div class="matrix-result-grid">
                ${rows}
            </div>
        `;
    }

    function displayResult(title, content, note) {
        output.innerHTML = `
            <div class="matrix-result-card">
                <h3>${title}</h3>
                ${content}
                <p class="matrix-note">${note}</p>
            </div>
        `;
    }

    function showError(message) {
        const error = document.createElement("div");
        error.className = "matrix-error";

        const strong = document.createElement("strong");
        strong.textContent = "Unable to calculate: ";

        error.appendChild(strong);
        error.appendChild(document.createTextNode(message));

        output.replaceChildren(error);
    }

    calculateBtn.addEventListener("click", function () {
        try {
            const operation = operationSelect.value;

            const rows = Number(rowsSelect.value);
            const cols = Number(colsSelect.value);

            const A = readMatrix("matrix-a", rows, cols);

            const needsB = ["add", "subtract", "multiply"].includes(operation);

            let B = null;

            if (needsB) {
                B = readMatrix("matrix-b", rows, cols);
            }

            let result;
            let title;
            let note;

            if (operation === "add") {
                result = addMatrices(A, B);
                title = "Matrix Addition (A + B)";
                note = "Each element of matrix A is added to the corresponding element of matrix B.";

            } else if (operation === "subtract") {
                result = subtractMatrices(A, B);
                title = "Matrix Subtraction (A - B)";
                note = "Each element of matrix B is subtracted from the corresponding element of matrix A.";

            } else if (operation === "multiply") {
                result = multiplyMatrices(A, B);
                title = "Matrix Multiplication (A × B)";
                note = "Rows of matrix A are multiplied by columns of matrix B.";

            } else if (operation === "determinant") {
                if (rows !== cols) {
                    throw new Error("Determinant is defined only for square matrices.");
                }

                result = determinant(A);
                title = "Determinant of Matrix A";
                note = "The determinant is calculated using Gaussian elimination.";

                displayResult(
                    title,
                    `<div class="matrix-result-value">|A| = ${formatValue(result)}</div>`,
                    note
                );

                // Save determinant calculation to History
                window.MathVisionHistory?.add({
                    module: "Matrix Calculator",
                    input: `determinant; A=${JSON.stringify(A)}`,
                    result: `|A| = ${formatValue(result)}`,
                    reuse: {
                        operation: operation,
                        A: A,
                        rows: rows,
                        cols: cols
                    }
                });

                return;

            } else if (operation === "transpose") {
                result = transposeMatrix(A);
                title = "Transpose of Matrix A";
                note = "Rows of the original matrix become columns in the transpose.";

            } else if (operation === "inverse") {
                if (rows !== cols) {
                    throw new Error("Inverse is defined only for square matrices.");
                }

                result = inverseMatrix(A);
                title = "Inverse of Matrix A";
                note = "The inverse is calculated using the Gauss-Jordan elimination method.";

            } else {
                throw new Error("Please select a valid matrix operation.");
            }

            displayResult(title, displayMatrix(result), note);

            // Save matrix calculation to History
            window.MathVisionHistory?.add({
                module: "Matrix Calculator",
                input: `${operation}; A=${JSON.stringify(A)}${B ? "; B=" + JSON.stringify(B) : ""}`,
                result: JSON.stringify(result),
                reuse: {
                    operation: operation,
                    A: A,
                    B: B,
                    rows: rows,
                    cols: cols
                }
            });

        } catch (error) {
            showError(error.message || "An unexpected error occurred.");
        }
    });

    if (randomBtn) {
        randomBtn.addEventListener("click", function () {
            const rows = Number(rowsSelect.value);
            const cols = Number(colsSelect.value);

            const operation = operationSelect.value;

            const prefixes = ["matrix-a"];

            if (["add", "subtract", "multiply"].includes(operation)) {
                prefixes.push("matrix-b");
            }

            prefixes.forEach(prefix => {
                for (let i = 0; i < rows; i++) {
                    for (let j = 0; j < cols; j++) {
                        const input = document.getElementById(`${prefix}-${i}-${j}`);

                        if (input) {
                            input.value = Math.floor(Math.random() * 9) + 1;
                        }
                    }
                }
            });

            output.innerHTML = `
                <div class="empty-state">
                    <h3>Random Values Generated</h3>
                    <p>Click Calculate to see the result.</p>
                </div>
            `;
        });
    }

    if (resetBtn) {
        resetBtn.addEventListener("click", function () {
            operationSelect.value = "add";
            rowsSelect.value = "3";
            colsSelect.value = "3";

            updateMatrixInterface();
        });
    }

    operationSelect.addEventListener("change", updateMatrixInterface);
    rowsSelect.addEventListener("change", updateMatrixInterface);
    colsSelect.addEventListener("change", updateMatrixInterface);

    updateMatrixInterface();

});
/* ==================================
   MODULE 06 - FUNCTION ANALYSIS
================================== */

document.addEventListener("DOMContentLoaded", function () {

    const functionInput = document.getElementById("analysis-function");
    const xMinInput = document.getElementById("analysis-x-min");
    const xMaxInput = document.getElementById("analysis-x-max");
    const analyzeBtn = document.getElementById("analyze-function");
    const resetBtn = document.getElementById("reset-analysis");
    const output = document.getElementById("analysis-output");

    if (!functionInput || !analyzeBtn || !output) return;

    function escapeHTML(value) {
        return String(value).replace(/[&<>"']/g, function (char) {
            return {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            }[char];
        });
    }

    function evaluateFunction(compiled, x) {
        try {
            const value = compiled.evaluate({ x: x });

            return typeof value === "number" && Number.isFinite(value)
                ? value
                : NaN;

        } catch (error) {
            return NaN;
        }
    }

    function formatNumber(value) {
        if (!Number.isFinite(value)) return "Undefined";
        if (Math.abs(value) < 0.0000001) return "0";

        return Number(value.toFixed(6)).toString();
    }

    function findRoots(compiled, min, max, steps = 600) {
        const roots = [];
        const step = (max - min) / steps;

        let previousX = min;
        let previousY = evaluateFunction(compiled, previousX);

        for (let i = 1; i <= steps; i++) {
            const currentX = min + i * step;
            const currentY = evaluateFunction(compiled, currentX);

            if (Number.isFinite(previousY) &&
                Number.isFinite(currentY)) {

                if (Math.abs(previousY) < 1e-8) {
                    roots.push(previousX);

                } else if (previousY * currentY < 0) {
                    let left = previousX;
                    let right = currentX;
                    let fLeft = previousY;

                    for (let j = 0; j < 60; j++) {
                        const mid = (left + right) / 2;
                        const fMid = evaluateFunction(compiled, mid);

                        if (!Number.isFinite(fMid)) break;

                        if (Math.abs(fMid) < 1e-10) {
                            left = mid;
                            right = mid;
                            break;
                        }

                        if (fLeft * fMid <= 0) {
                            right = mid;
                        } else {
                            left = mid;
                            fLeft = fMid;
                        }
                    }

                    roots.push((left + right) / 2);
                }
            }

            previousX = currentX;
            previousY = currentY;
        }

        if (Number.isFinite(previousY) &&
            Math.abs(previousY) < 1e-8) {
            roots.push(previousX);
        }

        return roots.filter((root, index) =>
            roots.findIndex(other => Math.abs(other - root) < 0.0001) === index
        );
    }

    function analyzeFunction() {
        const expression = functionInput.value.trim();
        const min = Number(xMinInput.value);
        const max = Number(xMaxInput.value);

        if (!expression) {
            output.innerHTML = `
                <div class="analysis-error">
                    Please enter a mathematical function.
                </div>
            `;
            return;
        }

        if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max) {
            output.innerHTML = `
                <div class="analysis-error">
                    Please enter a valid X range. Maximum X must be greater than Minimum X.
                </div>
            `;
            return;
        }

        if (max - min > 200) {
            output.innerHTML = `
                <div class="analysis-error">
                    Please keep the X range within 200 units for accurate analysis.
                </div>
            `;
            return;
        }

        try {
            if (typeof math === "undefined") {
                throw new Error("Math.js could not load. Check your internet connection.");
            }

            const node = math.parse(expression);
            const compiled = node.compile();

            // Validate the expression.
            evaluateFunction(compiled, (min + max) / 2);

            const derivative = math.derivative(node, "x").compile();

            // Find intercepts and critical points.
            const roots = findRoots(compiled, min, max);
            const criticalPoints = findRoots(derivative, min, max);

            const yInterceptValue = evaluateFunction(compiled, 0);

            const yIntercept = 0 >= min && 0 <= max
                ? formatNumber(yInterceptValue)
                : "Outside selected range";

            // Calculate approximate range and valid domain.
            const graphX = [];
            const graphY = [];
            const validValues = [];

            const steps = 600;

            for (let i = 0; i <= steps; i++) {
                const x = min + (max - min) * i / steps;
                const y = evaluateFunction(compiled, x);

                if (Number.isFinite(y)) {
                    graphX.push(x);
                    graphY.push(y);
                    validValues.push(y);
                } else {
                    graphX.push(x);
                    graphY.push(null);
                }
            }

            if (validValues.length < 2) {
                throw new Error("The function could not be evaluated in the selected range.");
            }

            const minimumY = Math.min(...validValues);
            const maximumY = Math.max(...validValues);

            const domainDescription = validValues.length === steps + 1
                ? `[${formatNumber(min)}, ${formatNumber(max)}]`
                : `Partially defined within [${formatNumber(min)}, ${formatNumber(max)}]`;

            // Classify critical points.
            const extrema = criticalPoints.map(x => {
                const h = Math.max(0.00001, (max - min) / 100000);

                const left = evaluateFunction(compiled, x - h);
                const right = evaluateFunction(compiled, x + h);
                const y = evaluateFunction(compiled, x);

                let type = "Stationary point";

                if (Number.isFinite(left) && Number.isFinite(right)) {
                    if (left < y && right < y) {
                        type = "Local Maximum";
                    } else if (left > y && right > y) {
                        type = "Local Minimum";
                    }
                }

                return { x, y, type };
            });

            // Determine increasing/decreasing intervals.
            const boundaries = [min, ...criticalPoints, max]
                .sort((a, b) => a - b);

            const intervals = [];

            for (let i = 0; i < boundaries.length - 1; i++) {
                const a = boundaries[i];
                const b = boundaries[i + 1];
                const middle = (a + b) / 2;
                const slope = evaluateFunction(derivative, middle);

                if (Number.isFinite(slope)) {
                    intervals.push({
                        start: a,
                        end: b,
                        type: slope > 0 ? "Increasing" :
                              slope < 0 ? "Decreasing" : "Constant"
                    });
                }
            }

            // Create function value table.
            let tableRows = "";

            for (let i = 0; i <= 10; i++) {
                const x = min + (max - min) * i / 10;
                const y = evaluateFunction(compiled, x);

                tableRows += `
                    <tr>
                        <td>${formatNumber(x)}</td>
                        <td>${formatNumber(y)}</td>
                    </tr>
                `;
            }

            const rootsText = roots.length
                ? roots.map(x => `(${formatNumber(x)}, 0)`).join(", ")
                : "No real X-intercepts detected";

            const extremaText = extrema.length
                ? extrema.map(point =>
                    `${point.type}: (${formatNumber(point.x)}, ${formatNumber(point.y)})`
                  ).join("<br>")
                : "No critical points detected";

            const intervalText = intervals.length
                ? intervals.map(interval =>
                    `${interval.type}: (${formatNumber(interval.start)}, ${formatNumber(interval.end)})`
                  ).join("<br>")
                : "Could not determine intervals";

            output.innerHTML = `
                <div class="analysis-result-card">
                    <h3>Function Overview</h3>

                    <div class="analysis-result-grid">
                        <div class="analysis-result-item">
                            <strong>Function</strong>
                            <span>f(x) = ${escapeHTML(expression)}</span>
                        </div>

                        <div class="analysis-result-item">
                            <strong>Derivative</strong>
                            <span>${escapeHTML(derivative.toString())}</span>
                        </div>

                        <div class="analysis-result-item">
                            <strong>Approximate Domain</strong>
                            <span>${domainDescription}</span>
                        </div>

                        <div class="analysis-result-item">
                            <strong>Approximate Range</strong>
                            <span>[${formatNumber(minimumY)}, ${formatNumber(maximumY)}]</span>
                        </div>
                    </div>

                    <p class="analysis-note">
                        Domain and range are estimated within the selected X interval,
                        not necessarily the complete mathematical domain and range.
                    </p>
                </div>

                <div class="analysis-result-card">
                    <h3>Intercepts</h3>
                    <p><strong>X-intercepts:</strong> ${rootsText}</p>
                    <p><strong>Y-intercept:</strong> ${yIntercept}</p>
                </div>

                <div class="analysis-result-card">
                    <h3>Critical Points and Extrema</h3>
                    <p>${extremaText}</p>
                </div>

                <div class="analysis-result-card">
                    <h3>Increasing and Decreasing Intervals</h3>
                    <p>${intervalText}</p>
                </div>

                <div class="analysis-result-card">
                    <h3>Function Graph</h3>
                    <div id="analysis-graph" class="analysis-graph"></div>
                </div>

                <div class="analysis-result-card">
                    <h3>Function Value Table</h3>

                    <div class="analysis-table-wrapper">
                        <table class="analysis-table">
                            <thead>
                                <tr>
                                    <th>X</th>
                                    <th>f(x)</th>
                                </tr>
                            </thead>

                            <tbody>${tableRows}</tbody>
                        </table>
                    </div>
                </div>

                <p class="analysis-note">
                    Numerical estimates are based on sampling and may miss
                    repeated roots, tangential intercepts or closely spaced
                    critical points. Local extrema classification is approximate.
                </p>
            `;

            // Draw graph using Plotly.
            if (typeof Plotly !== "undefined") {
                const graphElement = document.getElementById("analysis-graph");

                Plotly.newPlot(graphElement, [{
                    x: graphX,
                    y: graphY,
                    type: "scatter",
                    mode: "lines",
                    name: "f(x)",
                    line: {
                        color: "#2563eb",
                        width: 3
                    }
                }], {
                    title: "Function Graph",
                    xaxis: {
                        title: "X",
                        zeroline: true,
                        gridcolor: "#e5eaf3"
                    },
                    yaxis: {
                        title: "f(x)",
                        zeroline: true,
                        gridcolor: "#e5eaf3"
                    },
                    paper_bgcolor: "#ffffff",
                    plot_bgcolor: "#ffffff",
                    margin: { t: 50, r: 25, b: 55, l: 55 },
                    autosize: true
                }, {
                    responsive: true
                });

            } else {
                document.getElementById("analysis-graph").innerHTML =
                    '<p class="analysis-error">Graph library unavailable. Check your internet connection.</p>';
            }

            // Save successful analysis to History.
            window.MathVisionHistory?.add({
                module: "Function Analysis",
                input: `f(x)=${expression}; range=[${min}, ${max}]`,
                result:
                    `X-intercepts: ${rootsText}; ` +
                    `Y-intercept: ${yIntercept}; ` +
                    `Approximate range: [${formatNumber(minimumY)}, ${formatNumber(maximumY)}]`,
                reuse: {
                    expression: expression,
                    min: min,
                    max: max
                }
            });

        } catch (error) {
            output.innerHTML = `
                <div class="analysis-error">
                    <strong>Unable to analyze this function.</strong>
                    <p>${escapeHTML(error.message)}</p>
                    <p>Check your expression. Example: x^2 - 4</p>
                </div>
            `;
        }
    }

    analyzeBtn.addEventListener("click", analyzeFunction);

    document.querySelectorAll(".analysis-example").forEach(button => {
        button.addEventListener("click", function () {
            functionInput.value = this.dataset.expression;
            analyzeFunction();
        });
    });

    if (resetBtn) {
        resetBtn.addEventListener("click", function () {
            functionInput.value = "";
            xMinInput.value = "-5";
            xMaxInput.value = "5";

            output.innerHTML = `
                <div class="empty-state">
                    <h3>Ready to Analyze</h3>
                    <p>Enter a function to explore its mathematical properties.</p>
                </div>
            `;
        });
    }

});


/* ==========================================
   MATHVISION - GLOBAL CALCULATION HISTORY
========================================== */

document.addEventListener("DOMContentLoaded", function () {

    const STORAGE_KEY = "mathvision_calculation_history_v1";

    const filter = document.getElementById("history-filter");
    const list = document.getElementById("history-list");
    const count = document.getElementById("history-count");
    const clearButton = document.getElementById("clear-history");

    if (!filter || !list || !count || !clearButton) return;

    // Get saved history.
    function getHistory() {
        try {
            const saved = JSON.parse(
                localStorage.getItem(STORAGE_KEY) || "[]"
            );

            return Array.isArray(saved) ? saved : [];

        } catch (error) {
            return [];
        }
    }

    // Save history.
    function saveHistory(items) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
            return true;

        } catch (error) {
            alert("Unable to save history. Your browser storage may be full.");
            return false;
        }
    }

    // Create a safe text element.
    function createTextElement(tag, className, value) {
        const element = document.createElement(tag);

        element.className = className;
        element.textContent = value;

        return element;
    }

    // Display history.
    function renderHistory() {
        const allItems = getHistory();
        const selectedModule = filter.value;

        const items = selectedModule === "all"
            ? allItems
            : allItems.filter(item => item.module === selectedModule);

        count.textContent =
            `Showing ${items.length} of ${allItems.length} saved calculations`;

        list.replaceChildren();

        if (items.length === 0) {
            const empty = document.createElement("div");
            empty.className = "empty-state";

            empty.appendChild(
                createTextElement("h3", "", "No Calculation History")
            );

            empty.appendChild(
                createTextElement(
                    "p",
                    "",
                    "Your successful calculations will appear here."
                )
            );

            list.appendChild(empty);
            return;
        }

        items.forEach(item => {
            const card = document.createElement("div");
            card.className = "history-entry";

            const header = document.createElement("div");
            header.className = "history-entry-header";

            header.appendChild(
                createTextElement("h3", "", item.module || "Calculation")
            );

            const dateValue = item.date
                ? new Date(item.date).toLocaleString()
                : "Date unavailable";

            const date = createTextElement(
                "span",
                "history-date",
                dateValue
            );

            header.appendChild(date);
            card.appendChild(header);

            card.appendChild(
                createTextElement(
                    "p",
                    "history-detail",
                    "Input: " + (item.input || "")
                )
            );

            card.appendChild(
                createTextElement(
                    "p",
                    "history-detail",
                    "Result: " + (item.result || "")
                )
            );

            const actions = document.createElement("div");
            actions.className = "history-actions";

            const reuseButton = createTextElement(
                "button",
                "history-reuse",
                "Reuse Calculation"
            );

            reuseButton.type = "button";

            reuseButton.addEventListener("click", function () {
                reuseCalculation(item);
            });

            const deleteButton = createTextElement(
                "button",
                "history-delete",
                "Delete"
            );

            deleteButton.type = "button";

            deleteButton.addEventListener("click", function () {
                const updated = getHistory().filter(
                    entry => entry.id !== item.id
                );

                saveHistory(updated);
                renderHistory();
            });

            actions.appendChild(reuseButton);
            actions.appendChild(deleteButton);

            card.appendChild(actions);
            list.appendChild(card);
        });
    }

    // Reuse a previous calculation.
    function reuseCalculation(item) {
        const data = item.reuse || {};

        switch (item.module) {

            case "Graph Plotter": {
                const equationList = document.getElementById("equation-list");

                if (!equationList) break;

                equationList.replaceChildren();

                const equations = data.equations || [];

                equations.forEach((equation, index) => {
                    if (index >= 6) return;

                    const row = document.createElement("div");
                    row.className = "equation-row";

                    const input = document.createElement("input");
                    input.type = "text";
                    input.className = "equation-input";
                    input.value = equation;
                    input.placeholder = "Enter equation";

                    row.appendChild(input);

                    if (index > 0) {
                        const remove = document.createElement("button");

                        remove.type = "button";
                        remove.textContent = "×";
                        remove.className = "remove-equation";

                        remove.addEventListener("click", function () {
                            row.remove();
                        });

                        row.appendChild(remove);
                    }

                    equationList.appendChild(row);
                });

                document.getElementById("x-min").value = data.min ?? -10;
                document.getElementById("x-max").value = data.max ?? 10;

                break;
            }

            case "Equation Solver": {
                document.querySelector(
                    `.solver-tab[data-type="${data.type}"]`
                )?.click();

                if (data.type === "linear") {
                    document.getElementById("linear-a").value = data.a ?? "";
                    document.getElementById("linear-b").value = data.b ?? "";
                }

                if (data.type === "quadratic") {
                    document.getElementById("quad-a").value = data.a ?? "";
                    document.getElementById("quad-b").value = data.b ?? "";
                    document.getElementById("quad-c").value = data.c ?? "";
                }

                if (data.type === "polynomial") {
                    document.getElementById("polynomial-equation").value =
                        data.expression ?? "";
                }

                break;
            }

            case "Calculus Lab": {
                document.querySelector(
                    `.calculus-tab[data-operation="${data.operation}"]`
                )?.click();

                document.getElementById("calculus-expression").value =
                    data.expression ?? "";

                break;
            }

            case "Numerical Methods": {
                document.querySelector(
                    `.numerical-tab[data-method="${data.method}"]`
                )?.click();

                document.getElementById("numerical-function").value =
                    data.expression ?? "";

                document.getElementById("numerical-a").value = data.a ?? "";
                document.getElementById("numerical-b").value = data.b ?? "";

                document.getElementById("numerical-iterations").value =
                    data.iterations ?? 50;

                break;
            }

            case "Matrix Calculator": {
                const operation = document.getElementById("matrix-operation");
                const rows = document.getElementById("matrix-rows");
                const cols = document.getElementById("matrix-cols");

                operation.value = data.operation || "add";
                rows.value = data.rows || 2;
                cols.value = data.cols || 2;

                // Rebuild matrix input fields.
                cols.dispatchEvent(new Event("change"));

                if (data.A) {
                    data.A.forEach((row, i) => {
                        row.forEach((value, j) => {
                            const cell = document.getElementById(
                                `matrix-a-${i}-${j}`
                            );

                            if (cell) cell.value = value;
                        });
                    });
                }

                if (data.B) {
                    data.B.forEach((row, i) => {
                        row.forEach((value, j) => {
                            const cell = document.getElementById(
                                `matrix-b-${i}-${j}`
                            );

                            if (cell) cell.value = value;
                        });
                    });
                }

                break;
            }

            case "Function Analysis": {
                document.getElementById("analysis-function").value =
                    data.expression ?? "";

                document.getElementById("analysis-x-min").value =
                    data.min ?? -10;

                document.getElementById("analysis-x-max").value =
                    data.max ?? 10;

                break;
            }
        }

        // Find the correct module section to scroll to.
        const sectionIds = {
            "Graph Plotter": "graph-tool",
            "Equation Solver": "equation-tool",
            "Calculus Lab": "calculus-tool",
            "Numerical Methods": "numerical-tool",
            "Matrix Calculator": "matrix-tool",
            "Function Analysis": "analysis-tool"
        };

        let section = document.getElementById(sectionIds[item.module]);

        // Fallback: find the section containing the module's main output.
        if (!section) {
            const outputIds = {
                "Graph Plotter": "math-graph",
                "Equation Solver": "solution-output",
                "Calculus Lab": "calculus-output",
                "Numerical Methods": "numerical-output",
                "Matrix Calculator": "matrix-output",
                "Function Analysis": "analysis-output"
            };

            const moduleOutput = document.getElementById(outputIds[item.module]);

            section = moduleOutput
                ? moduleOutput.closest("section")
                : null;
        }

        if (section) {
            section.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }
    }

    // Public function used by all six modules.
    window.MathVisionHistory = {
        add: function (entry) {
            const items = getHistory();

            const newEntry = {
                id: Date.now().toString(36) + "-" +
                    Math.random().toString(36).slice(2),

                date: new Date().toISOString(),

                module: entry.module || "Unknown Module",
                input: entry.input || "",
                result: entry.result || "",
                reuse: entry.reuse || {}
            };

            items.unshift(newEntry);

            // Keep the most recent 300 calculations.
            if (saveHistory(items.slice(0, 300))) {
                renderHistory();
            }
        }
    };

    // Filter history.
    filter.addEventListener("change", renderHistory);

    // Clear all history.
    clearButton.addEventListener("click", function () {
        if (getHistory().length === 0) return;

        const confirmed = confirm(
            "Are you sure you want to delete all calculation history?"
        );

        if (!confirmed) return;

        saveHistory([]);
        renderHistory();
    });

    // Initial display.
    renderHistory();

});