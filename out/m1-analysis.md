
## tracing ON (fixture default, no-op tracer)
A/A (base2 vs base, 2 orders): per type alloc B/req, alloc %, mutator-median %
| type | A/A alloc B | A/A alloc % (run1, run2) | A/A mut. median % (run1, run2) |
|---|--:|---|---|
| home | 856, 366 | +0.49, +0.21 | -2.41, +2.62 |
| items | -2455, 1507 | -0.09, +0.05 | -0.86, +1.61 |
| items-data | -994, 1158 | -0.05, +0.06 | +0.21, +1.29 |
| blog | -3247, -484 | -1.18, -0.18 | -3.56, +0.68 |
| api-items | 204, -77 | +0.33, -0.12 | -1.81, +1.70 |
| api-small | -152, 113 | -0.31, +0.23 | -1.41, +2.68 |
| action | 628, 4942 | +0.29, +2.31 | -0.74, +1.09 |
| action-enh | 335, 446 | +0.49, +0.66 | -0.74, +2.58 |
| redirect | -659, 1765 | -0.69, +1.88 | -3.10, +5.50 |
| not-found | 2323, 37 | +1.43, +0.02 | -1.48, +2.64 |
| cookies | 577, 895 | +0.30, +0.46 | -1.03, +2.08 |
| stream | -843, -183 | -0.29, -0.06 | -1.76, +0.06 |
| remote-ssr | 10183, -2618 | +4.89, -1.23 | -0.35, +0.68 |
| remote-query | 162, -57 | +0.18, -0.06 | -0.44, +1.36 |
| gen-member | -4896, 3329 | -1.72, +1.19 | +0.65, +1.37 |
| gen-rest | -3665, 964 | -1.73, +0.46 | +0.47, +2.57 |
| gen-static | -735, 441 | -0.37, +0.22 | -0.53, -1.15 |
A/A geomean alloc +0.11/+0.36  med -1.12/+1.72  paired -1.06/+1.23

### telemetry-vs-base: base->telemetry; responses identical true; geomean alloc +0.03%  mut-median +0.08%  paired +0.11%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | 1353 | +0.77 | +0.95 | +0.72 | above |
| items | 4516 | +0.16 | +0.61 | +0.51 | above |
| items-data | -1991 | -0.11 | +0.35 | +0.34 | below |
| blog | 1578 | +0.58 | +0.79 | -0.44 | within |
| api-items | -476 | -0.77 | +1.29 | +1.47 | below |
| api-small | 263 | +0.54 | +0.60 | -2.31 | above |
| action | 5602 | +2.63 | -1.40 | -0.13 | above |
| action-enh | 166 | +0.24 | +0.98 | +1.48 | within |
| redirect | -3367 | -3.49 | -2.67 | -1.35 | below |
| not-found | -863 | -0.52 | +0.19 | +0.46 | within |
| cookies | -1833 | -0.93 | -0.85 | -0.85 | below |
| stream | 1558 | +0.53 | -1.44 | -0.46 | above |
| remote-ssr | 3639 | +1.73 | -0.46 | -0.53 | within |
| remote-query | -238 | -0.26 | +0.72 | +1.07 | below |
| gen-member | 3540 | +1.27 | -0.23 | +0.07 | within |
| gen-rest | -441 | -0.21 | +0.74 | +0.51 | within |
| gen-static | -2991 | -1.49 | +1.22 | +1.45 | below |

