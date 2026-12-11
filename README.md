# CortexBench

Статический сайт: программы, синтезированные `cortex`, против мировых лидеров (Intel x86-simd-sort, Google vqsort, pdqsort, std::sort, Rust ipnsort, GAPBS delta-stepping, radix heap, simdutf, simdjson, Apache Arrow).

## Файлы
- `index.html`, `styles.css`, `app.js` — без сборки и без зависимостей (чистый JS + SVG).
- `data/benchmarks.json` — все числа. Только реальные замеры, ничего не выдумано и не экстраполировано.

## Запуск локально
```bash
cd /workspace/cortex-bench-site && python3 -m http.server 8000   # открыть http://localhost:8000
```
(`fetch` JSON не работает с file://, нужен любой статический сервер.) Деплой: папку целиком как статические ассеты (например Cloudflare Workers/Pages → bench.liteya.ru), все пути относительные.

## Источники данных
| Вкладка | Источник | Статус |
|---|---|---|
| Сортировка, справочный | `/workspace/sota-sort-sssp-bench/results/sort_cpp.csv`, `sort_rust.csv` (0 FAIL / 504) | verified |
| Сортировка, Stage 51A | `MKL-Liteya/cortex` PR #31 (0 ошибок / 800 000 массивов) | verified |
| SSSP, справочный + P2P | `results/sssp.csv`, `results/p2p.csv` (0 расхождений) | verified |
| SSSP, Stage 51A | PR #31 (0 расхождений / 208 376 вершин) | verified |
| SIMD-ядра vs gcc | PR #30 superopt_v3 (0 ошибок / 200 000 входов) — база gcc -O3 -march=native, НЕ библиотеки | verified |
| SIMD-библиотеки | `/workspace/sota-simd-production-bench/results_summary.md` — ручные ядра Nano против Arrow / simdutf / simdjson | preliminary |

Важно: справочный стенд и Stage 51A — разные прогоны, их числа на одном графике не смешиваются. «Nano bitonic net16» и «bitonic512» — ручные сети, не синтез cortex.

## Схема JSON (schemaVersion 1)
`datasets[]`: `{id, category: sort|sssp|simdprod|kernels, group: reference|stage51a|pr30|prod|stage2|stage51b, title, status: verified|preliminary, source, verification?}` плюс одна из форм:
- **серии по оси X**: `x:{label, values[], scale}`, `metric:{id, unit, lowerIsBetter}`, `metric2?`, `series:[{name, kind: cortex|leader|ours|baseline, threads?, values[], values2?}]` (`null` = нет замера);
- **кейсы**: `cases[]` (Stage 51A SSSP, P2P); **ядра**: `kernels[{name, speedup}]`; **SIMD**: `sizes[]` / `rows[]`.

`pending[]` — что подключить: `sota-sort-sssp-bench/STAGE2_REPORT.md` (добавить датасеты group `stage2` в формате sort-ref-*/sssp-ref-*), `sota-simd-production-bench/REPORT.md` (перевести simd-* в verified), cortex Stage 51B.
Новый датасет с category `sort`/`sssp` автоматически появится в выпадающем списке; для новой формы нужен свой view в `app.js`.
