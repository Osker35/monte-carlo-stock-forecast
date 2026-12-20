# Monte Carlo stock price forecasts: NVIDIA vs Coca-Cola

> **Educational simulation only. Not investment advice.** Past performance does not guarantee future results. Provided as is, without warranty; use at your own risk.
>
> **Yalnızca eğitim amaçlıdır, yatırım tavsiyesi değildir.** Geçmiş performans gelecekteki sonuçların garantisi değildir. Garanti verilmeksizin olduğu gibi sunulur; kullanım riski kullanıcıya aittir.
>
> Full text / Tam metin: [DISCLAIMER.md](DISCLAIMER.md)

**Live simulator:** https://osker35.github.io/monte-carlo-stock-forecast/ (opens on S&P 500 data; drop in any Yahoo Finance CSV to simulate another stock)

A small quantitative study with an interactive simulator. It fits a geometric Brownian motion model to daily log returns, simulates thousands of future price paths, and then backtests whether the forecast bands are honest.

**Main findings (January 2020 to November 2026, rolling out-of-sample backtest)**

| | 21 trading days | 63 trading days |
|---|---|---|
| Coca-Cola: real price inside the 90% band | 89.0% | 90.1% |
| NVIDIA: real price inside the 90% band | 86.9% | 83.7% |

- The 90% band is close to well calibrated for a low-volatility stock (Coca-Cola), with misses split evenly above and below.
- It is too narrow for NVIDIA. At 63 days, 16 of its 23 misses were drops below the band. That is consistent with fat tails (excess kurtosis 4.1) and volatility clustering, which the normal model ignores.
- The average simulated path did **not** beat a naive "price stays the same" forecast (its RMSE was 1–5% higher). A one-year drift estimate is mostly noise. Monte Carlo is useful here for sizing uncertainty, not for predicting direction.
- Resampling real returns (bootstrap) instead of normal draws barely changed coverage, because it still treats days as independent.

## Method

- **Model:** daily log returns `r_t = ln(S_t / S_{t-1}) ~ N(μ, σ²)`, independent across days.
- **Estimation:** `μ` and `σ` are the sample mean and standard deviation of the trailing 252 log returns, using dividend- and split-adjusted closes.
- **Simulation:** 2,000 paths, `S_{t+h} = S_t · exp(Σ (μ + σ Z_k))`. The bootstrap variant draws each step from the 252 observed returns instead.
- **Outputs:** for every horizon day, the mean across paths (average path) and the 5th and 95th percentiles (90% band).
- **Backtest:** a new forecast every 10 trading days, fitted only on data before that date. Coverage is the share of forecasts whose real day-H price lands inside the band. Point accuracy is the RMSE of the log error at day H, compared with the no-change forecast. Windows overlap, so the effective sample is smaller than the 141 to 145 forecasts.

The full write-up, with equations, tables and limitations, is in `index.html`.

## Repository layout

| Path | What it is |
|---|---|
| `index.html` | The paper and the live simulator (plain HTML, canvas, no build step) |
| `sim.js` | CSV parsing, seeded random numbers, parameter fitting and path simulation |
| `scripts/fetch_data.py` | Downloads NVIDIA and Coca-Cola adjusted closes into `data/` |
| `scripts/backtest.js` | Rolling backtest that writes `results/backtest.json` |
| `tests/sim.test.js` | Checks the simulator against closed-form log-normal results |
| `data/SPX_monthly.csv` | S&P 500 monthly averages since 1995 |
| `results/backtest.json` | Backtest output used in the tables |

## Run it

```bash
pip install yfinance
python scripts/fetch_data.py      # downloads data/NVDA.csv and data/KO.csv
node tests/sim.test.js            # unit tests
node scripts/backtest.js          # rebuilds results/backtest.json
python -m http.server             # then open http://localhost:8000
```

The simulator also accepts any CSV with a date column and a close or adjusted close column, such as a Yahoo Finance historical data download.

Results were produced from adjusted closes for January 2, 2020 to November 4, 2026. A fresh download may differ slightly, because providers revise adjusted prices after later dividends, so re-running the backtest can move the numbers by a little.

## Limitations

- Normal returns understate tail risk. Real returns here have excess kurtosis of 4 to 8.
- Volatility is held constant. GARCH(1,1) or option-implied volatility would let the bands widen in turbulent periods.
- Days are treated as independent. A block bootstrap would keep some clustering.
- Two stocks over one period that includes the 2020 crash and the AI rally. Results may not generalise.
- No portfolio or cross-asset correlation.

## Data

- NVIDIA and Coca-Cola prices are not stored in this repository, because the provider's terms do not clearly allow redistribution. `scripts/fetch_data.py` downloads them.
- S&P 500 monthly data comes from the [datasets/s-and-p-500](https://github.com/datasets/s-and-p-500) project (Robert Shiller's data), published under the ODC Public Domain Dedication and License.

This is a study of a forecasting method, not investment advice. See [DISCLAIMER.md](DISCLAIMER.md) (English and Türkçe).

## License

Code: MIT. The MIT license already states that the software is provided "as is", without warranty and without liability for the authors; [DISCLAIMER.md](DISCLAIMER.md) adds the investment-advice disclaimer.