### propagate-vs-base: base->propagate; responses identical true; geomean alloc +0.16%  mut-median -1.01%  paired -0.87%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | 2492 | +1.42 | -1.62 | -2.32 | above |
| items | -556 | -0.02 | -2.98 | -1.48 | within |
| items-data | -3207 | -0.17 | -2.94 | -1.79 | below |
| blog | -2497 | -0.90 | +1.67 | -0.16 | within |
| api-items | 7 | +0.01 | -0.08 | -2.28 | within |
| api-small | -572 | -1.16 | -1.87 | +5.47 | below |
| action | 3050 | +1.41 | +0.33 | -0.64 | within |
| action-enh | 106 | +0.16 | -3.66 | -2.45 | within |
| redirect | -3963 | -4.05 | -1.07 | -0.22 | below |
| not-found | -2023 | -1.23 | +2.44 | +0.68 | within |
| cookies | -724 | -0.37 | -0.59 | +0.64 | within |
| stream | -4448 | -1.50 | -0.88 | -0.97 | below |
| remote-ssr | 1336 | +0.63 | +0.23 | +0.30 | within |
| remote-query | 1089 | +1.18 | -1.96 | -4.57 | above |
| gen-member | 10561 | +3.80 | -1.35 | -1.64 | above |
| gen-rest | 6238 | +3.01 | -1.84 | -2.11 | above |
| gen-static | 1517 | +0.76 | -0.74 | -0.97 | above |

### cookie-vs-base: base->cookie; responses identical true; geomean alloc -0.24%  mut-median +0.04%  paired +0.51%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | -269 | -0.15 | +0.59 | +3.10 | within |
| items | 1098 | +0.04 | -2.45 | -1.74 | within |
| items-data | 469 | +0.03 | -0.97 | -0.17 | within |
| blog | -3753 | -1.35 | +0.61 | +1.11 | below |
| api-items | -889 | -1.44 | +1.22 | +1.24 | below |
| api-small | -567 | -1.16 | +1.53 | +2.80 | below |
| action | 4151 | +1.94 | +1.07 | +0.65 | within |
| action-enh | -121 | -0.18 | +0.66 | -0.25 | within |
| redirect | -839 | -0.89 | +0.09 | -5.15 | within |
| not-found | -1141 | -0.69 | +0.26 | +1.02 | within |
| cookies | 286 | +0.15 | -0.05 | +1.22 | within |
| stream | -2877 | -0.98 | +0.27 | +0.49 | below |
| remote-ssr | -635 | -0.30 | +0.84 | +1.88 | within |
| remote-query | -678 | -0.73 | +0.04 | +3.58 | below |
| gen-member | 3584 | +1.31 | -0.18 | -0.30 | within |
| gen-rest | 410 | +0.20 | -0.38 | +0.78 | within |
| gen-static | 361 | +0.18 | -2.32 | -1.24 | within |

### reserved-vs-base: base->reserved; responses identical true; geomean alloc +0.35%  mut-median -0.60%  paired -0.74%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | -1516 | -0.85 | -0.44 | -1.12 | below |
| items | -1636 | -0.06 | -1.48 | -0.51 | within |
| items-data | -934 | -0.05 | -1.07 | +0.79 | within |
| blog | -1958 | -0.71 | +0.59 | -0.63 | within |
| api-items | 315 | +0.51 | +0.11 | +1.31 | above |
| api-small | 383 | +0.78 | +0.50 | +2.15 | above |
| action | 7448 | +3.51 | +0.57 | +0.88 | above |
| action-enh | 1397 | +2.06 | +4.77 | +0.31 | above |
| redirect | 1147 | +1.20 | -2.37 | -2.88 | within |
| not-found | -1945 | -1.17 | +1.29 | -0.70 | within |
| cookies | -2814 | -1.43 | -0.32 | -0.45 | below |
| stream | 2905 | +0.99 | -2.22 | -1.57 | above |
| remote-ssr | 1600 | +0.76 | -1.21 | -1.74 | within |
| remote-query | 390 | +0.42 | -0.46 | +1.39 | above |
| gen-member | 1857 | +0.67 | -3.69 | -4.42 | within |
| gen-rest | -821 | -0.39 | -1.90 | -2.26 | within |
| gen-static | -415 | -0.21 | -2.55 | -2.88 | within |

