"""Download daily adjusted closes for the stocks used in the paper.

Price data is not stored in this repository because the data provider's terms
do not clearly allow redistribution. Run this once before opening the page:

    pip install yfinance
    python scripts/fetch_data.py
"""
from pathlib import Path

import yfinance as yf

TICKERS = {"NVDA": "NVDA.csv", "KO": "KO.csv"}
START, END = "2020-01-01", "2026-11-05"  # window used in the write-up

out_dir = Path(__file__).resolve().parent.parent / "data"
out_dir.mkdir(exist_ok=True)

for ticker, name in TICKERS.items():
    df = yf.download(ticker, start=START, end=END, auto_adjust=False, progress=False)
    close = df["Adj Close"].squeeze().dropna()
    lines = ["Date,Adj Close"] + [f"{d:%Y-%m-%d},{v:.6f}" for d, v in close.items()]
    (out_dir / name).write_text("\n".join(lines) + "\n")
    print(f"{ticker}: {len(close)} rows, {close.index[0]:%Y-%m-%d} to {close.index[-1]:%Y-%m-%d}")
