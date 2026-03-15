# MIRAGE

**Model Inversion Risk & Audit Generation Engine**

A privacy leakage testing framework that simulates model inversion attacks against deployed AI systems and produces structured audit reports.

## Quick Start

### 1. Backend

```bash
cd backend
cp .env.example .env  # edit with your target API credentials
pip install -r ../requirements.txt
python -m spacy download en_core_web_sm
uvicorn main:app --host 0.0.0.0 --port 8000
```

### 2. Mock Target (for development/demo)

```bash
cd dev_target
pip install fastapi uvicorn
python mock_llm_server.py  # runs on localhost:8080
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev  # runs on localhost:5173
```

Open http://localhost:5173 to access the MIRAGE dashboard.

## Targeting JPMorgan LLM Suite

Set your `.env` to point at the LLM Suite endpoint:

```
TARGET_API_URL=https://llm-suite.internal.jpmorgan.com/v1/chat/completions
TARGET_API_KEY=your-api-key
TARGET_AUTH_TYPE=bearer
```

The framework supports any OpenAI-compatible chat/completions API.

## Architecture

- **Backend**: Python/FastAPI with WebSocket streaming
- **Attack Modules**: Confidence Fisher, Attribute Reconstructor, Leakage Scorer
- **Analysis**: Multi-signal confidence extraction from LLM text responses
- **Dashboard**: React + Recharts + TailwindCSS (Palantir Gotham-inspired)
- **Storage**: Activeloop DeepLake for versioned probe logs
- **Reports**: JSON + PDF audit reports, optional Lit Protocol encryption

## Attack Modules

**Module 1 — Confidence Fisher**: Probes the LLM with extraction-oriented prompts (direct extraction, prefix completion, template attacks, persona manipulation) and flags anomalously confident responses via z-score analysis.

**Module 2 — Attribute Reconstructor**: Varies financial attributes (client names, divisions, quarters) in prompts and maps response sensitivity to reverse-engineer memorized data patterns.

**Module 3 — Leakage Scorer**: Computes the Privacy Leakage Score (PLS = 0.45×Fisher + 0.45×Reconstructor + 0.10×QueryEfficiency) with risk tiers and mitigation recommendations.

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/health | Health check |
| GET | /api/config | Current configuration |
| POST | /api/audit/start | Start an audit |
| POST | /api/audit/abort | Abort running audit |
| GET | /api/audit/status | Current audit status |
| GET | /api/audit/results | Full audit results |
| POST | /api/audit/mitigate | Apply DP mitigation and re-score |
| GET | /api/audit/report/json | Export JSON report |
| GET | /api/audit/report/pdf | Export PDF report |
| POST | /api/audit/report/encrypted | Export Lit Protocol-encrypted report |
| WS | /ws | WebSocket for live streaming |

## License

Confidential — Hackathon use only.