### nodetype-vs-base: base->nodetype; responses identical true; geomean alloc -0.49%  mut-median -1.66%  paired -1.61%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | -488 | -0.28 | -2.48 | -1.62 | within |
| items | 714 | +0.02 | -0.73 | -1.30 | within |
| items-data | -127 | -0.01 | -0.72 | -0.47 | within |
| blog | -1230 | -0.44 | -0.45 | -2.07 | within |
| api-items | 73 | +0.12 | -3.94 | -2.32 | within |
| api-small | -582 | -1.18 | -3.25 | -4.19 | below |
| action | -6006 | -2.75 | -1.83 | -1.97 | below |
| action-enh | -48 | -0.07 | -3.87 | -4.83 | within |
| redirect | 279 | +0.30 | -4.88 | -5.99 | within |
| not-found | 1576 | +0.96 | -2.15 | -1.32 | within |
| cookies | 3071 | +1.58 | -1.47 | -1.24 | above |
| stream | -2145 | -0.73 | -0.83 | -1.71 | below |
| remote-ssr | -426 | -0.20 | -0.69 | +0.54 | within |
| remote-query | -1082 | -1.16 | -2.77 | +0.13 | below |
| gen-member | -10503 | -3.68 | +2.66 | +1.39 | below |
| gen-rest | -1034 | -0.49 | +1.02 | +0.94 | within |
| gen-static | -455 | -0.23 | -1.59 | -1.05 | within |

### sequence-vs-base: base->sequence; responses identical true; geomean alloc +0.08%  mut-median +0.54%  paired +0.53%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | -1694 | -0.95 | +0.27 | +0.22 | below |
| items | -3217 | -0.11 | -0.27 | +0.08 | below |
| items-data | -562 | -0.03 | +1.04 | +0.92 | within |
| blog | -2320 | -0.84 | +1.49 | +0.90 | within |
| api-items | -7 | -0.01 | +1.57 | +1.51 | within |
| api-small | -109 | -0.22 | +1.22 | +5.12 | within |
| action | 2887 | +1.34 | +0.57 | +1.23 | within |
| action-enh | -340 | -0.50 | +1.21 | -0.91 | within |
| redirect | -2092 | -2.14 | +2.54 | -0.36 | below |
| not-found | -1269 | -0.77 | +1.83 | +2.46 | within |
| cookies | -1792 | -0.91 | +1.65 | +1.04 | below |
| stream | -2481 | -0.84 | -0.37 | +0.20 | below |
| remote-ssr | -2137 | -1.01 | -0.11 | -0.78 | within |
| remote-query | -521 | -0.56 | +0.95 | -0.42 | below |
| gen-member | 20882 | +7.52 | -1.59 | -0.41 | above |
| gen-rest | 3717 | +1.78 | -0.77 | -0.42 | above |
| gen-static | -225 | -0.11 | -1.91 | -1.20 | within |

### prefix-vs-base: base->prefix; responses identical true; geomean alloc -0.04%  mut-median -0.83%  paired -1.09%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | -470 | -0.27 | -0.80 | -2.60 | within |
| items | -1556 | -0.05 | +0.37 | +0.04 | within |
| items-data | 814 | +0.04 | -0.65 | -0.06 | within |
| blog | -94 | -0.03 | -1.27 | -1.60 | within |
| api-items | 253 | +0.41 | -2.44 | -3.06 | above |
| api-small | 26 | +0.05 | -0.48 | -2.72 | within |
| action | -1146 | -0.52 | -1.31 | -2.05 | within |
| action-enh | -109 | -0.16 | -1.34 | -1.13 | within |
| redirect | 48 | +0.05 | -1.41 | -1.53 | within |
| not-found | 1494 | +0.92 | -1.36 | -0.83 | within |
| cookies | 460 | +0.24 | -1.23 | -0.96 | within |
| stream | 4145 | +1.42 | -0.12 | -0.64 | above |
| remote-ssr | 1610 | +0.77 | +0.07 | -0.40 | within |
| remote-query | -985 | -1.06 | -0.71 | +1.01 | below |
| gen-member | -6308 | -2.21 | -0.38 | -1.57 | below |
| gen-rest | -1748 | -0.83 | -0.61 | -0.69 | within |
| gen-static | 1212 | +0.61 | -0.33 | +0.40 | above |

