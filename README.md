# Precision Trade Ledger

Professional trading journal and calendar workspace for tracking executions, reviewing performance, and exporting filtered records from a lightweight CSV-backed system.

![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![CSV Storage](https://img.shields.io/badge/CSV-Storage-2F855A?style=for-the-badge&logo=files&logoColor=white)
![HTTP Server](https://img.shields.io/badge/Python-http.server-4B8BBE?style=for-the-badge)

## Overview

Precision Trade Ledger is a compact browser-based journal built for traders who want a fast local workflow without a database setup. The app combines a calendar dashboard, year-based review, monthly and lifetime statistics, and an export center for CSV or print-ready PDF output.

## Screenshots

### Dashboard

![Precision Trade Ledger Dashboard](dashboard.png)

### Trade Journal

![Precision Trade Ledger Journal](journal.png)

### Export Center

![Precision Trade Ledger Export Center](export.png)

## Highlights

- 📅 Calendar view with day-level P/L visibility
- 📈 Monthly summary cards and lifetime performance metrics
- ✍️ Create, edit, and delete trade entries
- 🗂️ Year selector with month navigation
- 🔎 Export center with date-range filtering
- 📄 CSV export and print-to-PDF workflow
- 💾 Simple persistence through `data/trades.csv`

## Tech Stack

- Frontend: HTML, CSS, vanilla JavaScript
- Backend: Python `http.server` with lightweight JSON endpoints
- Storage: CSV file persistence in `data/trades.csv`

## Project Structure

```text
calendar_release/
|- index.html
|- export.html
|- app.js
|- export.js
|- date-picker.js
|- styles.css
|- server.py
|- start_project.bat
`- data/
   `- trades.csv
```

## Getting Started

1. Launch the project with `start_project.bat`, or run `python server.py`.
2. Open `http://127.0.0.1:8000` in your browser.
3. Add trades, review the calendar dashboard, and export filtered records as needed.

## Core Features

### Dashboard

- Year-aware journal view
- Monthly navigation
- Live trade table with actions
- Lifetime summary snapshot in the top bar

### Export Center

- Start and end date filters
- CSV download option
- PDF-friendly export flow via print
- Filtered summary panel for the selected range

## API Endpoints

- `GET /api/trades` - Return all saved trades
- `POST /api/trades` - Create a trade
- `PUT /api/trades/{id}` - Update a trade
- `DELETE /api/trades/{id}` - Delete a trade
- `GET /api/trades/csv` - Return the raw CSV data

## Trade Record Schema

- `id`: string
- `date`: `YYYY-MM-DD`
- `symbol`: string
- `direction`: `BUY` or `SELL`
- `profit`: numeric P/L value
- `notes`: free-text journal note

## Use Case

Precision Trade Ledger is suited to discretionary and systematic traders who want a fast local journal for reviewing execution quality, daily performance, and exportable records without introducing unnecessary infrastructure.
