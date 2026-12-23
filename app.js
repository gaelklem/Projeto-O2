// Remove caracteres que permitiriam injetar HTML/JS pela tela ou por um backup
const clean = v => String(v ?? '').replace(/[<>"'`\\]/g, '').trim();
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const deepClean = v => typeof v === 'string' ? clean(v)
    : Array.isArray(v) ? v.map(deepClean)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [clean(k), deepClean(x)]))
    : v;
const musclesFor = name => ({ ...(state.exerciseMap?.[name] || MUSCLE_MAP[name] || {}) });

        // ========================
        // INITIAL DATA & STATE
        // ========================
        const DAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];

        const sortAZ = (arr) => arr.sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));

        const DEFAULT_MUSCLES = sortAZ([
            'Bíceps', 'Tríceps', 'Costas', 'Dorsais', 'Trapézio',
            'Lombar', 'Antebraço', 'Adutores', 'Abdômen', 'Peito', 'Ombro', 'Quadríceps', 'Posterior', 'Glúteo', 'Panturrilha'
        ]);

        const DEFAULT_EXERCISES = sortAZ([
            'Extensão de panturrilha', 'Encolhimento', 'Desenvolvimento', 'Elevação lateral',
            'Crucifixo', 'Crucifixo inverso', 'Supino reto', 'Supino inclinado', 'Paralelas',
            'Terra', 'Stiff', 'Elevação pélvica', 'Barra fixa', 'Puxada aberta', 'Puxada fechada', 'Remada',
            'Agachamento', 'Búlgaro', 'Afundo', 'Abdutora', 'Adutora', 'Extensora', 'Flexora',
            'Flexão', 'Abdominal', 'Rosca scott', 'Rosca direta', 'Rosca 45', 'Francês',
            'Tríceps coice', 'Glúteo coice', 'Tríceps direto', 'Testa'
        ]);
        // Load or create state
        let state = {
            muscles: [...DEFAULT_MUSCLES],
            exercises: [...DEFAULT_EXERCISES],
            weeks: [0, 1, 2].map(() => ({ days: DAYS.map(() => []) })),
            summaryOpen: { 0: false, 1: false, 2: false },
            statsOpen: { 0: false, 1: false, 2: false },
            volumeOpen: { 0: false, 1: false, 2: false },
            dayStatsOpen: {},
            copyMenuOpen: { 0: false, 1: false, 2: false },
            parentMap: {},
            defaults: { setsMode: 'fixed', sets: '3', repsMode: 'fixed', reps: '10' }
        };

        try {
            const saved = localStorage.getItem('treino_pro_3w_v1');
            if (saved) {
                const parsed = deepClean(JSON.parse(saved));
                state = { ...state, ...parsed };
            }
        } catch (e) {}

        state.exerciseMap = state.exerciseMap || {};
        // Atualiza dados salvos pela versão antiga, sem apagar ajustes manuais
        if (state.version !== 3) {
            // "Coice" virou dois exercícios
            state.exercises = [...new Set(state.exercises.map(n => n === 'Coice' ? 'Tríceps coice' : n).concat('Tríceps coice', 'Glúteo coice'))];
            state.weeks.forEach(w => w.days.flat().forEach(ex => { if (ex.name === 'Coice') ex.name = 'Tríceps coice'; }));
            DEFAULT_MUSCLES.forEach(m => { if (!state.muscles.includes(m)) state.muscles.push(m); });
            state.weeks.forEach(w => w.days.flat().forEach(ex => {
                if (!Object.keys(ex.muscles || {}).length) ex.muscles = musclesFor(ex.name);
            }));
            state.version = 3;
        }

        let copyPerSetEnabled = false;
        let copyableExercisesCache = [];

        function setCopyPerSet(val) {
            copyPerSetEnabled = val;
            document.getElementById('copy-per-set-yes').className = val
                ? 'rounded-md border border-red-600 bg-red-600 px-2 py-0.5 text-white'
                : 'rounded-md border border-neutral-700 bg-black px-2 py-0.5 text-neutral-400 hover:border-red-600 hover:text-white';
            document.getElementById('copy-per-set-no').className = !val
                ? 'rounded-md border border-red-600 bg-red-600 px-2 py-0.5 text-white'
                : 'rounded-md border border-neutral-700 bg-black px-2 py-0.5 text-neutral-400 hover:border-red-600 hover:text-white';
        }

        function renderCopyConfigBar() {
            const bar = document.getElementById('copy-config-bar');
            const list = document.getElementById('copy-config-list');
            const existing = [];
            state.weeks[draft.wIdx].days.forEach((d, di) => {
                d.forEach(ex => existing.push({ ...ex, day: DAYS[di] }));
            });
            copyableExercisesCache = existing.slice(0, 8);
            if (copyableExercisesCache.length === 0) {
                bar.classList.add('hidden');
                return;
            }
            bar.classList.remove('hidden');
            setCopyPerSet(copyPerSetEnabled);
            list.innerHTML = copyableExercisesCache.map((ex, i) => `
                <button type="button" onclick="applyCopiedFromIndex(${i})" class="rounded-lg border border-neutral-700 bg-black px-2 py-1 text-[10px] font-bold text-neutral-200 hover:border-red-600">
                    ${ex.name}: <span class="text-red-500">${ex.sets}x${ex.reps}</span>
                </button>
            `).join('');
        }

        function applyCopiedFromIndex(idx) {
            const src = copyableExercisesCache[idx];
            if (!src) return;
            draft.sets = src.sets;
            draft.reps = src.reps;
            draft.setsMode = src.setsMode || 'fixed';
            document.getElementById('input-sets').value = src.sets;
            document.getElementById('input-reps').value = src.reps;
            setSetsMode(draft.setsMode);
            setRepsMode(src.repsMode || 'fixed');

            if (copyPerSetEnabled && Array.isArray(src.perSet) && src.perSet.length > 0) {
                draft.perSet = JSON.parse(JSON.stringify(src.perSet));
                draft.generalLoad = src.generalLoad || '';
                document.getElementById('input-general-load').value = draft.generalLoad;
                renderPerSetTable();
                showToast(`Copiado com configuração das séries: ${src.sets}x${src.reps}`);
            } else {
                syncSetsCount();
                showToast(`Copiado: ${src.sets}x${src.reps}`);
            }
        }

        // Sempre mantém músculos e exercícios em ordem alfabética (pt-BR)
        sortAZ(state.muscles);
        sortAZ(state.exercises);

        function persist() {
            try {
                localStorage.setItem('treino_pro_3w_v1', JSON.stringify(state));
            } catch (e) {}
        }

        function showToast(msg) {
            const el = document.getElementById('toast');
            el.textContent = msg;
            el.classList.remove('opacity-0', 'translate-y-4');
            clearTimeout(window._toastTimer);
            window._toastTimer = setTimeout(() => {
                el.classList.add('opacity-0', 'translate-y-4');
            }, 2000);
        }

        // Parse sets count for volume calculation (e.g. "3" -> 3, "3-4" -> avg or min/max range)
        function parseSetsRange(setsStr) {
            const clean = String(setsStr || '').trim().replace(/\s+/g, '');
            if (clean.includes('-')) {
                const parts = clean.split('-').map(Number);
                if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
                    return { min: Math.min(parts[0], parts[1]), max: Math.max(parts[0], parts[1]), count: Math.max(parts[0], parts[1]) };
                }
            }
            const n = parseInt(clean, 10);
            if (!isNaN(n) && n > 0) return { min: n, max: n, count: n };
            return { min: 0, max: 0, count: 0 };
        }

        function formatVolume(min, max) {
            const fmt = (v) => Number.isInteger(v) ? String(v) : v.toFixed(1).replace('.', ',');
            if (min === max) return fmt(min);
            return `${fmt(min)}-${fmt(max)}`;
        }

        function parseNumericValue(str) {
            const clean = String(str || '').trim().replace(',', '.').replace(/[^\d.\-]/g, '');
            if (!clean) return 0;
            if (clean.includes('-')) {
                const parts = clean.split('-').map(Number).filter(n => !isNaN(n) && n > 0);
                if (parts.length === 2) return (parts[0] + parts[1]) / 2;
                if (parts.length === 1) return parts[0];
                return 0;
            }
            const n = parseFloat(clean);
            return isNaN(n) ? 0 : n;
        }

        function calculateItemsMetrics(items) {
            let totalSets = 0;
            let totalReps = 0;
            let totalWeight = 0;

            items.forEach(ex => {
                const perSet = Array.isArray(ex.perSet) && ex.perSet.length > 0 ? ex.perSet : null;
                if (perSet) {
                    totalSets += perSet.length;
                    perSet.forEach(s => {
                        const reps = parseNumericValue(s.reps || ex.reps);
                        const load = parseNumericValue(s.load || ex.generalLoad);
                        totalReps += reps;
                        totalWeight += reps * load;
                    });
                } else {
                    const sets = parseSetsRange(ex.sets).count || 0;
                    const reps = parseNumericValue(ex.reps);
                    const load = parseNumericValue(ex.generalLoad);
                    totalSets += sets;
                    totalReps += sets * reps;
                    totalWeight += sets * reps * load;
                }
            });

            return {
                sets: Math.round(totalSets * 10) / 10,
                reps: Math.round(totalReps),
                weight: Math.round(totalWeight)
            };
        }

        function calculateDayMetrics(weekIdx, dayIdx) {
            return calculateItemsMetrics(state.weeks[weekIdx].days[dayIdx] || []);
        }

        function calculateWeekMetrics(weekIdx) {
            const allItems = state.weeks[weekIdx].days.flat();
            return calculateItemsMetrics(allItems);
        }

        function formatKg(val) {
            return val > 0 ? `${val.toLocaleString('pt-BR')} kg` : '-';
        }

        function calculateWeekMuscleVolume(weekIdx) {
            const totals = {};
            state.muscles.forEach(m => { totals[m] = { min: 0, max: 0 }; });
            state.weeks[weekIdx].days.forEach(dayList => {
                dayList.forEach(item => {
                    const range = parseSetsRange(item.sets);
                    const aq = (item.perSet || []).filter(x => x.warmup).length;
                    range.min = Math.max(0, range.min - aq);
                    range.max = Math.max(0, range.max - aq);
                    Object.entries(item.muscles || {}).forEach(([m, w]) => {
                        if (!totals[m]) totals[m] = { min: 0, max: 0 };
                        totals[m].min += range.min * w;
                        totals[m].max += range.max * w;
                    });
                });
            });
            return totals;
        }

        function calculateOtherStats(weekIdx) {
            const week = state.weeks[weekIdx];
            const vol = calculateWeekMuscleVolume(weekIdx);
            let totalSetsMin = 0, totalSetsMax = 0;
            let prs = 0, paps = 0, warmups = 0, preps = 0;
            let focusForca = 0, focusReps = 0;
            let activeDays = 0;
            const uniqueEx = new Set();

            week.days.forEach(dayList => {
                if (dayList.length > 0) activeDays++;
                dayList.forEach(item => {
                    uniqueEx.add(item.name);
                    const r = parseSetsRange(item.sets);
                    totalSetsMin += r.min;
                    totalSetsMax += r.max;
                    if (item.pr) prs++;
                    if (item.pap) paps++;
                    if (item.warmup) warmups++;
                    if (item.prep) preps++;
                    if (item.dayFocus === 'forca') focusForca++;
                    if (item.dayFocus === 'reps') focusReps++;
                });
            });

            const musclesTrained = Object.values(vol).filter(v => v.max > 0).length;

            return [
                { label: 'PRs da semana', value: prs > 0 ? String(prs) : null },
                { label: 'PAPs da semana', value: paps > 0 ? String(paps) : null },
                { label: 'Séries totais', value: totalSetsMax > 0 ? formatVolume(totalSetsMin, totalSetsMax) : null },
                { label: 'Aquecimentos', value: warmups > 0 ? String(warmups) : null },
                { label: 'Preparatórias', value: preps > 0 ? String(preps) : null },
                { label: 'Foco: Força', value: focusForca > 0 ? String(focusForca) : null },
                { label: 'Foco: Execução', value: focusReps > 0 ? String(focusReps) : null },
                { label: 'Músculos treinados', value: musclesTrained > 0 ? String(musclesTrained) : null },
                { label: 'Dias ativos', value: activeDays > 0 ? `${activeDays}/7` : null },
                { label: 'Exercícios únicos', value: uniqueEx.size > 0 ? String(uniqueEx.size) : null }
            ];
        }

        // ========================
        // RENDER WEEKS & DAYS
        // ========================
        function renderAll() {
            const container = document.getElementById('weeks-container');
            container.innerHTML = '';

            state.weeks.forEach((week, wIdx) => {
                const otherWeeks = [0, 1, 2].filter(i => i !== wIdx);
                const muscleVol = calculateWeekMuscleVolume(wIdx);
                const otherStats = calculateOtherStats(wIdx);
                const weekMetrics = calculateWeekMetrics(wIdx);
                const totalEx = week.days.reduce((acc, d) => acc + d.length, 0);

                const weekEl = document.createElement('section');
                weekEl.className = 'rounded-3xl border border-neutral-800 bg-[#0a0a0a] p-4 shadow-xl sm:p-5';

                weekEl.innerHTML = `
                    <!-- Week Header -->
                    <div class="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-neutral-900 pb-3">
                        <div class="flex items-center gap-3">
                            <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-sm font-black text-white">${wIdx + 1}</span>
                            <div>
                                <h2 class="text-base font-black tracking-tight text-white sm:text-lg">Semana ${wIdx + 1}</h2>
                                <p class="text-[11px] font-medium text-neutral-400">${totalEx} exercício(s) configurado(s)</p>
                            </div>
                        </div>

                        <div class="relative flex flex-wrap items-center gap-2">
                            <!-- Copy Button "=" -->
                            <div class="relative">
                                <button onclick="toggleCopyMenu(${wIdx})" class="click-card flex h-9 items-center gap-1.5 rounded-xl border border-neutral-700 bg-black px-3 text-xs font-black text-white hover:border-red-600">
                                    <span class="text-base leading-none text-red-500">=</span> Copiar
                                </button>
                                ${state.copyMenuOpen[wIdx] ? `
                                    <div class="absolute right-0 top-11 z-30 flex items-center gap-1.5 rounded-2xl border border-red-600/70 bg-black p-2 shadow-2xl">
                                        <span class="px-1 text-[10px] font-bold uppercase text-neutral-400">Copiar da:</span>
                                        ${otherWeeks.map(ow => `
                                            <button onclick="copyWeek(${ow}, ${wIdx})" class="h-8 w-8 rounded-xl bg-red-600 text-xs font-black text-white hover:bg-red-500">${ow + 1}</button>
                                        `).join('')}
                                    </div>
                                ` : ''}
                            </div>

                            <!-- Toggle Weekly Muscle Volume -->
                            <button onclick="toggleSummary(${wIdx})" class="click-card h-9 rounded-xl border ${state.summaryOpen[wIdx] ? 'border-red-600 bg-red-600/20 text-white' : 'border-neutral-800 bg-neutral-950 text-neutral-300'} px-3 text-xs font-bold hover:border-red-600">
                                Séries / Músculo ${state.summaryOpen[wIdx] ? '▲' : '▼'}
                            </button>

                            <!-- Toggle Other Weekly Stats -->
                            <button onclick="toggleStats(${wIdx})" class="click-card h-9 rounded-xl border ${state.statsOpen && state.statsOpen[wIdx] ? 'border-red-600 bg-red-600/20 text-white' : 'border-neutral-800 bg-neutral-950 text-neutral-300'} px-3 text-xs font-bold hover:border-red-600">
                                Outras estatísticas ${state.statsOpen && state.statsOpen[wIdx] ? '▲' : '▼'}
                            </button>

                            <!-- Toggle Weekly Volume (Weight / Sets / Reps) -->
                            <button onclick="toggleVolume(${wIdx})" class="click-card h-9 rounded-xl border ${state.volumeOpen && state.volumeOpen[wIdx] ? 'border-red-600 bg-red-600/20 text-white' : 'border-neutral-800 bg-neutral-950 text-neutral-300'} px-3 text-xs font-bold hover:border-red-600">
                                Peso / Volume ${state.volumeOpen && state.volumeOpen[wIdx] ? '▲' : '▼'}
                            </button>
                        </div>
                    </div>

                    <!-- Collapsible Weekly Volume (Weight Moved, Sets, Reps) -->
                    ${state.volumeOpen && state.volumeOpen[wIdx] ? `
                        <div class="mb-4 rounded-2xl border border-neutral-800 bg-black/80 p-3">
                            <p class="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-neutral-400">Volume total da Semana ${wIdx + 1}:</p>
                            <div class="grid grid-cols-3 gap-2">
                                <div class="rounded-xl border p-2.5 ${weekMetrics.weight > 0 ? 'border-red-600/60 bg-red-950/20' : 'border-neutral-800 bg-neutral-900/50 opacity-60'}">
                                    <div class="text-[11px] font-semibold text-neutral-400">Peso movido</div>
                                    <div class="mt-0.5 text-sm font-black ${weekMetrics.weight > 0 ? 'text-red-500' : 'text-neutral-500'}">${formatKg(weekMetrics.weight)}</div>
                                </div>
                                <div class="rounded-xl border p-2.5 ${weekMetrics.sets > 0 ? 'border-red-600/60 bg-red-950/20' : 'border-neutral-800 bg-neutral-900/50 opacity-60'}">
                                    <div class="text-[11px] font-semibold text-neutral-400">Séries totais</div>
                                    <div class="mt-0.5 text-sm font-black ${weekMetrics.sets > 0 ? 'text-white' : 'text-neutral-500'}">${weekMetrics.sets > 0 ? weekMetrics.sets : '-'}</div>
                                </div>
                                <div class="rounded-xl border p-2.5 ${weekMetrics.reps > 0 ? 'border-red-600/60 bg-red-950/20' : 'border-neutral-800 bg-neutral-900/50 opacity-60'}">
                                    <div class="text-[11px] font-semibold text-neutral-400">Repetições</div>
                                    <div class="mt-0.5 text-sm font-black ${weekMetrics.reps > 0 ? 'text-white' : 'text-neutral-500'}">${weekMetrics.reps > 0 ? weekMetrics.reps.toLocaleString('pt-BR') : '-'}</div>
                                </div>
                            </div>
                        </div>
                    ` : ''}

                    <!-- Collapsible Weekly Muscle Summary -->
                    ${state.summaryOpen[wIdx] ? `
                        <div class="mb-4 rounded-2xl border border-neutral-800 bg-black/80 p-3">
                            <p class="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-neutral-400">Total de séries semanais por músculo (Principal = 1 • Secundário = 0,5):</p>
                            <div class="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                                ${state.muscles.map(m => {
                                    const v = muscleVol[m] || { min: 0, max: 0 };
                                    const active = v.max > 0;
                                    return `
                                        <div class="rounded-xl border ${active ? 'border-red-600/60 bg-red-950/20' : 'border-neutral-900 bg-neutral-950/60'} p-2.5">
                                            <div class="truncate text-[11px] font-semibold ${active ? 'text-white' : 'text-neutral-500'}">${m}</div>
                                            <div class="mt-0.5 text-sm font-black ${active ? 'text-red-500' : 'text-neutral-600'}">${formatVolume(v.min, v.max)} <span class="text-[10px] font-medium text-neutral-400">séries</span></div>
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    ` : ''}

                    <!-- Collapsible Other Weekly Stats (10 metrics) -->
                    ${state.statsOpen && state.statsOpen[wIdx] ? `
                        <div class="mb-4 rounded-2xl border border-neutral-800 bg-black/80 p-3">
                            <p class="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-neutral-400">Outras estatísticas da Semana ${wIdx + 1}:</p>
                            <div class="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
                                ${otherStats.map(st => {
                                    const hasVal = st.value !== null;
                                    return `
                                        <div class="rounded-xl border p-2.5 ${hasVal ? 'border-red-600/60 bg-red-950/20' : 'border-neutral-800 bg-neutral-900/50 opacity-60'}">
                                            <div class="truncate text-[11px] font-semibold ${hasVal ? 'text-neutral-200' : 'text-neutral-500'}">${st.label}</div>
                                            <div class="mt-0.5 text-sm font-black ${hasVal ? 'text-red-500' : 'text-neutral-500'}">${hasVal ? st.value : '-'}</div>
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    ` : ''}

                    <!-- Days Grid -->
                    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
                        ${DAYS.map((dayName, dIdx) => {
                            const items = week.days[dIdx];
                            const dKey = `${wIdx}-${dIdx}`;
                            const dOpen = !!(state.dayStatsOpen && state.dayStatsOpen[dKey]);
                            const dMetrics = calculateDayMetrics(wIdx, dIdx);
                            return `
                                <div class="flex flex-col rounded-2xl border border-neutral-900 bg-black p-2.5">
                                    <div class="mb-2 flex items-center justify-between border-b border-neutral-900 pb-1.5">
                                        <span class="text-xs font-black uppercase tracking-wide text-white">${dayName}</span>
                                        <div class="flex items-center gap-1">
                                            ${items.length > 0 ? `
                                                <button onclick="toggleDayStats(${wIdx}, ${dIdx})" title="Estatísticas do dia" class="flex h-6 items-center rounded-lg border ${dOpen ? 'border-red-600 bg-red-600/20 text-white' : 'border-neutral-800 bg-neutral-950 text-neutral-400'} px-1.5 text-[10px] font-bold hover:border-red-600">
                                                    Σ ${dOpen ? '▲' : '▼'}
                                                </button>
                                            ` : ''}
                                            <button onclick="openAddExercise(${wIdx}, ${dIdx})" class="flex h-6 w-6 items-center justify-center rounded-lg bg-red-600 text-xs font-black text-white hover:bg-red-500">+</button>
                                        </div>
                                    </div>

                                    ${items.length > 0 && dOpen ? `
                                        <div class="mb-2 grid grid-cols-3 gap-1 rounded-xl border border-neutral-800 bg-neutral-950 p-1.5 text-center text-[10px]">
                                            <div>
                                                <div class="text-neutral-500">Peso</div>
                                                <div class="font-black ${dMetrics.weight > 0 ? 'text-red-500' : 'text-neutral-500'}">${formatKg(dMetrics.weight)}</div>
                                            </div>
                                            <div>
                                                <div class="text-neutral-500">Séries</div>
                                                <div class="font-black text-white">${dMetrics.sets > 0 ? dMetrics.sets : '-'}</div>
                                            </div>
                                            <div>
                                                <div class="text-neutral-500">Reps</div>
                                                <div class="font-black text-white">${dMetrics.reps > 0 ? dMetrics.reps : '-'}</div>
                                            </div>
                                        </div>
                                    ` : ''}

                                    <div class="flex-1 space-y-2">
                                        ${items.length === 0 ? `
                                            <button onclick="openAddExercise(${wIdx}, ${dIdx})" class="w-full rounded-xl border border-dashed border-neutral-800 py-5 text-[11px] font-medium text-neutral-600 hover:border-red-600/60 hover:text-neutral-300">
                                                + Adicionar
                                            </button>
                                        ` : items.map((ex, exIdx) => `
                                            <div class="rounded-xl border border-neutral-800 bg-neutral-950 p-2 text-xs">
                                                <div class="mb-1 flex items-start justify-between gap-1">
                                                    <span class="font-bold leading-tight text-white">${ex.name}</span>
                                                </div>
                                                <div class="mb-1.5 flex flex-wrap gap-1 text-[10px] font-bold">
                                                    <span class="rounded bg-white px-1.5 py-0.5 text-black">${ex.sets}x${ex.reps}</span>
                                                    ${ex.loadMode === 'general' && ex.generalLoad ? `<span class="rounded bg-neutral-800 px-1.5 py-0.5 text-neutral-200">${ex.generalLoad}</span>` : ''}
                                                    ${ex.loadMode === 'perset' ? `<span class="rounded border border-neutral-700 px-1.5 py-0.5 text-neutral-300">Série/Série</span>` : ''}
                                                    ${ex.dayFocus === 'forca' ? `<span class="rounded bg-red-600 px-1.5 py-0.5 text-white">FORÇA</span>` : ''}
                                                    ${ex.dayFocus === 'reps' ? `<span class="rounded bg-red-900 px-1.5 py-0.5 text-red-100">EXECUÇÃO</span>` : ''}
                                                    ${ex.pr ? `<span class="rounded bg-red-600 px-1.5 py-0.5 text-white">PR</span>` : ''}
                                                    ${ex.pap ? `<span class="rounded border border-red-500 px-1 py-0.5 text-red-400">PAP</span>` : ''}
                                                    ${ex.warmup ? `<span class="rounded border border-neutral-700 px-1 py-0.5 text-neutral-400">AQ</span>` : ''}
                                                    ${ex.prep ? `<span class="rounded border border-neutral-700 px-1 py-0.5 text-neutral-400">PRÉ</span>` : ''}
                                                </div>

                                                <!-- Muscles Chips -->
                                                <div class="mb-2 flex flex-wrap gap-1">
                                                    ${Object.entries(ex.muscles || {}).map(([m, w]) => `
                                                        <span class="rounded px-1 py-0.5 text-[9px] font-bold ${w === 1 ? 'bg-red-600/25 text-red-300 border border-red-600/40' : 'bg-neutral-900 text-neutral-400 border border-neutral-800'}">${m} ${w === 1 ? '1' : '0,5'}</span>
                                                    `).join('')}
                                                </div>

                                                <!-- Card Actions -->
                                                <div class="flex items-center justify-between border-t border-neutral-900 pt-1.5 text-[10px] font-bold">
                                                    <button onclick="openEditExercise(${wIdx}, ${dIdx}, ${exIdx})" class="text-neutral-300 hover:text-white">Editar</button>
                                                    <button onclick="openMoveModal(${wIdx}, ${dIdx}, ${exIdx})" class="text-red-400 hover:text-red-300">Mover</button>
                                                    <button onclick="deleteExercise(${wIdx}, ${dIdx}, ${exIdx})" class="text-neutral-500 hover:text-red-500">✕</button>
                                                </div>
                                            </div>
                                        `).join('')}
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                `;
                container.appendChild(weekEl);
            });
        }

        function toggleSummary(wIdx) {
            state.summaryOpen[wIdx] = !state.summaryOpen[wIdx];
            persist();
            renderAll();
        }

        function toggleStats(wIdx) {
            if (!state.statsOpen) state.statsOpen = { 0: false, 1: false, 2: false };
            state.statsOpen[wIdx] = !state.statsOpen[wIdx];
            persist();
            renderAll();
        }

        function toggleVolume(wIdx) {
            if (!state.volumeOpen) state.volumeOpen = { 0: false, 1: false, 2: false };
            state.volumeOpen[wIdx] = !state.volumeOpen[wIdx];
            persist();
            renderAll();
        }

        function toggleDayStats(wIdx, dIdx) {
            if (!state.dayStatsOpen) state.dayStatsOpen = {};
            const key = `${wIdx}-${dIdx}`;
            state.dayStatsOpen[key] = !state.dayStatsOpen[key];
            persist();
            renderAll();
        }

        function toggleCopyMenu(wIdx) {
            state.copyMenuOpen[wIdx] = !state.copyMenuOpen[wIdx];
            renderAll();
        }

        function copyWeek(fromIdx, toIdx) {
            if (state.weeks[toIdx].days.some(d => d.length) && !confirm(`Substituir a Semana ${toIdx + 1} pela Semana ${fromIdx + 1}?`)) return;
            state.weeks[toIdx] = JSON.parse(JSON.stringify(state.weeks[fromIdx]));
            if (!state.parentMap) state.parentMap = {};
            if (state.parentMap[fromIdx] === toIdx) delete state.parentMap[fromIdx];
            state.parentMap[toIdx] = fromIdx;
            state.copyMenuOpen[toIdx] = false;
            persist();
            renderAll();
            showToast(`Semana ${toIdx + 1} copiou a Semana ${fromIdx + 1}!`);
        }

        function getChildWeeks(parentIdx) {
            if (!state.parentMap) return [];
            return Object.entries(state.parentMap)
                .filter(([, p]) => Number(p) === Number(parentIdx))
                .map(([child]) => Number(child));
        }

        let pendingPropagate = null;

        function maybePromptPropagate(parentIdx) {
            const children = getChildWeeks(parentIdx);
            if (children.length === 0) return;
            pendingPropagate = { parentIdx, children };
            const labels = children.map(c => `Semana ${c + 1}`).join(', ');
            document.getElementById('propagate-text').textContent = `A Semana ${parentIdx + 1} é o treino pai de: ${labels}. Deseja alterar os treinos que foram copiados desse?`;
            const m = document.getElementById('propagate-modal');
            m.classList.remove('hidden');
            m.classList.add('flex');
        }

        function resolvePropagate(applyToChildren) {
            if (applyToChildren && pendingPropagate) {
                const { parentIdx, children } = pendingPropagate;
                children.forEach(cIdx => {
                    state.weeks[cIdx] = JSON.parse(JSON.stringify(state.weeks[parentIdx]));
                });
                persist();
                renderAll();
                showToast(`Treinos copiados (${children.map(c => 'S' + (c + 1)).join(', ')}) atualizados!`);
            }
            const m = document.getElementById('propagate-modal');
            m.classList.add('hidden');
            m.classList.remove('flex');
            pendingPropagate = null;
        }

        function deleteExercise(wIdx, dIdx, exIdx) {
            state.weeks[wIdx].days[dIdx].splice(exIdx, 1);
            persist();
            renderAll();
            showToast('Exercício removido');
            maybePromptPropagate(wIdx);
        }

        // ========================
        // EXERCISE MODAL LOGIC
        // ========================
        let draft = null;

        function openAddExercise(wIdx, dIdx) {
            const defs = state.defaults || { setsMode: 'fixed', sets: '3', repsMode: 'fixed', reps: '10' };
            draft = {
                wIdx, dIdx, exIdx: null,
                name: state.exercises[0] || '',
                muscles: musclesFor(state.exercises[0]),
                setsMode: defs.setsMode || 'fixed',
                sets: defs.sets || '3',
                repsMode: defs.repsMode || 'fixed',
                reps: defs.reps || '10',
                generalLoad: '',
                perSet: [],
                dayFocus: ''
            };
            document.getElementById('modal-title').textContent = 'Adicionar Exercício';
            openExerciseModalCommon();
        }

        function openEditExercise(wIdx, dIdx, exIdx) {
            const orig = state.weeks[wIdx].days[dIdx][exIdx];
            draft = { wIdx, dIdx, exIdx, ...JSON.parse(JSON.stringify(orig)) };
            if (!draft.setsMode) draft.setsMode = 'fixed';
            if (!draft.perSet) draft.perSet = [];
            document.getElementById('modal-title').textContent = 'Editar Exercício';
            openExerciseModalCommon();
        }

        function openExerciseModalCommon() {
            document.getElementById('modal-subtitle').textContent = `Semana ${draft.wIdx + 1} • ${DAYS[draft.dIdx]}`;
            document.getElementById('exercise-search').value = '';
            document.getElementById('input-sets').value = draft.sets;
            document.getElementById('input-reps').value = draft.reps;
            document.getElementById('input-general-load').value = draft.generalLoad || '';

            renderCopyConfigBar();
            renderExercisePicker();
            renderMusclePicker();
            setSetsMode(draft.setsMode || 'fixed');
            setRepsMode(draft.repsMode || 'fixed');
            updateOptionalUI();
            syncSetsCount();

            const modal = document.getElementById('exercise-modal');
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }

        function closeExerciseModal() {
            const modal = document.getElementById('exercise-modal');
            modal.classList.add('hidden');
            modal.classList.remove('flex');
            draft = null;
        }

        function renderExercisePicker() {
            const q = document.getElementById('exercise-search').value.trim().toLowerCase();
            const picker = document.getElementById('exercise-picker');
            const list = state.exercises.filter(e => e.toLowerCase().includes(q));
            picker.innerHTML = list.map(name => {
                const active = draft.name === name;
                return `
                    <button onclick="selectExercise('${name.replace(/'/g, "\\'")}')" class="rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${active ? 'border-red-600 bg-red-600 text-white' : 'border-neutral-800 bg-neutral-950 text-neutral-300 hover:border-red-600/60'}">
                        ${name}
                    </button>
                `;
            }).join('');
        }

        function selectExercise(name) {
            draft.name = name;
            draft.muscles = musclesFor(name);
            renderExercisePicker();
            renderMusclePicker();
        }

        function renderMusclePicker() {
            const picker = document.getElementById('muscle-picker');
            picker.innerHTML = state.muscles.map(m => {
                const w = draft.muscles[m] || 0;
                let cls = 'border-neutral-800 bg-neutral-950 text-neutral-400';
                let badge = '';
                if (w === 1) {
                    cls = 'border-red-600 bg-red-600 text-white';
                    badge = ' • 1';
                } else if (w === 0.5) {
                    cls = 'border-red-500 bg-red-950/70 text-red-200';
                    badge = ' • 0,5';
                }
                return `
                    <button onclick="cycleMuscleWeight('${m.replace(/'/g, "\\'")}')" class="rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${cls}">
                        ${m}${badge}
                    </button>
                `;
            }).join('');
        }

        function cycleMuscleWeight(m) {
            const cur = draft.muscles[m] || 0;
            if (cur === 0) draft.muscles[m] = 1;
            else if (cur === 1) draft.muscles[m] = 0.5;
            else delete draft.muscles[m];
            renderMusclePicker();
        }

        function openInlineAddExercise() {
            document.getElementById('inline-add-exercise').classList.toggle('hidden');
        }
        function saveInlineExercise() {
            const val = clean(document.getElementById('new-ex-name').value);
            if (!val) return;
            if (!state.exercises.includes(val)) {
                state.exercises.push(val);
                sortAZ(state.exercises);
            }
            draft.name = val;
            draft.muscles = musclesFor(val);
            renderMusclePicker();
            document.getElementById('new-ex-name').value = '';
            document.getElementById('inline-add-exercise').classList.add('hidden');
            persist();
            renderExercisePicker();
            showToast(`Exercício "${val}" criado!`);
        }

        function openInlineAddMuscle() {
            document.getElementById('inline-add-muscle').classList.toggle('hidden');
        }
        function saveInlineMuscle() {
            const val = clean(document.getElementById('new-muscle-name').value);
            if (!val) return;
            if (!state.muscles.includes(val)) {
                state.muscles.push(val);
                sortAZ(state.muscles);
            }
            draft.muscles[val] = 1;
            document.getElementById('new-muscle-name').value = '';
            document.getElementById('inline-add-muscle').classList.add('hidden');
            persist();
            renderMusclePicker();
            showToast(`Músculo "${val}" criado!`);
        }

        function setQuickSets(val) {
            document.getElementById('input-sets').value = val;
            syncSetsCount();
        }

        function setSetsMode(mode) {
            draft.setsMode = mode;
            document.getElementById('sets-mode-fixed').className = mode === 'fixed' ? 'rounded-md bg-red-600 px-2 py-0.5 text-white' : 'rounded-md px-2 py-0.5 text-neutral-400 hover:text-white';
            document.getElementById('sets-mode-range').className = mode === 'range' ? 'rounded-md bg-red-600 px-2 py-0.5 text-white' : 'rounded-md px-2 py-0.5 text-neutral-400 hover:text-white';

            const chips = mode === 'fixed'
                ? ['1', '2', '3', '4']
                : ['1-2', '2-3', '3-4', '4-5'];

            document.getElementById('quick-sets-chips').innerHTML = chips.map(c => `
                <button onclick="setQuickSets('${c}')" class="rounded-lg border border-neutral-800 bg-neutral-950 px-2.5 py-1 text-[11px] font-bold hover:border-red-600">${c}</button>
            `).join('');
        }

        function setRepsMode(mode) {
            draft.repsMode = mode;
            document.getElementById('reps-mode-fixed').className = mode === 'fixed' ? 'rounded-md bg-red-600 px-2 py-0.5 text-white' : 'rounded-md px-2 py-0.5 text-neutral-400 hover:text-white';
            document.getElementById('reps-mode-range').className = mode === 'range' ? 'rounded-md bg-red-600 px-2 py-0.5 text-white' : 'rounded-md px-2 py-0.5 text-neutral-400 hover:text-white';

            const chips = mode === 'fixed'
                ? ['6', '8', '10', '12', '15']
                : ['1-3', '4-6', '6-8', '10-12', '12-15'];

            document.getElementById('quick-reps-chips').innerHTML = chips.map(c => `
                <button onclick="document.getElementById('input-reps').value='${c}'; applyDefaultRepsToSets('${c}')" class="rounded-lg border border-neutral-800 bg-neutral-950 px-2 py-1 text-[11px] font-bold hover:border-red-600">${c}</button>
            `).join('');
        }

        function applyDefaultRepsToSets(val) {
            draft.reps = val;
            if (!draft.perSet) return;
            draft.perSet.forEach(s => { s.reps = val; });
            renderPerSetTable();
        }

        function applyGeneralLoadToSets(val) {
            draft.generalLoad = val;
            if (!draft.perSet) return;
            draft.perSet.forEach(s => { s.load = val; });
            renderPerSetTable();
        }

        function syncSetsCount() {
            const count = parseSetsRange(document.getElementById('input-sets').value).count || 3;
            const repsDefault = document.getElementById('input-reps').value || '10';
            const loadDefault = document.getElementById('input-general-load').value || '';
            if (!draft.perSet) draft.perSet = [];
            while (draft.perSet.length < count) {
                draft.perSet.push({
                    reps: repsDefault,
                    load: loadDefault,
                    warmup: false,
                    prep: false,
                    pap: false,
                    pr: false
                });
            }
            draft.perSet = draft.perSet.slice(0, count);
            renderPerSetTable();
        }

        function toggleSetBool(idx, key) {
            draft.perSet[idx][key] = !draft.perSet[idx][key];
            renderPerSetTable();
        }

        function renderPerSetTable() {
            const wrap = document.getElementById('per-set-table-wrapper');
            if (!wrap || !draft.perSet) return;
            const cols = draft.perSet;
            const boolRow = (label, key) => `
                <tr class="border-t border-neutral-900">
                    <td class="sticky left-0 bg-neutral-950 px-3 py-2 text-[11px] font-bold text-neutral-300 whitespace-nowrap">${label}</td>
                    ${cols.map((s, idx) => `
                        <td class="px-2 py-1.5 text-center">
                            <button type="button" onclick="toggleSetBool(${idx}, '${key}')" class="w-full min-w-[64px] rounded-lg border px-2 py-1 text-[11px] font-bold transition ${s[key] ? 'border-red-600 bg-red-600 text-white' : 'border-neutral-800 bg-black text-neutral-500 hover:border-red-600/60'}">
                                ${s[key] ? 'Sim' : 'Não'}
                            </button>
                        </td>
                    `).join('')}
                </tr>
            `;

            wrap.innerHTML = `
                <table class="w-full border-collapse text-left">
                    <thead>
                        <tr class="bg-black">
                            <th class="sticky left-0 bg-black px-3 py-2 text-[11px] font-black uppercase tracking-wider text-neutral-400 whitespace-nowrap">Série</th>
                            ${cols.map((_, idx) => `<th class="px-2 py-2 text-center text-xs font-black text-red-500">${idx + 1}</th>`).join('')}
                        </tr>
                    </thead>
                    <tbody>
                        <tr class="border-t border-neutral-900">
                            <td class="sticky left-0 bg-neutral-950 px-3 py-2 text-[11px] font-bold text-neutral-300 whitespace-nowrap">Repetições</td>
                            ${cols.map((s, idx) => `
                                <td class="px-2 py-1.5">
                                    <input type="text" value="${esc(s.reps)}" oninput="draft.perSet[${idx}].reps=this.value" placeholder="Ex: 10 ou 8-12" class="w-full min-w-[82px] rounded-lg border border-neutral-800 bg-black px-2 py-1 text-center text-xs font-bold text-white focus:border-red-600 focus:outline-none">
                                </td>
                            `).join('')}
                        </tr>
                        <tr class="border-t border-neutral-900">
                            <td class="sticky left-0 bg-neutral-950 px-3 py-2 text-[11px] font-bold text-neutral-300 whitespace-nowrap">Peso (kg)</td>
                            ${cols.map((s, idx) => `
                                <td class="px-2 py-1.5">
                                    <input type="text" value="${esc(s.load)}" oninput="draft.perSet[${idx}].load=this.value" placeholder="Ex: 40kg" class="w-full min-w-[82px] rounded-lg border border-neutral-800 bg-black px-2 py-1 text-center text-xs text-white focus:border-red-600 focus:outline-none">
                                </td>
                            `).join('')}
                        </tr>
                        ${boolRow('Aquecimento', 'warmup')}
                        ${boolRow('Preparatória', 'prep')}
                        ${boolRow('PAP', 'pap')}
                        ${boolRow('PR', 'pr')}
                    </tbody>
                </table>
            `;
        }

        function setDayFocus(focus) {
            draft.dayFocus = focus;
            updateOptionalUI();
        }

        function updateOptionalUI() {
            document.getElementById('focus-none').className = draft.dayFocus === '' ? 'rounded-lg border border-red-600 bg-red-600/20 px-2.5 py-1.5 text-[11px] font-bold text-white' : 'rounded-lg border border-neutral-800 bg-neutral-950 px-2.5 py-1.5 text-[11px] font-bold text-neutral-300';
            document.getElementById('focus-forca').className = draft.dayFocus === 'forca' ? 'rounded-lg border border-red-600 bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white' : 'rounded-lg border border-neutral-800 bg-neutral-950 px-2.5 py-1.5 text-[11px] font-bold text-neutral-300';
            document.getElementById('focus-reps').className = draft.dayFocus === 'reps' ? 'rounded-lg border border-red-600 bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white' : 'rounded-lg border border-neutral-800 bg-neutral-950 px-2.5 py-1.5 text-[11px] font-bold text-neutral-300';
        }

        function saveExerciseToDay() {
            const perSetCopy = JSON.parse(JSON.stringify(draft.perSet || []));
            const hasWarmup = perSetCopy.some(s => s.warmup);
            const hasPrep = perSetCopy.some(s => s.prep);
            const hasPap = perSetCopy.some(s => s.pap);
            const hasPr = perSetCopy.some(s => s.pr);

            const payload = deepClean({
                name: draft.name,
                muscles: { ...draft.muscles },
                setsMode: draft.setsMode || 'fixed',
                sets: document.getElementById('input-sets').value.trim() || '3',
                repsMode: draft.repsMode,
                reps: document.getElementById('input-reps').value.trim() || '10',
                loadMode: new Set(perSetCopy.map(s => s.load || '')).size > 1 ? 'perset' : 'general',
                generalLoad: document.getElementById('input-general-load').value.trim(),
                perSet: perSetCopy,
                warmup: hasWarmup,
                prep: hasPrep,
                pap: hasPap,
                pr: hasPr,
                dayFocus: draft.dayFocus
            });
            state.exerciseMap[payload.name] = { ...payload.muscles };

            if (draft.exIdx === null) {
                state.weeks[draft.wIdx].days[draft.dIdx].push(payload);
                showToast('Exercício adicionado!');
            } else {
                state.weeks[draft.wIdx].days[draft.dIdx][draft.exIdx] = payload;
                showToast('Exercício atualizado!');
            }

            // Salva as séries e repetições alteradas como padrão automático do usuário
            state.defaults = {
                setsMode: payload.setsMode,
                sets: payload.sets,
                repsMode: payload.repsMode,
                reps: payload.reps
            };

            const savedWeekIdx = draft.wIdx;
            persist();
            closeExerciseModal();
            renderAll();
            maybePromptPropagate(savedWeekIdx);
        }

        // ========================
        // MOVE EXERCISE MODAL
        // ========================
        let moveTarget = null;
        let moveSelectedDays = [];

        function openMoveModal(wIdx, dIdx, exIdx) {
            moveTarget = { wIdx, dIdx, exIdx };
            moveSelectedDays = [];
            const ex = state.weeks[wIdx].days[dIdx][exIdx];
            document.getElementById('move-subtitle').textContent = `"${ex.name}" (Semana ${wIdx + 1}) — Selecione 1 ou mais dias:`;
            document.getElementById('move-keep-original').checked = false;
            renderMoveDaysGrid();
            const m = document.getElementById('move-modal');
            m.classList.remove('hidden');
            m.classList.add('flex');
        }

        function renderMoveDaysGrid() {
            if (!moveTarget) return;
            const { dIdx } = moveTarget;
            document.getElementById('move-days-grid').innerHTML = DAYS.map((d, i) => {
                const isCurrent = i === dIdx;
                const isSelected = moveSelectedDays.includes(i);
                return `
                    <button type="button" onclick="toggleMoveDay(${i})" ${isCurrent ? 'disabled' : ''} class="rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        isCurrent
                            ? 'border-neutral-900 bg-neutral-950 text-neutral-600'
                            : isSelected
                                ? 'border-red-600 bg-red-600 text-white'
                                : 'border-neutral-700 bg-black text-white hover:border-red-600'
                    }">
                        ${d}${isCurrent ? ' (atual)' : ''}
                    </button>
                `;
            }).join('');
        }

        function toggleMoveDay(dayIdx) {
            if (moveSelectedDays.includes(dayIdx)) {
                moveSelectedDays = moveSelectedDays.filter(i => i !== dayIdx);
            } else {
                moveSelectedDays.push(dayIdx);
            }
            renderMoveDaysGrid();
        }

        function closeMoveModal() {
            const m = document.getElementById('move-modal');
            m.classList.add('hidden');
            m.classList.remove('flex');
            moveTarget = null;
            moveSelectedDays = [];
        }

        function executeMove() {
            if (!moveTarget || moveSelectedDays.length === 0) {
                showToast('Selecione pelo menos 1 dia de destino!');
                return;
            }
            const { wIdx, dIdx, exIdx } = moveTarget;
            const keepOriginal = document.getElementById('move-keep-original').checked;
            const item = JSON.parse(JSON.stringify(state.weeks[wIdx].days[dIdx][exIdx]));

            moveSelectedDays.forEach(targetDayIdx => {
                state.weeks[wIdx].days[targetDayIdx].push(JSON.parse(JSON.stringify(item)));
            });

            if (!keepOriginal) {
                state.weeks[wIdx].days[dIdx].splice(exIdx, 1);
            }

            const dayNames = moveSelectedDays.map(i => DAYS[i]).join(', ');
            persist();
            closeMoveModal();
            renderAll();
            showToast(keepOriginal ? `Copiado para: ${dayNames}` : `Movido para: ${dayNames}`);
            maybePromptPropagate(wIdx);
        }

        // ========================
        // CATALOG MODAL
        // ========================
        let activeCatalog = 'muscles';

        function openCatalogModal(type) {
            activeCatalog = type;
            document.getElementById('catalog-title').textContent = type === 'muscles' ? 'Gerenciar Músculos' : 'Gerenciar Exercícios';
            document.getElementById('catalog-input').value = '';
            renderCatalogList();
            const m = document.getElementById('catalog-modal');
            m.classList.remove('hidden');
            m.classList.add('flex');
        }

        function closeCatalogModal() {
            const m = document.getElementById('catalog-modal');
            m.classList.add('hidden');
            m.classList.remove('flex');
        }

        function renderCatalogList() {
            const list = state[activeCatalog];
            document.getElementById('catalog-list').innerHTML = list.map((item, i) => `
                <span class="inline-flex items-center gap-1.5 rounded-xl border border-neutral-800 bg-black px-2.5 py-1 text-xs font-semibold text-neutral-200">
                    ${item}
                    <button onclick="removeCatalogItem(${i})" class="text-neutral-500 hover:text-red-500">✕</button>
                </span>
            `).join('');
        }

        function addCatalogItem() {
            const val = clean(document.getElementById('catalog-input').value);
            if (!val) return;
            if (!state[activeCatalog].includes(val)) {
                state[activeCatalog].push(val);
                sortAZ(state[activeCatalog]);
                persist();
                renderCatalogList();
                renderAll();
                showToast(`"${val}" adicionado!`);
            }
            document.getElementById('catalog-input').value = '';
        }

        function removeCatalogItem(idx) {
            state[activeCatalog].splice(idx, 1);
            persist();
            renderCatalogList();
            renderAll();
        }

        // ========================
        // EXPORT SUMMARY TO CLIPBOARD
        // ========================
        let exportSelectedWeeks = [0, 1, 2];

        function exportData() {
            updateExportWeekButtons();
            const m = document.getElementById('export-modal');
            m.classList.remove('hidden');
            m.classList.add('flex');
        }

        function closeExportModal() {
            const m = document.getElementById('export-modal');
            m.classList.add('hidden');
            m.classList.remove('flex');
        }

        function toggleExportWeek(wIdx) {
            if (exportSelectedWeeks.includes(wIdx)) {
                exportSelectedWeeks = exportSelectedWeeks.filter(i => i !== wIdx);
            } else {
                exportSelectedWeeks.push(wIdx);
                exportSelectedWeeks.sort((a, b) => a - b);
            }
            updateExportWeekButtons();
        }

        function updateExportWeekButtons() {
            [0, 1, 2].forEach(i => {
                const btn = document.getElementById(`export-week-${i}`);
                if (!btn) return;
                const active = exportSelectedWeeks.includes(i);
                btn.className = active
                    ? 'rounded-xl border border-red-600 bg-red-600 py-3 text-xs font-black text-white transition'
                    : 'rounded-xl border border-neutral-800 bg-black py-3 text-xs font-bold text-neutral-400 transition hover:border-red-600/60';
            });
        }

        function confirmExportData(destino) {
            if (exportSelectedWeeks.length === 0) {
                showToast('Selecione pelo menos 1 semana!');
                return;
            }
            let text = `=== CONFIGURAÇÃO DE TREINO (${exportSelectedWeeks.length} ${exportSelectedWeeks.length === 1 ? 'SEMANA' : 'SEMANAS'}) ===\n\n`;
            exportSelectedWeeks.forEach(wi => {
                const w = state.weeks[wi];
                text += `--- SEMANA ${wi + 1} ---\n`;
                w.days.forEach((d, di) => {
                    if (d.length === 0) return;
                    text += `${DAYS[di]}:\n`;
                    d.forEach(ex => {
                        const tags = tagsOf(ex);
                        text += `  • ${ex.name} — ${ex.sets}x${ex.reps} ${ex.generalLoad ? `(${ex.generalLoad})` : ''} ${tags}\n`;
                    });
                });
                const vol = calculateWeekMuscleVolume(wi);
                const activeMuscles = Object.entries(vol).filter(([, v]) => v.max > 0);
                if (activeMuscles.length > 0) {
                    text += `  Volume Semanal: ${activeMuscles.map(([m, v]) => `${m}: ${formatVolume(v.min, v.max)}`).join(' | ')}\n`;
                }
                text += '\n';
            });

            if (destino === 'whatsapp') {
                window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
                return closeExportModal();
            }
            navigator.clipboard.writeText(text).catch(() => {
                const ta = document.createElement('textarea');
                ta.value = text;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                ta.remove();
            });
            closeExportModal();
            showToast(`Resumo copiado (Semanas: ${exportSelectedWeeks.map(i => i + 1).join(', ')})!`);
        }

        function tagsOf(ex) {
            return [ex.dayFocus === 'forca' && '[FORÇA]', ex.dayFocus === 'reps' && '[EXECUÇÃO]',
                ex.pr && '[PR]', ex.pap && '[PAP]', ex.warmup && '[AQ]', ex.prep && '[PRÉ]'].filter(Boolean).join(' ');
        }

        function downloadPdf() {
            if (!exportSelectedWeeks.length) return showToast('Selecione pelo menos 1 semana!');
            if (!window.jspdf) return showToast('Sem internet: não carregou o gerador de PDF');
            const doc = new window.jspdf.jsPDF({ orientation: 'landscape' });
            const red = [185, 28, 28];
            const table = (y, head, body) => {
                doc.autoTable({ startY: y, head: [head], body, theme: 'grid', styles: { fontSize: 8 }, headStyles: { fillColor: red } });
                return doc.lastAutoTable.finalY + 6;
            };
            const names = (ex, w) => Object.keys(ex.muscles || {}).filter(m => ex.muscles[m] === w).join(', ') || '-';
            const series = ex => (ex.perSet || []).map((s, i) => {
                const marks = [s.warmup && 'aquec.', s.prep && 'prep.', s.pap && 'PAP', s.pr && 'PR'].filter(Boolean).join(', ');
                return `${i + 1}) ${s.reps || ex.reps} reps${s.load ? ' x ' + s.load : ''}${marks ? ' (' + marks + ')' : ''}`;
            }).join('\n');

            exportSelectedWeeks.forEach((wi, n) => {
                if (n) doc.addPage();
                doc.setFontSize(16);
                doc.text(`Projeto O2 - Semana ${wi + 1}`, 14, 16);
                const rows = [];
                state.weeks[wi].days.forEach((list, di) => list.forEach(ex => rows.push([
                    DAYS[di], [ex.name, tagsOf(ex)].filter(Boolean).join('\n'), `${ex.sets} x ${ex.reps}`,
                    series(ex), names(ex, 1), names(ex, 0.5)
                ])));
                if (!rows.length) return doc.text('Nenhum exercício nesta semana.', 14, 28);
                const y = table(22, ['Dia', 'Exercício', 'Séries x reps', 'Série a série', 'Principais', 'Secundários'], rows);
                const vol = Object.entries(calculateWeekMuscleVolume(wi)).filter(([, v]) => v.max > 0)
                    .map(([m, v]) => [m, formatVolume(v.min, v.max)]);
                if (vol.length) table(y, ['Músculo', 'Séries na semana (sem aquecimento)'], vol);
            });
            doc.save('treino.pdf');
            closeExportModal();
            showToast('PDF gerado!');
        }

        function restoreMuscles() {
            if (!confirm('Trocar os músculos de todos os exercícios conhecidos pelo padrão? Ajustes manuais serão perdidos.')) return;
            state.weeks.forEach(w => w.days.flat().forEach(ex => {
                if (MUSCLE_MAP[ex.name]) ex.muscles = { ...MUSCLE_MAP[ex.name] };
            }));
            Object.keys(MUSCLE_MAP).forEach(n => delete state.exerciseMap[n]);
            persist();
            renderAll();
            showToast('Músculos restaurados!');
        }

        function downloadBackup() {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' }));
            a.download = 'backup-treino.json';
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        }

        async function loadBackup(input) {
            try {
                const data = deepClean(JSON.parse(await input.files[0].text()));
                if (data.weeks?.length !== 3 || !data.weeks.every(w => w.days?.length === 7)) throw new Error();
                if (!confirm('Substituir o treino atual pelo backup?')) return;
                state = { ...state, ...data };
                persist();
                renderAll();
                showToast('Backup carregado!');
            } catch (e) {
                showToast('Arquivo de backup inválido');
            } finally {
                input.value = '';
            }
        }

        // Initial Render
        renderAll();
    