### skiprr-vs-base: base->skiprr; responses identical true; geomean alloc -0.08%  mut-median +0.64%  paired +0.88%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | -255 | -0.14 | +0.74 | +0.73 | within |
| items | 45 | +0.00 | -0.30 | +0.09 | within |
| items-data | -361 | -0.02 | -1.17 | -0.35 | within |
| blog | -76 | -0.03 | +0.16 | +0.83 | within |
| api-items | -137 | -0.22 | -1.21 | +0.70 | within |
| api-small | 108 | +0.22 | +2.67 | +2.92 | within |
| action | -1569 | -0.72 | +1.82 | +0.78 | within |
| action-enh | -534 | -0.78 | +1.33 | +2.82 | below |
| redirect | 1647 | +1.77 | -0.04 | +0.15 | within |
| not-found | 317 | +0.19 | +0.21 | +0.14 | within |
| cookies | 978 | +0.50 | +0.84 | +0.97 | above |
| stream | 4769 | +1.62 | +1.05 | +1.42 | above |
| remote-ssr | 3435 | +1.64 | +1.10 | +1.29 | within |
| remote-query | -1427 | -1.52 | -1.88 | -1.73 | below |
| gen-member | -5820 | -2.05 | +1.95 | +1.45 | below |
| gen-rest | -2284 | -1.08 | +2.06 | +1.61 | within |
| gen-static | -1439 | -0.72 | +1.73 | +1.21 | below |

### merged-vs-base: base->merged; responses identical true; geomean alloc -0.21%  mut-median -0.13%  paired -0.11%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | -511 | -0.29 | -0.57 | +1.44 | within |
| items | -324 | -0.01 | -2.27 | -2.15 | within |
| items-data | 375 | +0.02 | -0.67 | -1.11 | within |
| blog | -1209 | -0.44 | +0.61 | +1.04 | within |
| api-items | 101 | +0.16 | -1.43 | -0.10 | within |
| api-small | 272 | +0.56 | +2.05 | -2.12 | above |
| action | -1298 | -0.60 | -1.23 | -0.50 | within |
| action-enh | -492 | -0.72 | -0.44 | +1.85 | below |
| redirect | -688 | -0.73 | -1.85 | -1.63 | within |
| not-found | 837 | +0.51 | +1.62 | +0.52 | within |
| cookies | 653 | +0.33 | -0.25 | +1.28 | within |
| stream | -3511 | -1.19 | +1.96 | -0.27 | below |
| remote-ssr | -2829 | -1.34 | -0.83 | +0.01 | within |
| remote-query | 166 | +0.18 | -1.82 | -2.42 | above |
| gen-member | 1193 | +0.43 | -0.02 | +1.50 | within |
| gen-rest | -143 | -0.07 | +1.05 | +0.41 | within |
| gen-static | -792 | -0.39 | +2.04 | +0.45 | below |

### skiprr-vs-prefix: prefix->skiprr; responses identical true; geomean alloc -0.60%  mut-median -0.01%  paired -0.54%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | -1514 | -0.85 | +1.24 | +0.32 | below |
| items | -933 | -0.03 | -2.34 | -1.38 | within |
| items-data | -203 | -0.01 | -2.76 | -1.48 | within |
| blog | -3941 | -1.42 | +2.10 | +1.08 | below |
| api-items | -604 | -0.97 | -1.39 | -2.63 | below |
| api-small | -646 | -1.31 | +3.81 | +1.66 | below |
| action | 725 | +0.33 | -1.65 | -1.44 | within |
| action-enh | -90 | -0.13 | -0.46 | -3.49 | within |
| redirect | -1570 | -1.63 | +0.35 | +0.29 | within |
| not-found | -190 | -0.12 | +0.73 | +0.73 | within |
| cookies | 1967 | +1.02 | +1.69 | +0.04 | above |
| stream | 2043 | +0.70 | -0.06 | -0.20 | above |
| remote-ssr | -1817 | -0.85 | -0.12 | +0.45 | within |
| remote-query | -1234 | -1.31 | -0.98 | -2.75 | below |
| gen-member | -7147 | -2.52 | +0.99 | -0.12 | below |
| gen-rest | -2411 | -1.14 | -0.27 | +0.45 | within |
| gen-static | 389 | +0.19 | -0.79 | -0.60 | within |

