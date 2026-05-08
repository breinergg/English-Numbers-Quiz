(function () {
    'use strict';

    const state = {
        currentIndex: 0,
        score: 0,
        totalPoints: 0,
        totalQuestions: QUIZ_DATA.length,
        currentQuestion: null,
        userAnswer: null,
        isAnswered: false,

        match: { selected: null, matchedNumbers: new Set(), matchedWords: new Set() },
        scramble: { placed: [] },
    };

    const $ = (selector) => document.querySelector(selector);

    const dom = {
        welcomeScreen: $('#welcome-screen'),
        quizScreen: $('#quiz-screen'),
        resultsScreen: $('#results-screen'),
        startBtn: $('#start-btn'),
        checkBtn: $('#check-btn'),
        nextBtn: $('#next-btn'),
        restartBtn: $('#restart-btn'),
        homeBtn: $('#home-btn'),
        levelBadge: $('#level-badge'),
        scoreValue: $('#score-value'),
        scoreTotal: $('#score-total'),
        progressFill: $('#progress-fill'),
        progressText: $('#progress-text'),
        instruction: $('#question-instruction'),
        questionContainer: $('#question-container'),
        feedback: $('#feedback'),
        resultsEmoji: $('#results-emoji'),
        resultsTitle: $('#results-title'),
        resultsMessage: $('#results-message'),
        finalScore: $('#final-score'),
        totalScore: $('#total-score'),
        percentage: $('#percentage'),
        resultsFill: $('#results-fill'),
        welcomeQuestionCount: $('#welcome-question-count'),
        currentYear: $('#current-year'),
    };

    function normalizeText(value) {
        return String(value || '')
            .toLowerCase()
            .trim()
            .replace(/[\u2010-\u2015\-]/g, ' ')
            .replace(/[.,;:!?"']/g, ' ')
            .replace(/\s+/g, ' ');
    }

    function compareText(userAnswer, correctAnswer) {
        return normalizeText(userAnswer) === normalizeText(correctAnswer);
    }

    function normalizeNumber(value) {
        return String(value || '').replace(/[,\s]/g, '').trim();
    }

    function compareNumber(userAnswer, correctAnswer) {
        return normalizeNumber(userAnswer) === normalizeNumber(correctAnswer);
    }

    function formatWithCommas(digits) {
        const clean = String(digits).replace(/\D/g, '');
        if (!clean) return '';
        return clean.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }

    function shuffle(array) {
        const arr = array.slice();
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    function speak(text, onEnd) {
        if (!('speechSynthesis' in window)) {
            alert('Tu navegador no soporta síntesis de voz. Usa una versión actualizada.');
            if (onEnd) onEnd();
            return;
        }
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'en-US';
        utterance.rate = 0.85;
        utterance.pitch = 1;
        if (onEnd) {
            utterance.onend = onEnd;
            utterance.onerror = onEnd;
        }
        window.speechSynthesis.speak(utterance);
    }

    function computeTotalPoints() {
        return QUIZ_DATA.reduce((acc, q) => {
            if (q.type === 'match-pairs') return acc + q.pairs.length;
            return acc + 1;
        }, 0);
    }

    function renderMultipleChoice(q) {
        const container = document.createElement('div');

        const numberEl = document.createElement('div');
        numberEl.className = 'number-display';
        numberEl.textContent = q.number.toLocaleString('en-US');
        container.appendChild(numberEl);

        const optionsGrid = document.createElement('div');
        optionsGrid.className = 'options-grid';

        q.options.forEach((option) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'option-btn';
            btn.textContent = option;
            btn.dataset.value = option;
            btn.addEventListener('click', () => {
                if (state.isAnswered) return;
                optionsGrid
                    .querySelectorAll('.option-btn')
                    .forEach((b) => b.classList.remove('selected'));
                btn.classList.add('selected');
                state.userAnswer = option;
                dom.checkBtn.disabled = false;
            });
            optionsGrid.appendChild(btn);
        });

        container.appendChild(optionsGrid);
        return container;
    }

    function renderFillSequence(q) {
        const container = document.createElement('div');
        const sequence = document.createElement('div');
        sequence.className = 'sequence';

        q.sequence.forEach((word, i) => {
            if (word === '___') {
                const input = document.createElement('input');
                input.type = 'text';
                input.className = 'sequence__input';
                input.placeholder = '?';
                input.id = 'fill-input';
                input.autocomplete = 'off';
                input.spellcheck = false;
                input.addEventListener('input', (e) => {
                    state.userAnswer = e.target.value;
                    dom.checkBtn.disabled = e.target.value.trim().length === 0;
                });
                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' && !state.isAnswered && state.userAnswer) {
                        e.preventDefault();
                        e.stopPropagation();
                        handleCheck();
                    }
                });
                sequence.appendChild(input);
            } else {
                const span = document.createElement('span');
                span.className = 'sequence__word';
                span.textContent = (i < q.sequence.length - 1) ? word + ',' : word;
                sequence.appendChild(span);
            }
        });

        container.appendChild(sequence);

        const hint = document.createElement('p');
        hint.className = 'audio-hint';
        hint.textContent = 'Pista: la secuencia avanza de 10 en 10.';
        container.appendChild(hint);

        return container;
    }

    function renderMatchPairs(q) {
        const container = document.createElement('div');
        container.className = 'match-grid';

        const numbersCol = document.createElement('div');
        numbersCol.className = 'match-column';
        const numbersTitle = document.createElement('div');
        numbersTitle.className = 'match-column__title';
        numbersTitle.textContent = 'Cifras';
        numbersCol.appendChild(numbersTitle);

        const wordsCol = document.createElement('div');
        wordsCol.className = 'match-column';
        const wordsTitle = document.createElement('div');
        wordsTitle.className = 'match-column__title';
        wordsTitle.textContent = 'Texto en inglés';
        wordsCol.appendChild(wordsTitle);

        const separator = document.createElement('div');
        separator.className = 'match-grid__separator';
        separator.setAttribute('aria-hidden', 'true');

        state.match = {
            selected: null,
            matchedNumbers: new Set(),
            matchedWords: new Set(),
            correctCount: 0,
        };

        const numbers = q.pairs.map((p) => p.number);
        const words = shuffle(q.pairs.map((p) => p.word));

        numbers.forEach((num) => {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'match-card match-card--number';
            card.textContent = num;
            card.dataset.kind = 'number';
            card.dataset.value = num;
            card.addEventListener('click', () => onMatchClick(card, q));
            numbersCol.appendChild(card);
        });

        words.forEach((word) => {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'match-card match-card--word';
            card.textContent = word;
            card.dataset.kind = 'word';
            card.dataset.value = word;
            card.addEventListener('click', () => onMatchClick(card, q));
            wordsCol.appendChild(card);
        });

        container.appendChild(numbersCol);
        container.appendChild(separator);
        container.appendChild(wordsCol);

        dom.checkBtn.disabled = true;
        dom.checkBtn.textContent = 'Continuar';

        return container;
    }

    function onMatchClick(card, question) {
        if (state.isAnswered) return;
        if (card.classList.contains('matched') || card.classList.contains('matched-wrong')) return;

        const { selected } = state.match;

        if (!selected) {
            card.classList.add('selected');
            state.match.selected = card;
            return;
        }

        if (selected === card) {
            card.classList.remove('selected');
            state.match.selected = null;
            return;
        }

        if (selected.dataset.kind === card.dataset.kind) {
            selected.classList.remove('selected');
            card.classList.add('selected');
            state.match.selected = card;
            return;
        }

        const numberCard = selected.dataset.kind === 'number' ? selected : card;
        const wordCard = selected.dataset.kind === 'word' ? selected : card;

        const number = numberCard.dataset.value;
        const word = wordCard.dataset.value;

        const correctPair = question.pairs.find((p) => p.number === number);
        const isCorrect = correctPair && compareText(word, correctPair.word);

        selected.classList.remove('selected');
        card.classList.remove('selected');

        if (isCorrect) {
            numberCard.classList.add('matched');
            wordCard.classList.add('matched');
            state.match.matchedNumbers.add(number);
            state.match.matchedWords.add(word);
            state.match.correctCount += 1;
        } else {
            numberCard.classList.add('matched-wrong', 'shake');
            wordCard.classList.add('matched-wrong', 'shake');
            state.match.matchedNumbers.add(number);
            state.match.matchedWords.add(word);
        }

        state.match.selected = null;

        const total = question.pairs.length;
        const totalSettled =
            state.match.matchedNumbers.size + state.match.matchedWords.size;
        if (totalSettled >= total * 2) {
            dom.checkBtn.disabled = false;
        }
    }

    function renderAudioInput(q) {
        const container = document.createElement('div');

        const audioArea = document.createElement('div');
        audioArea.className = 'audio-area';

        const audioBtn = document.createElement('button');
        audioBtn.type = 'button';
        audioBtn.className = 'audio-btn';
        audioBtn.setAttribute('aria-label', 'Reproducir audio');
        audioBtn.innerHTML = '🔊';
        audioBtn.addEventListener('click', () => {
            audioBtn.classList.add('playing');
            speak(q.audioText, () => audioBtn.classList.remove('playing'));
        });

        const hint = document.createElement('p');
        hint.className = 'audio-hint';
        hint.textContent = 'Haz clic en el altavoz para escuchar el número.';

        audioArea.appendChild(audioBtn);
        audioArea.appendChild(hint);

        const input = document.createElement('input');
        input.type = 'text';
        input.inputMode = 'numeric';
        input.className = 'text-input text-input--mono';
        input.placeholder = 'Escribe la cifra';
        input.id = 'audio-input';
        input.autocomplete = 'off';
        input.addEventListener('input', (e) => {
            state.userAnswer = e.target.value;
            dom.checkBtn.disabled = e.target.value.trim().length === 0;
        });
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !state.isAnswered && state.userAnswer) {
                e.preventDefault();
                e.stopPropagation();
                handleCheck();
            }
        });

        container.appendChild(audioArea);
        container.appendChild(input);

        setTimeout(() => {
            try {
                audioBtn.classList.add('playing');
                speak(q.audioText, () => audioBtn.classList.remove('playing'));
            } catch (e) {
            }
        }, 250);

        return container;
    }

    function renderReverseTranslation(q) {
        const container = document.createElement('div');

        const display = document.createElement('div');
        display.className = 'reverse__display';

        const number = document.createElement('div');
        number.className = 'reverse__number';
        number.textContent = q.number;
        display.appendChild(number);

        const label = document.createElement('div');
        label.className = 'reverse__label';
        label.textContent = 'Escribe este número en inglés (en letras)';
        display.appendChild(label);

        container.appendChild(display);

        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'text-input';
        input.placeholder = 'Ej: two thousand three hundred forty';
        input.id = 'reverse-input';
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.addEventListener('input', (e) => {
            state.userAnswer = e.target.value;
            dom.checkBtn.disabled = e.target.value.trim().length === 0;
        });
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !state.isAnswered && state.userAnswer) {
                e.preventDefault();
                e.stopPropagation();
                handleCheck();
            }
        });
        container.appendChild(input);

        return container;
    }

    function renderScramble(q) {
        const container = document.createElement('div');

        const target = document.createElement('div');
        target.className = 'scramble__target';
        target.innerHTML = `
            <div class="scramble__target-label">Forma el número:</div>
            <div class="scramble__target-value">${q.target}</div>
        `;
        container.appendChild(target);

        const answerArea = document.createElement('div');
        answerArea.className = 'scramble__answer';
        answerArea.id = 'scramble-answer';
        container.appendChild(answerArea);

        const pool = document.createElement('div');
        pool.className = 'scramble__pool';
        pool.id = 'scramble-pool';
        container.appendChild(pool);

        state.scramble = { placed: [] };

        const blocks = shuffle(q.blocks);

        blocks.forEach((block, i) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'scramble-block';
            btn.textContent = block;
            btn.dataset.value = block;
            btn.dataset.index = i;
            btn.addEventListener('click', () => moveBlockToAnswer(btn, q));
            pool.appendChild(btn);
        });

        return container;
    }

    function moveBlockToAnswer(btn, q) {
        if (state.isAnswered) return;
        const answerArea = $('#scramble-answer');
        if (!answerArea) return;

        const placed = document.createElement('button');
        placed.type = 'button';
        placed.className = 'scramble-block placed';
        placed.textContent = btn.textContent;
        placed.dataset.value = btn.dataset.value;
        placed.dataset.originIndex = btn.dataset.index;
        placed.addEventListener('click', () => removeBlockFromAnswer(placed, btn, q));
        answerArea.appendChild(placed);

        btn.disabled = true;
        state.scramble.placed.push(btn.dataset.value);

        updateScrambleCheckButton(q);
    }

    function removeBlockFromAnswer(placed, originalBtn, q) {
        if (state.isAnswered) return;
        placed.remove();
        originalBtn.disabled = false;
        const idx = state.scramble.placed.indexOf(placed.dataset.value);
        if (idx !== -1) state.scramble.placed.splice(idx, 1);
        updateScrambleCheckButton(q);
    }

    function updateScrambleCheckButton(q) {
        dom.checkBtn.disabled = state.scramble.placed.length !== q.correctOrder.length;
    }

    function renderRealContext(q) {
        const container = document.createElement('div');

        const sentence = document.createElement('div');
        sentence.className = 'real-context__sentence';
        sentence.innerHTML = `
            ${q.sentenceStart}
            <span class="real-context__highlight">${q.highlight}</span>
            ${q.sentenceEnd}
        `;
        container.appendChild(sentence);

        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'text-input';
        input.placeholder = 'Escribe el número resaltado en letras…';
        input.id = 'real-context-input';
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.addEventListener('input', (e) => {
            state.userAnswer = e.target.value;
            dom.checkBtn.disabled = e.target.value.trim().length === 0;
        });
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !state.isAnswered && state.userAnswer) {
                e.preventDefault();
                e.stopPropagation();
                handleCheck();
            }
        });
        container.appendChild(input);

        return container;
    }

    function renderTrueFalse(q) {
        const container = document.createElement('div');

        const statement = document.createElement('div');
        statement.className = 'tf-statement';
        statement.textContent = q.statement;
        container.appendChild(statement);

        const buttons = document.createElement('div');
        buttons.className = 'tf-buttons';

        const trueBtn = document.createElement('button');
        trueBtn.type = 'button';
        trueBtn.className = 'tf-btn';
        trueBtn.dataset.value = 'true';
        trueBtn.innerHTML =
            '<span class="tf-btn__icon" aria-hidden="true">✓</span><span>True</span>';

        const falseBtn = document.createElement('button');
        falseBtn.type = 'button';
        falseBtn.className = 'tf-btn';
        falseBtn.dataset.value = 'false';
        falseBtn.innerHTML =
            '<span class="tf-btn__icon" aria-hidden="true">✗</span><span>False</span>';

        [trueBtn, falseBtn].forEach((btn) => {
            btn.addEventListener('click', () => {
                if (state.isAnswered) return;
                trueBtn.classList.remove('selected');
                falseBtn.classList.remove('selected');
                btn.classList.add('selected');
                state.userAnswer = btn.dataset.value === 'true';
                dom.checkBtn.disabled = false;
            });
        });

        buttons.appendChild(trueBtn);
        buttons.appendChild(falseBtn);
        container.appendChild(buttons);

        return container;
    }

    function renderInvoice(q) {
        const container = document.createElement('div');

        const invoice = document.createElement('div');
        invoice.className = 'invoice';

        const invoiceNumber = String(Math.floor(1000 + Math.random() * 8999));

        invoice.innerHTML = `
            <div class="invoice__header">
                <div>
                    <div class="invoice__title">Factura</div>
                    <div class="invoice__company">${q.company || 'Quiz Company'}</div>
                </div>
                <div class="invoice__number">N° INV-${invoiceNumber}</div>
            </div>
            <div class="invoice__lines">
                <div class="invoice__line"><span>Subtotal</span><span>$${(q.total * 0.85).toLocaleString('en-US', { maximumFractionDigits: 0 })}</span></div>
                <div class="invoice__line"><span>Tax (15%)</span><span>$${(q.total * 0.15).toLocaleString('en-US', { maximumFractionDigits: 0 })}</span></div>
            </div>
            <div class="invoice__total">
                <span class="invoice__total-label">Total</span>
                <span class="invoice__total-value">$${q.total.toLocaleString('en-US')}</span>
            </div>
        `;
        container.appendChild(invoice);

        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'text-input';
        input.placeholder = 'Escribe el monto total en letras (en inglés)…';
        input.id = 'invoice-input';
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.addEventListener('input', (e) => {
            state.userAnswer = e.target.value;
            dom.checkBtn.disabled = e.target.value.trim().length === 0;
        });
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !state.isAnswered && state.userAnswer) {
                e.preventDefault();
                e.stopPropagation();
                handleCheck();
            }
        });
        container.appendChild(input);

        return container;
    }

    function renderMillionChallenge(q) {
        const container = document.createElement('div');

        const text = document.createElement('div');
        text.className = 'million__text';
        text.textContent = q.text;
        container.appendChild(text);

        const input = document.createElement('input');
        input.type = 'text';
        input.inputMode = 'numeric';
        input.className = 'text-input text-input--mono';
        input.placeholder = '0';
        input.id = 'million-input';
        input.autocomplete = 'off';

        // Auto-formato con coma separadora de miles
        input.addEventListener('input', (e) => {
            const target = e.target;
            const oldValue = target.value;
            const cursorAtEnd = target.selectionStart === oldValue.length;
            const formatted = formatWithCommas(oldValue);
            target.value = formatted;
            if (!cursorAtEnd) {
                const diff = formatted.length - oldValue.length;
                const newPos = Math.max(0, target.selectionStart + diff);
                try {
                    target.setSelectionRange(newPos, newPos);
                } catch (err) {
                }
            }
            state.userAnswer = formatted;
            dom.checkBtn.disabled = formatted.trim().length === 0;
        });
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !state.isAnswered && state.userAnswer) {
                e.preventDefault();
                e.stopPropagation();
                handleCheck();
            }
        });
        container.appendChild(input);

        return container;
    }

    const renderers = {
        'multiple-choice': renderMultipleChoice,
        'fill-sequence': renderFillSequence,
        'match-pairs': renderMatchPairs,
        'audio-input': renderAudioInput,
        'reverse-translation': renderReverseTranslation,
        scramble: renderScramble,
        'real-context': renderRealContext,
        'true-false': renderTrueFalse,
        invoice: renderInvoice,
        'million-challenge': renderMillionChallenge,
    };

    const validators = {
        'multiple-choice': (q) => {
            const correct = compareText(state.userAnswer, q.correct);
            return {
                correct,
                points: correct ? 1 : 0,
                maxPoints: 1,
                expected: q.correct,
            };
        },

        'fill-sequence': (q) => {
            const correct = compareText(state.userAnswer, q.correct);
            return {
                correct,
                points: correct ? 1 : 0,
                maxPoints: 1,
                expected: q.correct,
            };
        },

        'match-pairs': (q) => {
            const points = state.match.correctCount;
            const maxPoints = q.pairs.length;
            const correct = points === maxPoints;
            const expectedText = q.pairs.map((p) => `${p.number} → ${p.word}`).join(', ');
            return {
                correct,
                points,
                maxPoints,
                expected: expectedText,
                message: `Aciertos: ${points} de ${maxPoints}`,
            };
        },

        'audio-input': (q) => {
            const correct = compareNumber(state.userAnswer, q.correct);
            return {
                correct,
                points: correct ? 1 : 0,
                maxPoints: 1,
                expected: q.correct,
            };
        },

        'reverse-translation': (q) => {
            const correct = compareText(state.userAnswer, q.correct);
            return {
                correct,
                points: correct ? 1 : 0,
                maxPoints: 1,
                expected: q.correct,
            };
        },

        scramble: (q) => {
            const placedNorm = state.scramble.placed.map(normalizeText).join(' ');
            const correctNorm = q.correctOrder.map(normalizeText).join(' ');
            const correct = placedNorm === correctNorm;
            return {
                correct,
                points: correct ? 1 : 0,
                maxPoints: 1,
                expected: q.correctOrder.join(' '),
            };
        },

        'real-context': (q) => {
            const correct = compareText(state.userAnswer, q.correct);
            return {
                correct,
                points: correct ? 1 : 0,
                maxPoints: 1,
                expected: q.correct,
            };
        },

        'true-false': (q) => {
            const correct = state.userAnswer === q.correct;
            return {
                correct,
                points: correct ? 1 : 0,
                maxPoints: 1,
                expected: q.correct ? 'True' : 'False',
            };
        },

        invoice: (q) => {
            const correct = compareText(state.userAnswer, q.correct);
            return {
                correct,
                points: correct ? 1 : 0,
                maxPoints: 1,
                expected: q.correct,
            };
        },

        'million-challenge': (q) => {
            const correct = compareNumber(state.userAnswer, q.correct);
            return {
                correct,
                points: correct ? 1 : 0,
                maxPoints: 1,
                expected: q.correct,
            };
        },
    };

    function showScreen(name) {
        [dom.welcomeScreen, dom.quizScreen, dom.resultsScreen].forEach((s) =>
            s.classList.remove('screen--active')
        );
        if (name === 'welcome') dom.welcomeScreen.classList.add('screen--active');
        if (name === 'quiz') dom.quizScreen.classList.add('screen--active');
        if (name === 'results') dom.resultsScreen.classList.add('screen--active');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function startQuiz() {
        state.currentIndex = 0;
        state.score = 0;
        state.totalPoints = computeTotalPoints();
        dom.scoreTotal.textContent = state.totalPoints;
        dom.scoreValue.textContent = '0';
        showScreen('quiz');
        renderQuestion();
    }

    function renderQuestion() {
        if ('speechSynthesis' in window) window.speechSynthesis.cancel();

        const q = QUIZ_DATA[state.currentIndex];
        state.currentQuestion = q;
        state.userAnswer = null;
        state.isAnswered = false;

        dom.levelBadge.textContent = `Nivel ${q.level}${q.level === 1 ? ' · Básico' : ' · Intermedio'}`;
        const progressPercent = ((state.currentIndex) / state.totalQuestions) * 100;
        dom.progressFill.style.width = `${progressPercent}%`;
        dom.progressText.textContent = `Pregunta ${state.currentIndex + 1} de ${state.totalQuestions}`;

        dom.instruction.textContent = q.instruction;

        dom.feedback.classList.remove('visible');
        dom.feedback.innerHTML = '';

        dom.questionContainer.innerHTML = '';
        const renderer = renderers[q.type];
        if (renderer) {
            const node = renderer(q);
            dom.questionContainer.appendChild(node);
        } else {
            dom.questionContainer.textContent = `Tipo de pregunta no soportado: ${q.type}`;
        }

        dom.checkBtn.classList.remove('hidden');
        dom.checkBtn.textContent = 'Validar respuesta';
        dom.checkBtn.disabled = true;
        dom.nextBtn.classList.add('hidden');
        if (state.currentIndex === state.totalQuestions - 1) {
            dom.nextBtn.innerHTML = 'Ver resultados <span class="btn__arrow" aria-hidden="true">→</span>';
        } else {
            dom.nextBtn.innerHTML = 'Siguiente <span class="btn__arrow" aria-hidden="true">→</span>';
        }

        setTimeout(() => {
            const input = dom.questionContainer.querySelector('input[type="text"]');
            if (input) input.focus();
        }, 250);
    }

    function handleCheck() {
        if (state.isAnswered) return;
        const q = state.currentQuestion;
        const validator = validators[q.type];
        if (!validator) return;

        const result = validator(q);
        state.isAnswered = true;
        state.score += result.points;
        dom.scoreValue.textContent = state.score;

        applyAnswerStyling(q, result);

        showFeedback(result, q);

        dom.checkBtn.classList.add('hidden');
        dom.nextBtn.classList.remove('hidden');
        dom.nextBtn.focus();
    }

    function applyAnswerStyling(q, result) {
        switch (q.type) {
            case 'multiple-choice': {
                const buttons = dom.questionContainer.querySelectorAll('.option-btn');
                buttons.forEach((btn) => {
                    btn.disabled = true;
                    if (compareText(btn.dataset.value, q.correct)) {
                        btn.classList.add('correct');
                        btn.classList.remove('selected');
                    } else if (btn.classList.contains('selected')) {
                        btn.classList.add('incorrect');
                    }
                });
                break;
            }
            case 'fill-sequence': {
                const input = dom.questionContainer.querySelector('input');
                if (input) {
                    input.disabled = true;
                    input.classList.add(result.correct ? 'correct' : 'incorrect');
                }
                break;
            }
            case 'match-pairs': {
                dom.questionContainer
                    .querySelectorAll('.match-card')
                    .forEach((c) => (c.disabled = true));
                break;
            }
            case 'audio-input':
            case 'reverse-translation':
            case 'real-context':
            case 'invoice':
            case 'million-challenge': {
                const input = dom.questionContainer.querySelector('input');
                if (input) {
                    input.disabled = true;
                    input.classList.add(result.correct ? 'correct' : 'incorrect');
                }
                break;
            }
            case 'scramble': {
                dom.questionContainer
                    .querySelectorAll('.scramble-block')
                    .forEach((b) => (b.disabled = true));
                const answerBlocks = dom.questionContainer.querySelectorAll(
                    '.scramble__answer .scramble-block'
                );
                answerBlocks.forEach((blk, i) => {
                    const expected = q.correctOrder[i];
                    if (expected && compareText(blk.dataset.value, expected)) {
                        blk.classList.remove('placed');
                        blk.classList.add('correct-placed');
                    } else {
                        blk.classList.remove('placed');
                        blk.classList.add('incorrect-placed');
                    }
                });
                break;
            }
            case 'true-false': {
                const buttons = dom.questionContainer.querySelectorAll('.tf-btn');
                buttons.forEach((btn) => {
                    btn.disabled = true;
                    const value = btn.dataset.value === 'true';
                    if (value === q.correct) btn.classList.add('correct');
                    else if (btn.classList.contains('selected')) btn.classList.add('incorrect');
                });
                break;
            }
        }
    }

    function showFeedback(result, q) {
        dom.feedback.innerHTML = '';
        const inner = document.createElement('div');
        inner.className = 'feedback__inner';

        let icon, title, modifier;
        if (q.type === 'match-pairs') {
            if (result.correct) {
                modifier = 'success';
                icon = '🎉';
                title = '¡Perfecto! Emparejaste todo correctamente.';
            } else if (result.points > 0) {
                modifier = 'partial';
                icon = '⚠️';
                title = `Casi: ${result.points} de ${result.maxPoints} parejas correctas.`;
            } else {
                modifier = 'error';
                icon = '✗';
                title = 'Ninguna pareja fue correcta. Revisa la lista.';
            }
        } else if (result.correct) {
            modifier = 'success';
            icon = '✓';
            title = '¡Correcto! Excelente trabajo.';
        } else {
            modifier = 'error';
            icon = '✗';
            title = 'Respuesta incorrecta.';
        }

        inner.classList.add(`feedback__inner--${modifier}`);

        const iconEl = document.createElement('span');
        iconEl.className = 'feedback__icon';
        iconEl.textContent = icon;
        iconEl.setAttribute('aria-hidden', 'true');
        inner.appendChild(iconEl);

        const body = document.createElement('div');
        const titleEl = document.createElement('div');
        titleEl.className = 'feedback__title';
        titleEl.textContent = title;
        body.appendChild(titleEl);

        if (!result.correct && q.type !== 'match-pairs') {
            const correctEl = document.createElement('div');
            correctEl.className = 'feedback__correct';
            correctEl.innerHTML = `Respuesta correcta: <strong>${result.expected}</strong>`;
            body.appendChild(correctEl);
        }

        if (q.type === 'match-pairs' && !result.correct) {
            const correctEl = document.createElement('div');
            correctEl.className = 'feedback__correct';
            correctEl.innerHTML = `Soluciones: <strong>${result.expected}</strong>`;
            body.appendChild(correctEl);
        }

        inner.appendChild(body);
        dom.feedback.appendChild(inner);
        dom.feedback.classList.add('visible');
    }

    function handleNext() {
        if (state.currentIndex < state.totalQuestions - 1) {
            state.currentIndex += 1;
            renderQuestion();
        } else {
            dom.progressFill.style.width = '100%';
            dom.progressText.textContent = `Quiz completado`;
            showResults();
        }
    }

    function showResults() {
        const total = state.totalPoints;
        const score = state.score;
        const percent = total === 0 ? 0 : Math.round((score / total) * 100);

        dom.finalScore.textContent = score;
        dom.totalScore.textContent = total;
        dom.percentage.textContent = `${percent}%`;

        dom.resultsFill.style.width = '0%';
        setTimeout(() => {
            dom.resultsFill.style.width = `${percent}%`;
        }, 100);

        let emoji, title, message;
        if (percent === 100) {
            emoji = '🏆';
            title = '¡Perfecto!';
            message =
                'Dominaste todos los números en inglés. ¡Eres un experto! Sigue practicando para mantener el nivel.';
        } else if (percent >= 85) {
            emoji = '🌟';
            title = '¡Excelente!';
            message =
                'Tu manejo de los números en inglés es muy alto. Solo necesitas pulir algunos detalles.';
        } else if (percent >= 70) {
            emoji = '👏';
            title = '¡Muy bien!';
            message =
                'Tienes buena comprensión de los números. Repasa los que fallaste y vuelve a intentarlo.';
        } else if (percent >= 50) {
            emoji = '📚';
            title = '¡Vas por buen camino!';
            message =
                'Estás aprendiendo. Repasa los números compuestos y la separación con guion (hyphen).';
        } else {
            emoji = '💪';
            title = '¡Sigue practicando!';
            message =
                'No te desanimes: la práctica hace al maestro. Repasa los números del 1 al 100 y los miles.';
        }

        dom.resultsEmoji.textContent = emoji;
        dom.resultsTitle.textContent = title;
        dom.resultsMessage.textContent = message;

        showScreen('results');
    }

    function initEventListeners() {
        dom.startBtn.addEventListener('click', startQuiz);
        dom.restartBtn.addEventListener('click', startQuiz);
        dom.checkBtn.addEventListener('click', handleCheck);
        dom.nextBtn.addEventListener('click', handleNext);

        if (dom.homeBtn) {
            dom.homeBtn.addEventListener('click', () => {
                if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                window.location.reload();
            });
        }

        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter') return;
            if (!dom.quizScreen.classList.contains('screen--active')) return;
            const tag = (e.target && e.target.tagName) || '';
            if (tag === 'INPUT' || tag === 'TEXTAREA') return;
            if (state.isAnswered && !dom.nextBtn.classList.contains('hidden')) {
                e.preventDefault();
                handleNext();
            }
        });
    }

    function init() {
        if (dom.welcomeQuestionCount) {
            dom.welcomeQuestionCount.textContent = QUIZ_DATA.length;
        }
        if (dom.currentYear) {
            dom.currentYear.textContent = new Date().getFullYear();
        }
        state.totalPoints = computeTotalPoints();
        if (dom.scoreTotal) dom.scoreTotal.textContent = state.totalPoints;

        if ('speechSynthesis' in window) {
            window.speechSynthesis.getVoices();
            window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
        }

        initEventListeners();
    }

    document.addEventListener('DOMContentLoaded', init);
})();
