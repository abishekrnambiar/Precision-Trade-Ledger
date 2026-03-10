import csv
import json
import uuid
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
TRADES_CSV_PATH = DATA_DIR / "trades.csv"
TRADE_FIELDS = ["id", "date", "symbol", "direction", "profit", "notes"]


def ensure_csv_files():
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    if not TRADES_CSV_PATH.exists():
        with TRADES_CSV_PATH.open("w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=TRADE_FIELDS)
            writer.writeheader()


def read_trades():
    ensure_csv_files()
    rows = []
    needs_rewrite = False
    with TRADES_CSV_PATH.open("r", newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            if not row:
                continue
            row_id = row.get("id", "")
            if not str(row_id).strip():
                row_id = str(uuid.uuid4())
                needs_rewrite = True
            rows.append(
                {
                    "id": row_id,
                    "date": row.get("date", ""),
                    "symbol": row.get("symbol", ""),
                    "direction": row.get("direction", ""),
                    "profit": float(row.get("profit", 0) or 0),
                    "notes": row.get("notes", ""),
                }
            )
    if needs_rewrite:
        write_trades(rows)
    return rows


def write_trades(rows):
    ensure_csv_files()
    with TRADES_CSV_PATH.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=TRADE_FIELDS)
        writer.writeheader()
        for r in rows:
            writer.writerow(
                {
                    "id": r.get("id", ""),
                    "date": r.get("date", ""),
                    "symbol": r.get("symbol", ""),
                    "direction": r.get("direction", ""),
                    "profit": r.get("profit", 0),
                    "notes": r.get("notes", ""),
                }
            )


class Handler(SimpleHTTPRequestHandler):
    def _json(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _text(self, status, content, content_type="text/plain; charset=utf-8"):
        body = content.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self):
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length) if length else b"{}"
        return json.loads(raw.decode("utf-8"))

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/favicon.ico":
            # Avoid noisy 404 logs when the browser auto-requests favicon.
            self.send_response(204)
            self.end_headers()
            return

        if path == "/api/trades":
            try:
                self._json(200, read_trades())
            except Exception as e:
                self._json(500, {"error": str(e)})
            return

        if path == "/api/trades/csv":
            try:
                ensure_csv_files()
                csv_text = TRADES_CSV_PATH.read_text(encoding="utf-8")
                self._text(200, csv_text, "text/csv; charset=utf-8")
            except Exception as e:
                self._json(500, {"error": str(e)})
            return

        return super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)

        if parsed.path != "/api/trades":
            self._json(404, {"error": "Not found"})
            return

        try:
            body = self._read_json_body()
            trade_id = str(body.get("id", "")).strip()
            if not trade_id:
                self._json(400, {"error": "Missing id"})
                return

            rows = read_trades()
            rows = [r for r in rows if r.get("id") != trade_id]
            rows.append(
                {
                    "id": trade_id,
                    "date": str(body.get("date", "")),
                    "symbol": str(body.get("symbol", "")).upper(),
                    "direction": str(body.get("direction", "")).upper(),
                    "profit": float(body.get("profit", 0) or 0),
                    "notes": str(body.get("notes", "")),
                }
            )
            write_trades(rows)
            self._json(201, {"ok": True})
        except Exception as e:
            self._json(500, {"error": str(e)})

    def do_PUT(self):
        parsed = urlparse(self.path)

        parts = parsed.path.strip("/").split("/")
        if len(parts) != 3 or parts[0] != "api" or parts[1] != "trades":
            self._json(404, {"error": "Not found"})
            return

        trade_id = parts[2]
        try:
            body = self._read_json_body()
            rows = read_trades()
            updated = False
            updated_row = None
            for i, r in enumerate(rows):
                if r.get("id") == trade_id:
                    r["date"] = str(body.get("date", r.get("date", "")))
                    r["symbol"] = str(body.get("symbol", r.get("symbol", ""))).upper()
                    r["direction"] = str(body.get("direction", r.get("direction", ""))).upper()
                    r["profit"] = float(body.get("profit", r.get("profit", 0)) or 0)
                    r["notes"] = str(body.get("notes", r.get("notes", "")))
                    updated_row = rows.pop(i)
                    updated = True
                    break

            if not updated:
                self._json(404, {"error": "Trade not found"})
                return

            # Keep latest edited record at the end so UI can show "last changed" first.
            rows.append(updated_row)
            write_trades(rows)
            self._json(200, {"ok": True})
        except Exception as e:
            self._json(500, {"error": str(e)})

    def do_DELETE(self):
        parsed = urlparse(self.path)
        parts = parsed.path.strip("/").split("/")
        if len(parts) != 3 or parts[0] != "api" or parts[1] != "trades":
            self._json(404, {"error": "Not found"})
            return

        trade_id = parts[2]
        try:
            rows = read_trades()
            next_rows = [r for r in rows if r.get("id") != trade_id]
            if len(next_rows) == len(rows):
                self._json(404, {"error": "Trade not found"})
                return
            write_trades(next_rows)
            self._json(200, {"ok": True})
        except Exception as e:
            self._json(500, {"error": str(e)})


def run():
    ensure_csv_files()
    server = ThreadingHTTPServer(("127.0.0.1", 8000), Handler)
    print("Server running on http://127.0.0.1:8000")
    server.serve_forever()


if __name__ == "__main__":
    run()