## tracing OFF
A/A (base2 vs base, 2 orders): per type alloc B/req, alloc %, mutator-median %
| type | A/A alloc B | A/A alloc % (run1, run2) | A/A mut. median % (run1, run2) |
|---|--:|---|---|
| home | 3186, 437 | +1.92, +0.26 | -2.02, +0.28 |
| items | 100780, -2740 | +3.66, -0.10 | -1.47, -1.36 |
| items-data | 1759, 3538 | +0.09, +0.19 | -1.73, +0.41 |
| blog | 20, -2039 | +0.01, -0.81 | -2.74, +1.51 |
| api-items | 559, 25 | +1.10, +0.05 | +1.75, +1.34 |
| api-small | 159, -182 | +0.42, -0.48 | -2.37, +2.15 |
| action | 1667, 5402 | +0.82, +2.71 | -1.95, +1.21 |
| action-enh | -126, -387 | -0.22, -0.69 | -1.74, +1.29 |
| redirect | -518, -321 | -0.64, -0.39 | -2.43, -1.93 |
| not-found | -1044, -1934 | -0.68, -1.26 | -1.28, +2.96 |
| cookies | 228, -2416 | +0.13, -1.31 | -2.48, +1.87 |
| stream | -3779, 164 | -1.35, +0.06 | +0.25, +3.69 |
| remote-ssr | 12351, 5565 | +6.08, +2.82 | -2.67, +1.64 |
| remote-query | -1384, -285 | -1.72, -0.36 | +0.90, +2.70 |
| gen-member | 7627, 12525 | +2.92, +4.81 | -0.74, +1.16 |
| gen-rest | 1694, 2277 | +0.87, +1.16 | -2.05, +0.39 |
| gen-static | -1114, -1733 | -0.60, -0.93 | -1.96, +0.42 |
A/A geomean alloc +0.74/+0.33  med -1.46/+1.15  paired -0.62/+0.99

### telemetry_nt-vs-base: base_nt->telemetry_nt; responses identical true; geomean alloc -3.02%  mut-median -0.15%  paired +0.76%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | 935 | +0.56 | -0.33 | +1.14 | within |
| items | -19622 | -0.71 | +0.85 | +1.36 | within |
| items-data | 1584 | +0.09 | -0.54 | +0.87 | within |
| blog | -5695 | -2.28 | -1.19 | -0.20 | below |
| api-items | -3075 | -6.03 | -2.32 | -0.72 | below |
| api-small | -2772 | -7.30 | +0.44 | +1.19 | below |
| action | -5094 | -2.49 | +0.34 | +1.15 | within |
| action-enh | -2670 | -4.72 | -2.56 | +0.29 | below |
| redirect | -2962 | -3.62 | +0.09 | +2.13 | below |
| not-found | -3192 | -2.08 | -0.06 | +0.93 | below |
| cookies | -2529 | -1.39 | +1.46 | +1.17 | below |
| stream | -4766 | -1.71 | +2.70 | +1.37 | below |
| remote-ssr | -12684 | -5.93 | +0.87 | +1.24 | within |
| remote-query | -4121 | -5.12 | -1.50 | +0.49 | below |
| gen-member | -7792 | -2.94 | +1.11 | +0.28 | within |
| gen-rest | -5068 | -2.59 | -0.93 | -0.29 | below |
| gen-static | -4938 | -2.65 | -0.84 | +0.61 | below |

### propagate_nt-vs-base: base_nt->propagate_nt; responses identical true; geomean alloc -0.18%  mut-median -0.70%  paired -0.20%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | 983 | +0.59 | -0.99 | +0.07 | within |
| items | 54538 | +1.98 | +0.92 | +0.27 | within |
| items-data | -673 | -0.04 | +0.66 | +0.13 | within |
| blog | -644 | -0.26 | -1.13 | -0.33 | within |
| api-items | -303 | -0.60 | +1.69 | +0.31 | within |
| api-small | -504 | -1.33 | +0.04 | +0.52 | below |
| action | 106 | +0.05 | -0.17 | +0.33 | within |
| action-enh | -44 | -0.08 | -1.08 | -0.40 | within |
| redirect | 44 | +0.05 | -0.35 | +0.86 | within |
| not-found | -1015 | -0.66 | -0.14 | +0.29 | within |
| cookies | 1500 | +0.83 | -1.90 | -0.05 | within |
| stream | -3465 | -1.23 | -2.21 | -1.45 | within |
| remote-ssr | -4813 | -2.39 | -2.72 | -1.62 | within |
| remote-query | 212 | +0.27 | -1.07 | -0.52 | within |
| gen-member | 726 | +0.28 | -1.78 | -1.14 | within |
| gen-rest | -318 | -0.16 | -0.23 | -0.24 | within |
| gen-static | -508 | -0.27 | -1.40 | -0.44 | within |

### cookie_nt-vs-base: base_nt->cookie_nt; responses identical true; geomean alloc -0.09%  mut-median +0.17%  paired +0.07%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | -77 | -0.05 | +1.09 | +1.43 | within |
| items | 100598 | +3.65 | -1.07 | -0.44 | within |
| items-data | -2520 | -0.14 | -1.34 | -0.40 | within |
| blog | 2910 | +1.16 | -0.82 | +0.55 | above |
| api-items | -628 | -1.23 | -2.25 | -0.58 | below |
| api-small | -509 | -1.34 | +1.49 | -2.31 | below |
| action | -1073 | -0.52 | +1.80 | +0.60 | within |
| action-enh | -434 | -0.77 | +1.70 | -2.01 | below |
| redirect | -493 | -0.61 | -0.63 | -0.97 | within |
| not-found | 197 | +0.13 | -0.69 | +0.37 | within |
| cookies | 1234 | +0.68 | +0.86 | +1.00 | within |
| stream | 210 | +0.08 | +1.68 | +1.99 | within |
| remote-ssr | -7914 | -3.84 | +0.60 | +0.36 | within |
| remote-query | 91 | +0.11 | +0.56 | +2.47 | within |
| gen-member | 2139 | +0.81 | +0.63 | -0.29 | within |
| gen-rest | 966 | +0.50 | -0.09 | +0.65 | within |
| gen-static | 51 | +0.03 | -0.46 | -1.03 | within |

### reserved_nt-vs-base: base_nt->reserved_nt; responses identical true; geomean alloc -0.22%  mut-median -0.30%  paired -0.85%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | -2706 | -1.61 | +3.28 | +0.03 | within |
| items | 12726 | +0.45 | -0.07 | -0.64 | within |
| items-data | 2715 | +0.15 | -1.73 | -1.13 | within |
| blog | 447 | +0.18 | -1.94 | -1.36 | within |
| api-items | -49 | -0.10 | +0.38 | +1.08 | within |
| api-small | 10 | +0.03 | +0.82 | -2.61 | within |
| action | 396 | +0.19 | +1.03 | +0.34 | within |
| action-enh | 276 | +0.49 | +1.91 | +1.09 | within |
| redirect | -305 | -0.38 | -0.70 | +0.51 | within |
| not-found | 958 | +0.63 | -1.22 | -2.18 | within |
| cookies | -551 | -0.30 | +0.22 | -0.67 | within |
| stream | -252 | -0.09 | -3.56 | -2.49 | within |
| remote-ssr | -5332 | -2.53 | -0.87 | -1.77 | within |
| remote-query | 99 | +0.12 | -1.85 | -1.84 | within |
| gen-member | -1930 | -0.72 | -1.49 | -2.11 | within |
| gen-rest | 355 | +0.18 | -0.75 | -1.34 | within |
| gen-static | -777 | -0.42 | +1.74 | +0.75 | within |

### nodetype_nt-vs-base: base_nt->nodetype_nt; responses identical true; geomean alloc +0.25%  mut-median -0.80%  paired -0.76%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | 1962 | +1.18 | -1.11 | +0.11 | within |
| items | -13921 | -0.50 | -0.55 | +0.16 | within |
| items-data | -2082 | -0.11 | +0.74 | +1.11 | within |
| blog | -1124 | -0.45 | -2.65 | -2.24 | within |
| api-items | 24 | +0.05 | -0.84 | -0.32 | within |
| api-small | -439 | -1.15 | +1.07 | -1.19 | below |
| action | -791 | -0.39 | -3.02 | -2.28 | within |
| action-enh | -515 | -0.91 | -5.88 | -3.69 | below |
| redirect | 1955 | +2.44 | +1.10 | -1.11 | above |
| not-found | -1249 | -0.81 | -1.36 | -0.78 | within |
| cookies | -1081 | -0.59 | -1.28 | -0.50 | within |
| stream | -38 | -0.01 | +0.52 | +0.78 | within |
| remote-ssr | 15167 | +7.69 | +0.34 | -0.47 | above |
| remote-query | -346 | -0.43 | +1.93 | -1.32 | within |
| gen-member | 319 | +0.12 | -0.76 | -0.18 | within |
| gen-rest | -2002 | -1.02 | -0.51 | -0.62 | within |
| gen-static | -1086 | -0.59 | -1.03 | -0.24 | within |

### sequence_nt-vs-base: base_nt->sequence_nt; responses identical true; geomean alloc -0.76%  mut-median +0.57%  paired +0.25%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | 3754 | +2.27 | +2.30 | +1.84 | above |
| items | 84283 | +3.06 | -1.26 | -2.29 | within |
| items-data | -2331 | -0.13 | -0.15 | -0.29 | within |
| blog | -705 | -0.28 | +0.32 | +0.36 | within |
| api-items | -588 | -1.15 | +1.07 | -1.39 | below |
| api-small | -238 | -0.63 | +2.12 | -3.59 | below |
| action | -3814 | -1.86 | +0.59 | +0.84 | within |
| action-enh | -108 | -0.19 | +4.62 | +3.55 | within |
| redirect | -36 | -0.05 | +1.50 | -0.40 | within |
| not-found | -1028 | -0.67 | -0.31 | +0.33 | within |
| cookies | 49 | +0.03 | -0.03 | -0.13 | within |
| stream | -2970 | -1.06 | -1.99 | -0.19 | within |
| remote-ssr | -17492 | -8.18 | +0.64 | +1.51 | below |
| remote-query | -157 | -0.19 | +2.47 | +3.42 | within |
| gen-member | -9029 | -3.35 | +0.82 | +1.44 | within |
| gen-rest | -522 | -0.27 | -0.30 | +0.28 | within |
| gen-static | 336 | +0.18 | -2.54 | -0.76 | within |

### prefix_nt-vs-base: base_nt->prefix_nt; responses identical true; geomean alloc -0.58%  mut-median +1.78%  paired +2.01%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | -888 | -0.53 | +1.58 | +0.21 | within |
| items | 27086 | +0.99 | +3.95 | +2.36 | within |
| items-data | 769 | +0.04 | +1.01 | +1.12 | within |
| blog | 3836 | +1.54 | +3.13 | +2.81 | above |
| api-items | -573 | -1.12 | +4.88 | +2.41 | below |
| api-small | -191 | -0.50 | +4.41 | +3.90 | below |
| action | -2810 | -1.37 | +0.49 | +1.68 | within |
| action-enh | -146 | -0.26 | +4.06 | +2.59 | within |
| redirect | -41 | -0.05 | +0.24 | +3.36 | within |
| not-found | -125 | -0.08 | +1.19 | +2.02 | within |
| cookies | 327 | +0.18 | +1.22 | +2.49 | within |
| stream | -2254 | -0.81 | -0.44 | -0.31 | within |
| remote-ssr | -13841 | -6.55 | +0.46 | +0.99 | below |
| remote-query | -297 | -0.37 | +2.59 | +3.61 | within |
| gen-member | -3305 | -1.23 | +0.87 | +1.36 | within |
| gen-rest | 996 | +0.51 | +0.16 | +1.33 | within |
| gen-static | 115 | +0.06 | +0.67 | +2.34 | within |

### skiprr_nt-vs-base: base_nt->skiprr_nt; responses identical true; geomean alloc -0.50%  mut-median -2.80%  paired -2.73%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | -2236 | -1.34 | -2.28 | -2.46 | within |
| items | -112166 | -3.93 | -1.41 | -0.43 | below |
| items-data | 2792 | +0.15 | -2.05 | -1.74 | within |
| blog | -173 | -0.07 | -2.36 | -2.89 | within |
| api-items | -895 | -1.75 | -2.67 | -2.62 | below |
| api-small | -490 | -1.29 | -4.39 | -7.46 | below |
| action | -61 | -0.03 | -1.94 | -2.35 | within |
| action-enh | -205 | -0.36 | -5.73 | -2.23 | within |
| redirect | -773 | -0.96 | -2.39 | -1.41 | below |
| not-found | 155 | +0.10 | -2.16 | -2.01 | within |
| cookies | -309 | -0.17 | -2.58 | -2.81 | within |
| stream | -1233 | -0.44 | -4.02 | -4.02 | within |
| remote-ssr | 7071 | +3.49 | -1.73 | -3.58 | within |
| remote-query | -1031 | -1.28 | -3.06 | -1.32 | within |
| gen-member | -2723 | -1.02 | -2.53 | -2.20 | within |
| gen-rest | 1423 | +0.73 | -3.64 | -3.36 | within |
| gen-static | -418 | -0.23 | -2.57 | -3.38 | within |

### merged_nt-vs-base: base_nt->merged_nt; responses identical true; geomean alloc -2.37%  mut-median -0.98%  paired -0.82%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | 6042 | +3.66 | +0.37 | -0.90 | above |
| items | 729 | +0.03 | -0.86 | -1.04 | within |
| items-data | 771 | +0.04 | -0.93 | -0.14 | within |
| blog | -8010 | -3.19 | -0.61 | -1.57 | below |
| api-items | -3157 | -6.19 | +1.05 | +0.18 | below |
| api-small | -3132 | -8.26 | +2.74 | +4.76 | below |
| action | -4481 | -2.20 | -1.55 | -0.31 | within |
| action-enh | -2870 | -5.09 | -1.98 | -1.42 | below |
| redirect | -873 | -1.08 | -3.68 | -1.56 | below |
| not-found | -3740 | -2.45 | -1.14 | -1.22 | below |
| cookies | -3476 | -1.91 | -1.61 | -1.74 | below |
| stream | -2674 | -0.96 | -3.21 | -2.97 | within |
| remote-ssr | -6865 | -3.43 | -1.40 | -0.68 | within |
| remote-query | -2738 | -3.42 | -1.28 | -0.25 | below |
| gen-member | -6147 | -2.29 | -1.06 | -2.88 | within |
| gen-rest | -2247 | -1.15 | +0.14 | -0.19 | within |
| gen-static | -3272 | -1.77 | -1.48 | -1.81 | below |

### skiprr_nt-vs-prefix: prefix_nt->skiprr_nt; responses identical true; geomean alloc -0.17%  mut-median -1.84%  paired -1.90%
| type | alloc B Δ | alloc % | mut med % | paired med % | outside A/A alloc range? |
|---|--:|--:|--:|--:|---|
| home | -1253 | -0.75 | -2.65 | -1.92 | within |
| items | -7936 | -0.29 | -2.53 | -2.18 | within |
| items-data | 1391 | +0.07 | -3.34 | -2.49 | within |
| blog | -1168 | -0.47 | -1.86 | -1.82 | within |
| api-items | -66 | -0.13 | -0.79 | -0.54 | within |
| api-small | -163 | -0.43 | -3.72 | -6.59 | within |
| action | 1053 | +0.52 | -1.31 | -1.66 | within |
| action-enh | -202 | -0.36 | -1.22 | -1.48 | within |
| redirect | 98 | +0.12 | +0.10 | +1.43 | within |
| not-found | 103 | +0.07 | -0.73 | -1.33 | within |
| cookies | -1981 | -1.09 | -2.22 | -0.98 | within |
| stream | -397 | -0.14 | -1.67 | -1.74 | within |
| remote-ssr | 1986 | +0.99 | -1.64 | -0.80 | within |
| remote-query | -160 | -0.20 | -1.61 | -3.82 | within |
| gen-member | 391 | +0.15 | -2.15 | -2.10 | within |
| gen-rest | -1566 | -0.80 | -1.02 | -1.87 | within |
| gen-static | -293 | -0.16 | -2.84 | -2.21 | within |
